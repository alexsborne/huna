"""Gera ../funilvendas_3.html e ../dados/funilvendas_3_dados.json

12/10/2026: painel com visual próprio (src/funil3.html — marcação, CSS e JS independentes do funilvendas_2,
sem Chart.js), sobre base própria (dados/rows_vendas_3.json, extraída com
VENDAS_ALVO=multi VENDAS_OUT=<handoff>/dados/rows_vendas_3.json python automacao/extrair_vendas_siena.py)
e SEM telefones e e-mails (cliente e corretor). O JSON enxuto também é gravado à parte, para subir no
Claude Dashboards (claude.ai). Não altera funilvendas_2.html nem rows_vendas_2.json.
Alertas que dependiam do contato viram flags calculadas aqui: sem_email ('Sim' também quando o e-mail
está vazio) e dup_tel (mesmo telefone em mais de um cadastro).
"""
import json, re, datetime, zoneinfo

rows = json.load(open('../dados/rows_vendas_3.json', encoding='utf-8'))
CAT = json.load(open('../dados/catmap.json', encoding='utf-8'))
keep = ['lead_id', 'numero', 'nome', 'telefone', 'email', 'sem_email', 'etapa', 'responsavel', 'equipe',
        'produto', 'origem', 'finalidade', 'valor_renda', 'valor_negocio', 'plano_pagamento', 'cadastro',
        'mes', 'data', 'dias_cadastro', 'dias_sem_movimento', 'ultima_atualizacao', 'tags_list', 'n_tags',
        'corretor_sem_contato']
slim = [{k: r.get(k) for k in keep} for r in rows]

_tel = {}
for r in slim:
    if r.get('telefone'):
        _tel[r['telefone']] = _tel.get(r['telefone'], 0) + 1
for r in slim:
    r['sem_email'] = 'Sim' if r.get('sem_email') == 'Sim' or not r.get('email') else 'Não'
    r['dup_tel'] = bool(r.get('telefone')) and _tel[r['telefone']] > 1
    del r['telefone'], r['email']
    # há cadastros com o e-mail digitado no campo nome
    r['nome'] = re.sub(r'[\w.+-]+@[\w-]+\.[\w.]+', '[e-mail removido]', r.get('nome') or '').strip() or '[e-mail removido]'
json.dump(slim, open('../dados/funilvendas_3_dados.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)

now = datetime.datetime.now(zoneinfo.ZoneInfo('America/Sao_Paulo'))
BUILD = now.strftime('%d/%m/%Y %H:%M')

# logo vetorial: sprite SVG + <use> (mesmo esquema do rebuild_vendas_2.py)
_svg = open('logo_nexo.svg', encoding='utf-8').read()
_vb = _svg.split('viewBox="')[1].split('"')[0]
_w, _h = _vb.split()[2], _vb.split()[3]
LOGO_SPRITE = (f'<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>'
               f'<symbol id="nexoLogo" viewBox="{_vb}">{_svg.split("-->", 1)[1].strip()}</symbol></defs></svg>')
LOGO_USE = (f'<svg class="logo" viewBox="0 0 {_w} {_h}" role="img" aria-label="Nexo Gestão Imobiliária">'
            f'<use href="#nexoLogo" width="{_w}" height="{_h}"/></svg>')

html = open('funil3.html', encoding='utf-8').read()
for k, v in {'__LOGO_SPRITE__': LOGO_SPRITE, '__LOGO_USE__': LOGO_USE, '__BUILD__': BUILD,
             '__CATMAP__': json.dumps(CAT, ensure_ascii=False),
             '__DATA__': json.dumps(slim, ensure_ascii=False, separators=(',', ':'))}.items():
    assert k in html, k
    html = html.replace(k, v)
assert not re.search(r'[\w.+-]+@[\w-]+\.[\w]{2,}', html.split('const DATA')[1]), 'sobrou e-mail nos dados'
open('../funilvendas_3.html', 'w', encoding='utf-8').write(html)
print('ok', BUILD, len(slim), 'cadastros', len(html) // 1024, 'KB')
