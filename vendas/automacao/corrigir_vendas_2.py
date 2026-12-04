#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Correção pós-extração do funilvendas_2 (dados/rows_vendas_2.json) contra o Imobmeet ao vivo.

A extração completa leva ~20 min; leads que mudam de etapa/valor nesse intervalo ficam defasados.
Este script, rodado logo depois da extração:
  1. relê a listagem do Funil de Venda (126, sem filtro de produto) — ~5 min, traz etapa/responsável/produto;
  2. acha leads novos, que saíram do funil ou que mudaram, e busca só as fichas deles;
  3. lê o Kanban /leads/gestao/126 (quantidade e valor por etapa) e compara com a base;
     etapa com quantidade ou valor diferente -> busca de novo as fichas de todos os leads dela;
  4. repete até bater (no máximo 3 rodadas) e grava a base corrigida.
Uso: python automacao/corrigir_vendas_2.py      (log em automacao/log_vendas_2.txt)
"""
import os
import re
import sys
import json
import datetime
import unicodedata
from pathlib import Path

AUT = Path(__file__).resolve().parent
BASE = AUT.parent
sys.path.insert(0, str(AUT))
import atualizar as A  # noqa: E402
from extrair_vendas_siena import parse_valor_exato  # noqa: E402

OUT_PATH = BASE / 'dados' / 'rows_vendas_2.json'
# VENDAS_OUT=<arquivo> corrige outra base (12/10/2026: dados/rows_vendas_4.json do funilvendas_4)
if os.environ.get('VENDAS_OUT'):
    OUT_PATH = Path(os.environ['VENDAS_OUT'])
LOG_PATH = AUT / 'log_vendas_2.txt'
FUNIL_ID = '126'
COMPARA = ('etapa', 'responsavel', 'equipe', 'produto', 'nome', 'origem', 'cadastro', 'numero')


def log(msg):
    line = '[{}] {}'.format(datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S'), msg)
    print(line, flush=True)
    with open(LOG_PATH, 'a', encoding='utf-8') as f:
        f.write(line + '\n')


A.log = log


def chave(s):
    """Nome de etapa -> só letras ASCII minúsculas (ignora acento e caractere estragado)."""
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z]', '', s)


def listar(page):
    """Listagem paginada do funil 126 inteiro; devolve (total anunciado, linhas cruas)."""
    A.open_leads_table(page)
    page.evaluate(A.APPLY_FUNIL_JS, FUNIL_ID)
    page.wait_for_timeout(9000)
    total = page.evaluate(A.PAG_TOTAL_JS) or 0
    n_pages = max(1, (total + 49) // 50)
    log('total anunciado: {} ({} página(s))'.format(total, n_pages))
    rows, seen, prev = [], set(), None
    for pnum in range(1, min(n_pages, 300) + 1):
        if pnum > 1:
            page.evaluate(A.GOTO_PAGE_JS, pnum)
            if A._wait_first_id(page, prev) == prev:
                page.wait_for_timeout(3000)
        for r in page.evaluate(A.PARSE_ROWS_JS):
            if r['id'] not in seen:
                seen.add(r['id'])
                rows.append(r)
        prev = page.evaluate(A.FIRST_ID_JS)
    log('listagem relida: {} cadastro(s)'.format(len(rows)))
    return total, rows


def montar(raws, det, t0):
    for r in raws:
        r['det'] = (det.get(r['id']) or {'err': 'sem resposta'}) if det is not None else {}
    rows, erros = A.build_rows(raws, t0)
    if det is not None:
        for r in rows:
            d = det.get(r['lead_id']) or {}
            r['valor_negocio'] = parse_valor_exato(d.get('neg'))
            r['valor_renda'] = parse_valor_exato(d.get('renda'))
    return rows, erros


def kanban(page):
    base = re.match(r'https?://[^/]+', A.IMOBMEET_BASE).group(0)
    A.goto_with_retry(page, base + '/leads/gestao/' + FUNIL_ID)
    page.wait_for_timeout(15000)
    txt = page.evaluate('() => document.body.innerText')
    cols = {}
    for m in re.finditer(r'(?m)^([^\n]{2,60})\n+\s*(\d+)\s*\n+\s*R\$\s*([\d.]+,\d\d)\s*$', txt):
        cols[chave(m.group(1))] = (m.group(1).strip(), int(m.group(2)), float(m.group(3).replace('.', '').replace(',', '.')))
    return cols


def por_etapa(rows):
    out = {}
    for r in rows:
        k = chave(r['etapa'])
        n, v = out.get(k, (0, 0.0))
        out[k] = (n + 1, v + (r['valor_negocio'] or 0))
    return out


def main():
    t0 = datetime.datetime.now()
    log('==== início correção funilvendas_2 contra o Imobmeet ====')
    A.load_env(AUT / '.env')
    user, pwd = os.environ['IMOBMEET_USER'], os.environ['IMOBMEET_PASS']
    login_url = os.environ.get('IMOBMEET_LOGIN_URL', A.IMOBMEET_BASE)
    base_rows = {r['lead_id']: r for r in json.load(open(OUT_PATH, encoding='utf-8'))}
    contatos = A.load_contatos(BASE / 'dados' / 'contatos.tsv')
    corrigidos = {}

    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, channel='chrome')
        page = browser.new_page()
        page.set_default_timeout(90000)
        try:
            page.goto(login_url, wait_until='domcontentloaded')
            page.locator('#email').fill(user, timeout=15000)
            page.locator('#senha').fill(pwd, timeout=15000)
            page.get_by_role('button', name=re.compile('entrar|login|acessar|sign ?in', re.I)).first.click()
            page.wait_for_timeout(6000)
            log('login ok')

            def buscar_e_mesclar(ids):
                ids = sorted(ids, key=int)
                det = A.fetch_details(page, ids)
                novos, erros = montar([dict(raw_by[i]) for i in ids], det, t0)
                if erros:
                    log('AVISO fichas com problema: {}'.format(erros[:10]))
                for r in novos:
                    c = contatos.get(A.norm(r['responsavel']))
                    if c:
                        r['resp_tel'], r['resp_email'] = c['tel'], c['email']
                    r['corretor_sem_contato'] = not r['resp_tel'] and not r['resp_email']
                    b = base_rows.get(r['lead_id'])
                    if b is None:
                        corrigidos[r['lead_id']] = 'novo ({}, {})'.format(r['etapa'], r['produto'])
                    else:
                        dif = [k for k in COMPARA + ('valor_negocio', 'valor_renda', 'tags_list', 'email', 'telefone')
                               if b.get(k) != r.get(k)]
                        if dif:
                            corrigidos[r['lead_id']] = '; '.join('{}: {} -> {}'.format(k, b.get(k), r.get(k)) for k in dif)
                    base_rows[r['lead_id']] = r

            for rodada in range(1, 4):
                total, raws = listar(page)
                raw_by = {r['id']: r for r in raws}
                leves, _ = montar([dict(r) for r in raws], None, t0)
                leve_by = {r['lead_id']: r for r in leves}
                sairam = [i for i in base_rows if i not in raw_by]
                for i in sairam:
                    corrigidos[i] = 'saiu do funil (estava em {})'.format(base_rows[i]['etapa'])
                    del base_rows[i]
                buscar = [i for i, lv in leve_by.items()
                          if i not in base_rows or any((base_rows[i].get(k) or '') != (lv.get(k) or '') for k in COMPARA)]
                log('rodada {}: {} novo(s)/alterado(s), {} saíram do funil'.format(rodada, len(buscar), len(sairam)))
                if buscar:
                    buscar_e_mesclar(buscar)

                cols = kanban(page)
                lido_em = datetime.datetime.now().strftime('%H:%M:%S')
                ours = por_etapa(base_rows.values())
                ruins = [k for k in set(cols) | set(ours)
                         if cols.get(k, (k, 0, 0.0))[1] != ours.get(k, (0, 0.0))[0]
                         or abs(cols.get(k, (k, 0, 0.0))[2] - ours.get(k, (0, 0.0))[1]) > 0.05]
                if not ruins:
                    log('rodada {}: base bate com o Kanban'.format(rodada))
                    break
                ids = set()
                for k in ruins:
                    log('  etapa divergente {!r}: Imobmeet {} / base {} — buscando fichas da etapa'.format(
                        cols.get(k, (k,))[0], cols.get(k, (k, 0, 0))[1:], ours.get(k)))
                    ids |= {i for i, lv in leve_by.items() if chave(lv['etapa']) == k}
                if ids:
                    buscar_e_mesclar(ids)
            else:
                log('AVISO: após 3 rodadas ainda há divergência (CRM em movimento)')

            # conferência final: tabela da última leitura do Kanban (a mesma usada na decisão acima). Reler o
            # Kanban aqui acusava "divergência" por qualquer lead movido nos segundos seguintes (06/10/2026).
            ours = por_etapa(base_rows.values())
            ok = True
            for k in sorted(set(cols) | set(ours)):
                ci, oi = cols.get(k, (k, 0, 0.0)), ours.get(k, (0, 0.0))
                bate = ci[1] == oi[0] and abs(ci[2] - oi[1]) < 0.05
                ok &= bate
                log('  {} {}: Imobmeet {} · R$ {:,.2f} | base {} · R$ {:,.2f}'.format(
                    'ok   ' if bate else 'DIFER', ci[0], ci[1], ci[2], oi[0], oi[1]))
            log('conferência final com o Kanban lido às {}: '.format(lido_em) + ('tudo bate' if ok else 'há divergência'))
        finally:
            browser.close()

    rows = sorted(base_rows.values(), key=lambda r: int(r['lead_id']))
    with open(OUT_PATH, 'w', encoding='utf-8') as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)
    log('{} correção(ões):'.format(len(corrigidos)))
    for i, m in sorted(corrigidos.items(), key=lambda x: int(x[0])):
        log('  lead {} (nº {}): {}'.format(i, (base_rows.get(i) or {}).get('numero', '?'), m))
    log('gravado {} — {} cadastro(s)'.format(OUT_PATH, len(rows)))
    log('==== fim correção — {:.1f}s ===='.format((datetime.datetime.now() - t0).total_seconds()))


if __name__ == '__main__':
    main()
