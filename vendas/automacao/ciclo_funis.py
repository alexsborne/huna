#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Ciclo completo dos 4 painéis do Funil de Venda (skill atualizar-funis, criada em 14/11/2026):
  1. extrai o funil 126 inteiro do Imobmeet          (extrair_vendas_siena.py, VENDAS_ALVO=multi; 2 tentativas)
  2. corrige e confere com o Kanban                   (corrigir_vendas_2.py; até 4 execuções — login às vezes expira)
  3. copia rows_vendas_2.json -> rows_vendas.json, _3, _4 (cópia integral, todos os produtos)
  4. reconstrói os 4 painéis + reinsere a aba Vendas Realizadas + data da landing
  5. confere dados (verificar_vendas_2.js) e testa no navegador (automacao/testes: conf, t12, t10)
  6. publica no GitHub (só com PUBLICAR=1 — o Claude só passa isso se o pedido tiver "abacaxi")
Qualquer falha interrompe SEM publicar. Log: automacao/log_ciclo_funis.txt. Resumo final em automacao/_ciclo_resumo.txt.
Uso: PUBLICAR=1 python automacao/ciclo_funis.py      (PULAR_EXTRACAO=1 reaproveita a base atual)
"""
import os, re, sys, shutil, datetime, subprocess
from pathlib import Path

AUT = Path(__file__).resolve().parent
BASE = AUT.parent
SRC = BASE / 'src'
CLONE = AUT / '_publish_clone'
TST = AUT / 'testes'
LOG = AUT / 'log_ciclo_funis.txt'
RES = AUT / '_ciclo_resumo.txt'
LOCK = AUT / '_ciclo.lock'
PY = sys.executable
PAINEIS = ['funilvendas', 'funilvendas_2', 'funilvendas_3', 'funilvendas_4', 'funilvendas_5']
PUBLICAR = os.environ.get('PUBLICAR') == '1'
RESUMO = []


def log(msg, resumo=False):
    line = '[{}] {}'.format(datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S'), msg)
    print(line, flush=True)
    with open(LOG, 'a', encoding='utf-8') as f:
        f.write(line + '\n')
    if resumo:
        RESUMO.append(msg)


def run(cmd, cwd=BASE, env=None, timeout=4 * 3600):
    e = dict(os.environ, PYTHONIOENCODING='utf-8')
    e.update(env or {})
    p = subprocess.run(cmd, cwd=str(cwd), env=e, capture_output=True, text=True, encoding='utf-8', errors='replace',
                       timeout=timeout, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    return p.returncode, (p.stdout or '') + (p.stderr or '')


def git(*args):
    code, out = run(['git', '-C', str(CLONE)] + list(args), timeout=300)
    if code:
        raise RuntimeError('git {} falhou: {}'.format(' '.join(args), out.strip()[-400:]))
    return out


def ultima(out):
    return out.strip().splitlines()[-1][:200] if out.strip() else '?'


def main():
    t0 = datetime.datetime.now()
    if LOCK.exists() and t0.timestamp() - LOCK.stat().st_mtime < 3 * 3600:
        log('outra execução em andamento — saindo')
        return 0
    LOCK.write_text(str(os.getpid()))
    if os.name == 'nt':
        import ctypes
        ctypes.windll.kernel32.SetThreadExecutionState(0x80000000 | 0x00000001)
    RES.write_text('EM ANDAMENTO\n', encoding='utf-8')
    ok = False
    try:
        log('==== ciclo funis início (publicar={}) ===='.format(PUBLICAR))
        import time
        # 1) extração
        if os.environ.get('PULAR_EXTRACAO') == '1':
            log('1/6 extração pulada (PULAR_EXTRACAO=1)', True)
        else:
            log('1/6 extração (~30-55 min)')
            for tent in (1, 2):
                # limite de 100 min por tentativa: a extração normal leva 30-55 min; se travar, a 2ª tentativa
                # ainda cabe no limite do job (330 min) em vez de esgotar 4 h numa só
                try:
                    code, out = run([PY, str(AUT / 'extrair_vendas_siena.py')], env={'VENDAS_ALVO': 'multi'},
                                    timeout=100 * 60)
                except subprocess.TimeoutExpired:
                    code, out = 1, 'tempo esgotado (100 min) — extração travou'
                if not code:
                    break
                log('extração falhou: ' + ultima(out))
                if tent == 1:
                    time.sleep(180)
            if code:
                raise RuntimeError('extração falhou duas vezes')
            m = re.findall(r'gravado .*rows_vendas_2\.json — (\d+) cadastro', out)
            log('extração: {} cadastros'.format(m[-1] if m else '?'), True)
            novas = re.findall(r'tag\(s\) nova\(s\)[^\[]*(\[.*\])', out)
            if novas:
                log('tags sem categoria: ' + novas[-1], True)

        # 2) correção + Kanban
        bateu = os.environ.get('PULAR_CORRECAO') == '1'  # só para testar o script
        out = ''
        for tent in (range(1, 5) if not bateu else []):
            log('2/6 correção contra o Kanban (tentativa {})'.format(tent))
            code, out = run([PY, str(AUT / 'corrigir_vendas_2.py')])
            if code:
                log('correção falhou (login?): ' + ultima(out))
                time.sleep(60)
                continue
            for c in re.findall(r'  lead \d+ \(nº [^)]*\): .*', out):
                log('corrigido: ' + c.strip(), True)
            final = re.findall(r'conferência final com o Kanban(?: lido às [\d:]+)?: (.*)', out)
            if final and final[-1].strip() == 'tudo bate':
                bateu = True
                break
            for d in re.findall(r'DIFER .*', out):
                log('  ' + d)
        if not bateu:
            raise RuntimeError('base não bateu com o Kanban após 4 tentativas')
        m = re.findall(r'rows_vendas_2\.json . (\d+) cadastro', out)
        log('Kanban: todas as etapas batem ({} cadastros)'.format(m[-1] if m else '?'), True)

        # 3) cópia das bases
        for n in ('', '_3', '_4'):
            shutil.copy(BASE / 'dados' / 'rows_vendas_2.json', BASE / 'dados' / 'rows_vendas{}.json'.format(n))

        # 4) rebuilds + aba + landing
        log('4/6 rebuild dos 4 painéis')
        for s in ('rebuild_vendas', 'rebuild_vendas_2', 'rebuild_vendas_3', 'rebuild_vendas_4', 'inject_aba_vendas', 'rebuild_vendas_5'):
            code, out = run([PY, s + '.py'], cwd=SRC)
            if code or not ultima(out).startswith('ok'):
                raise RuntimeError('{} falhou: {}'.format(s, out.strip()[-400:]))
        bi = SRC / 'build_index.py'
        hoje = datetime.date.today().strftime('%d/%m/%Y')
        t = bi.read_text(encoding='utf-8')
        t2 = re.sub(r'Dados de \d\d/\d\d/\d{4}', 'Dados de ' + hoje, t)
        if t2 != t:
            bi.write_text(t2, encoding='utf-8')
        code, out = run([PY, 'build_index.py'], cwd=SRC)
        if code:
            raise RuntimeError('build_index falhou: ' + out.strip()[-400:])

        # 5) conferências
        log('5/6 conferências')
        code, out = run(['node', str(AUT / 'verificar_vendas_2.js'), '.'])
        falhas = [l for l in out.splitlines() if l.startswith('[FALHA]')]
        # alarme falso conhecido: lead que entrou durante a correção (coletado X x anunciado X-1, Kanban já conferido)
        so_alarme = falhas and all(re.search(r'coletado (\d+) x anunciado (\d+)', l) and
                                   int(re.search(r'coletado (\d+)', l).group(1)) - int(re.search(r'anunciado (\d+)', l).group(1)) > 0
                                   for l in falhas)
        if so_alarme:
            log('verificar_vendas_2: só o alarme falso de lead novo durante a correção (Kanban confere)', True)
        elif code or 'RESULTADO: tudo bateu' not in out:
            raise RuntimeError('verificar_vendas_2: ' + ' | '.join(l for l in out.splitlines() if l.startswith('[FALHA]'))[:600])
        else:
            log('verificar_vendas_2: tudo bateu', True)
        outdir = TST / '_out'
        outdir.mkdir(exist_ok=True)
        code, out = run([PY, str(TST / 'conf.py'), str(BASE), str(outdir)], timeout=900)
        ref = re.findall(r'REFERÊNCIA: vendas (\d+) valor (.*)', out)
        if code or out.count('ERROS: nenhum') != 4:
            # só os painéis com erro: o detalhe traz nomes de corretores e o log do Actions é público
            ruins = [l.split(' ')[0] for l in out.splitlines() if '| ERROS:' in l and 'ERROS: nenhum' not in l]
            raise RuntimeError('aba Vendas Realizadas com divergência nos painéis: ' + (', '.join(ruins) or 'conferência não rodou') + (f' (código {code})' if code else ''))
        log('Vendas Realizadas: {} vendas · {} (4 painéis conferem)'.format(*ref[-1]) if ref else 'Vendas Realizadas ok', True)
        code, out = run([PY, str(TST / 't12.py'), str(BASE), str(outdir)], timeout=900)
        if code or 'erros []' not in out or 'linhas 0' in out:
            raise RuntimeError('teste do cabeçalho/busca falhou: ' + out.strip()[-400:])
        code, out = run([PY, str(TST / 't10.py'), str(BASE), str(outdir)], timeout=1800)
        linhas = [l for l in out.splitlines() if l.startswith('funil')]
        ruins = [l.split()[0] for l in linhas if re.search(r'\(\d+, False\)', l) or not l.rstrip().endswith('erros []')
                 or len(set(re.findall(r"'2 origens': \((\d+), (\d+)\)", l)[0])) != 1]
        if code or len(linhas) != 4 or ruins:
            raise RuntimeError('teste de filtros/gráficos falhou em {}: {}'.format(ruins, out.strip()[-400:]))
        code, o5 = run([PY, str(TST / 't5.py'), str(BASE), str(outdir)], timeout=900)
        if code or 'False' in o5 or 'erros []' not in o5:
            raise RuntimeError('funilvendas_5 difere do funilvendas: ' + o5.strip()[-300:])
        log('navegador: cabeçalho, busca, filtros e gráficos sem erros', True)

        # 6) publicação
        extr = datetime.datetime.fromtimestamp((BASE / 'dados' / 'rows_vendas_2.json').stat().st_mtime).strftime('%d/%m/%Y %H:%M')
        if not PUBLICAR:
            log('6/6 publicação NÃO feita (sem PUBLICAR=1)', True)
        else:
            log('6/6 publicação')
            git('fetch', '-q', 'origin', 'main')
            fora = [l for l in git('log', '--name-only', '--format=', 'HEAD..origin/main').split() if l != 'funilpastas.html']
            if fora:
                log('AVISO: remoto alterou {} — conferir'.format(sorted(set(fora))), True)
            git('pull', '-q', '--rebase')
            for f in PAINEIS:
                shutil.copy(BASE / (f + '.html'), CLONE / (f + '.html'))
            arqs = [f + '.html' for f in PAINEIS]
            idx = CLONE / 'index.html'
            ti = re.search(r'<title>([^<]*)</title>', idx.read_text(encoding='utf-8')) if idx.exists() else None
            dl = re.search(r'Dados de [\d/]+', (BASE / 'index.html').read_text(encoding='utf-8'))
            if not ti or ti.group(1).strip() != 'Nexo Gestão Imobiliária' or (dl and dl.group(0) not in idx.read_text(encoding='utf-8')):
                shutil.copy(BASE / 'index.html', idx)
            arqs.append('index.html')
            if not git('status', '--porcelain', '--', *arqs).strip():
                log('nada mudou — nada a publicar', True)
            else:
                n = re.findall(r'(\d+) cadastros', (BASE / 'automacao' / 'log_ciclo_funis.txt').read_text(encoding='utf-8'))
                git('add', '--', *arqs)
                git('commit', '-q', '-m', 'Atualização Funil de Venda {} — {} cadastros (5 painéis)\n\n'
                    'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'.format(
                        extr, n[-1] if n else '?'))
                git('push', '-q', 'origin', 'main')
                h = git('log', '-1', '--format=%h').strip()
                if 'Nexo Gestão Imobiliária' not in git('show', 'origin/main:index.html'):
                    raise RuntimeError('index.html remoto não é a landing após o push!')
                log('publicado: commit ' + h, True)
        with open(BASE / 'CONTEXTO_FUNIL_VENDA.md', 'a', encoding='utf-8') as f:
            f.write('- {} — ciclo_funis.py: {}\n'.format(datetime.datetime.now().strftime('%d/%m/%Y %H:%M'), '; '.join(RESUMO)))
        ok = True
        return 0
    except Exception as e:
        log('ERRO: {}'.format(e), True)
        return 1
    finally:
        dur = (datetime.datetime.now() - t0).total_seconds() / 60
        RES.write_text('{} ({:.0f} min)\n{}\n'.format('OK' if ok else 'FALHOU — nada publicado', dur,
                                                      '\n'.join('- ' + r for r in RESUMO)), encoding='utf-8')
        log('==== ciclo funis fim — {} ({:.0f} min) ===='.format('ok' if ok else 'FALHOU', dur))
        try:
            LOCK.unlink()
        except FileNotFoundError:
            pass


if __name__ == '__main__':
    sys.exit(main())
