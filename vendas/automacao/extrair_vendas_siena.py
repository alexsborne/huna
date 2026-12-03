#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Extrai o Funil de Venda (ID 126) do Imobmeet, filtrado para os produtos
"85 VILLAGIO SIENA" (produto_id=428) e "97 VILLAGIO SIENA ( LOTES BRDU )"
(produto_id=436), e grava em dados/rows_vendas.json — usado pelo Painel do
Funil de Venda (funilvendas.html, ver src/rebuild_vendas.py). NUNCA toca em
dados/rows.json nem em index.html/funilpastas.html (esses pertencem só ao
Painel do Funil de Pasta). `contatos.tsv` é compartilhado entre os dois
relatórios e só é estendido (nunca substituído).

USO (na pasta automacao, mesmo ambiente do atualizar.py):
    python extrair_vendas_siena.py
    HEADLESS=0 python extrair_vendas_siena.py   # abre o Chrome visível (depurar)

Login sempre via LOGIN_MODE=auto (IMOBMEET_USER/IMOBMEET_PASS do .env) — não
há modo manual aqui ainda porque a extração é rápida (~750 cadastros, ~5min).

Como foi descoberto (23/09/2026): a listagem /leads/list tem filtros nativos do
Livewire além de `tableFilters.funil.funil` (já usado pelo Funil de Pasta) —
`tableFilters.produto_id.values` filtra por produto e ACEITA uma lista com mais
de um id ao mesmo tempo (funciona como OU — confirmado em 27/09/2026: setar
['428','436'] devolveu exatamente 733+21=754, a soma dos dois filtrados
separadamente). O id do produto NÃO é o número que aparece no nome (ex.:
"85 VILLAGIO SIENA" não é produto_id=85, "97 VILLAGIO SIENA" não é 97) — foi
lido direto do <select id="produto"> da página (options 428/436). Se o
Imobmeet um dia trocar esses ids, rodar novamente a sonda:
automacao/_probe_produto97.py (abre /leads/list e lista as options do select
que contenham "siena" no texto).
"""
import sys
import os
import re
import json
import datetime
from pathlib import Path
from collections import Counter

AUTOMACAO_DIR = Path(__file__).resolve().parent
BASE = AUTOMACAO_DIR.parent
sys.path.insert(0, str(AUTOMACAO_DIR))
import atualizar as A  # noqa: E402

# VENDAS_ALVO=multi -> base do funilvendas_2.html (Siena + 6 produtos pedidos em 01/10/2026);
# padrão continua só Siena (funilvendas.html).
MULTI = os.environ.get('VENDAS_ALVO') == 'multi'
OUT_PATH = BASE / 'dados' / ('rows_vendas_2.json' if MULTI else 'rows_vendas.json')
# VENDAS_OUT=<arquivo> grava em outro lugar (12/10/2026: base própria do funilvendas_3.html, sem tocar no _2)
if os.environ.get('VENDAS_OUT'):
    OUT_PATH = Path(os.environ['VENDAS_OUT'])
LOG_PATH = AUTOMACAO_DIR / ('log_vendas_2.txt' if MULTI else 'log_vendas_siena.txt')

FUNIL_ID = '126'
PRODUTO_IDS = ['428', '436']  # "85 VILLAGIO SIENA" + "97 VILLAGIO SIENA ( LOTES BRDU )"
PRODUTO_NOMES = {'85 VILLAGIO SIENA', '97 VILLAGIO SIENA ( LOTES BRDU )'}
if MULTI:  # desde 05/10/2026: Funil de Venda inteiro, sem filtro de produto (pedido do usuário —
    # antes eram 9 produtos e ficavam de fora ~146 cadastros de outros produtos/sem produto)
    PRODUTO_IDS = []
    PRODUTO_NOMES = None

HEADLESS = os.environ.get('HEADLESS', '1') != '0'


def log(msg):
    line = '[{}] {}'.format(datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S'), msg)
    print(line, flush=True)
    with open(LOG_PATH, 'a', encoding='utf-8') as f:
        f.write(line + '\n')


A.log = log

SET_FILTERS_JS = r"""
async ([funilId, produtoIds]) => {
  const w = Livewire.all().find(c => c.name === 'leads-table').$wire;
  await w.set('tableFilters.funil.funil', funilId);
  await w.set('tableFilters.produto_id.values', produtoIds);
  await w.set('tableRecordsPerPage', '50');
}
"""


def parse_valor_exato(s):
    """"R$ 432.607,50" -> 432607.5 (inteiro quando não há centavos); vazio -> 0."""
    if not s:
        return 0
    try:
        v = float(s.replace('R$', '').strip().replace('.', '').replace(',', '.'))
    except ValueError:
        return 0
    return int(v) if v == int(v) else round(v, 2)


def main():
    t0 = datetime.datetime.now()
    if os.name == 'nt':  # impede o Windows de suspender no meio (05/10/2026: suspensão derrubou 3.538 fichas)
        import ctypes
        ctypes.windll.kernel32.SetThreadExecutionState(0x80000000 | 0x00000001)
    log('==== início extração Funil de Venda — Village Siena ====')
    A.load_env(AUTOMACAO_DIR / '.env')
    user, pwd = os.environ.get('IMOBMEET_USER'), os.environ.get('IMOBMEET_PASS')
    if not user or not pwd:
        raise SystemExit('IMOBMEET_USER / IMOBMEET_PASS não definidos (automacao/.env).')
    login_url = os.environ.get('IMOBMEET_LOGIN_URL', A.IMOBMEET_BASE)

    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=HEADLESS, channel='chrome')
        page = browser.new_page()
        page.set_default_timeout(90000)
        try:
            page.goto(login_url, wait_until='domcontentloaded')
            page.locator('#email').fill(user, timeout=15000)
            page.locator('#senha').fill(pwd, timeout=15000)
            page.get_by_role('button', name=re.compile('entrar|login|acessar|sign ?in', re.I)).first.click()
            page.wait_for_timeout(6000)
            if 'login' in page.url.lower():
                raise RuntimeError('login não confirmado: ' + page.url)
            log('login ok')

            A.open_leads_table(page)
            page.evaluate(SET_FILTERS_JS, [FUNIL_ID, PRODUTO_IDS])
            page.wait_for_timeout(9000)
            log('filtros aplicados (funil={}, produtos={})'.format(FUNIL_ID, PRODUTO_IDS))

            total = page.evaluate(A.PAG_TOTAL_JS) or 0
            per_page = 50
            n_pages = max(1, (total + per_page - 1) // per_page)
            log('total anunciado: {} ({} página(s))'.format(total, n_pages))

            all_rows, seen = [], set()
            prev_first = None
            pnum = 1
            while pnum <= n_pages and pnum <= 300:
                if pnum > 1:
                    page.evaluate(A.GOTO_PAGE_JS, pnum)
                    first = A._wait_first_id(page, prev_first)
                    if first == prev_first:
                        page.wait_for_timeout(3000)
                batch = page.evaluate(A.PARSE_ROWS_JS)
                new = 0
                for r in batch:
                    if r['id'] not in seen:
                        seen.add(r['id'])
                        all_rows.append(r)
                        new += 1
                prev_first = page.evaluate(A.FIRST_ID_JS)
                log('página {}/{}: +{} (acc {}/{})'.format(pnum, n_pages, new, len(all_rows), total))
                pnum += 1

            log('linhas coletadas: {}'.format(len(all_rows)))
            prods = Counter(r.get('produto') or '(vazio)' for r in all_rows)
            log('produtos na coleta (esperados: {})'.format(len(PRODUTO_NOMES) if PRODUTO_NOMES else 'todos') + ' : ' + json.dumps(dict(prods), ensure_ascii=False))
            inesperados = set(prods) - PRODUTO_NOMES if PRODUTO_NOMES else set()
            if inesperados:
                log('AVISO: produto inesperado na coleta — confira se PRODUTO_IDS ainda é {}: {}'.format(PRODUTO_IDS, sorted(inesperados)))

            ids = [r['id'] for r in all_rows]
            det = A.fetch_details(page, ids)
            for r in all_rows:
                r['det'] = det.get(r['id']) or {'err': 'sem resposta'}
            log('fichas buscadas: {}'.format(len(det)))

            rows, erros = A.build_rows(all_rows, t0)
            # A.parse_valor arredonda para reais inteiros (convenção do Funil de Pasta, que não
            # deve mudar); aqui preservamos os centavos para os totais baterem com o Imobmeet.
            for r in rows:
                d = det.get(r['lead_id']) or {}
                r['valor_negocio'] = parse_valor_exato(d.get('neg'))
                r['valor_renda'] = parse_valor_exato(d.get('renda'))
            if erros:
                log('AVISO {} ficha(s) com problema: {}'.format(len(erros), erros[:15]))
            if len(erros) > max(5, len(all_rows) // 100):  # base parcial não pode sobrescrever a boa
                raise RuntimeError('{} de {} fichas falharam — base NÃO gravada'.format(len(erros), len(all_rows)))

            contatos_path = BASE / 'dados' / 'contatos.tsv'
            contatos = A.load_contatos(contatos_path)
            # grava já os dados (com os contatos conhecidos): se a busca de contatos travar, a base não se perde
            OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
            with open(OUT_PATH, 'w', encoding='utf-8') as f:
                json.dump(rows, f, ensure_ascii=False, indent=1)
            log('pré-gravado {} — {} cadastro(s) (antes da busca de contatos)'.format(OUT_PATH.name, len(rows)))
            faltantes = sorted({r['responsavel'] for r in rows if r['responsavel'] and A.norm(r['responsavel']) not in contatos})
            if faltantes and os.environ.get('SKIP_CONTATOS') == '1':
                log('SKIP_CONTATOS=1 — {} corretor(es) sem contato no contatos.tsv ficam sem telefone/e-mail'.format(len(faltantes)))
                faltantes = []
            if faltantes:
                log('buscando contato de {} corretor(es) novo(s)'.format(len(faltantes)))
                novos = {}
                for i in range(0, len(faltantes), 40):
                    chunk = faltantes[i:i + 40]
                    novos.update(A.extract_contatos(page, chunk))
                    for nome, info in novos.items():  # salva a cada lote (retomável se travar)
                        contatos[A.norm(nome)] = info
                    A.save_contatos(contatos_path, contatos)
                    log('contatos: lote {}/{} ok'.format(i // 40 + 1, (len(faltantes) + 39) // 40))
                for nome, info in novos.items():
                    contatos[A.norm(nome)] = info
                A.save_contatos(contatos_path, contatos)
                log('contatos.tsv atualizado com {} novo(s)'.format(len(novos)))

            for r in rows:
                c = contatos.get(A.norm(r['responsavel']))
                if c:
                    r['resp_tel'], r['resp_email'] = c['tel'], c['email']
                r['corretor_sem_contato'] = not r['resp_tel'] and not r['resp_email']
        finally:
            browser.close()

    used_tags = sorted({t for r in rows for t in r['tags_list']})
    log('tags distintas encontradas ({}): {}'.format(len(used_tags), used_tags))
    catmap = json.loads((BASE / 'dados' / 'catmap.json').read_text(encoding='utf-8'))
    desconhecidas = sorted(t for t in used_tags if t not in catmap)
    if desconhecidas:
        log('AVISO: tag(s) nova(s) fora de dados/catmap.json (categorizar manualmente): {}'.format(desconhecidas))

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT_PATH, 'w', encoding='utf-8') as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)
    log('gravado {} — {} cadastro(s)'.format(OUT_PATH, len(rows)))
    dur = (datetime.datetime.now() - t0).total_seconds()
    log('==== fim — {:.1f}s ===='.format(dur))


if __name__ == '__main__':
    main()
