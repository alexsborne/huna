"""Gera ../funilvendas_4.html (12/10/2026) — "Espelho do Funil de Venda"

Painel de análise completa do Funil de Venda (126) do Imobmeet, fonte única em src/funil4.html (marcação, CSS e
JS próprios, sem biblioteca de gráficos). Base própria: dados/rows_vendas_4.json, extraída com
VENDAS_ALVO=multi VENDAS_OUT=<handoff>/dados/rows_vendas_4.json python automacao/extrair_vendas_siena.py
Sem telefones e e-mails (cliente e corretor): viram as flags sem_email e dup_tel antes de embutir.
Não altera nenhum outro .html.
"""
import json, re, datetime, zoneinfo

rows = json.load(open('../dados/rows_vendas_4.json', encoding='utf-8'))
CAT = json.load(open('../dados/catmap.json', encoding='utf-8'))
keep = ['lead_id', 'numero', 'nome', 'telefone', 'email', 'sem_email', 'etapa', 'responsavel', 'equipe', 'produto',
        'origem', 'finalidade', 'valor_renda', 'valor_negocio', 'cadastro', 'ultima_atualizacao', 'dias_cadastro',
        'dias_sem_movimento', 'tags_list', 'corretor_sem_contato']
slim = [{k: r.get(k) for k in keep} for r in rows]
EMAIL = r'[\w.+-]+@[\w-]+\.[\w.]+'
_tel = {}
for r in slim:
    if r.get('telefone'):
        _tel[r['telefone']] = _tel.get(r['telefone'], 0) + 1
for r in slim:
    r['sem_email'] = 'Sim' if r.get('sem_email') == 'Sim' or not r.get('email') else 'Não'
    r['dup_tel'] = bool(r.get('telefone')) and _tel[r['telefone']] > 1
    del r['telefone'], r['email']
    # há cadastros com o e-mail digitado no campo nome
    r['nome'] = re.sub(EMAIL, '[e-mail removido]', r.get('nome') or '').strip() or '[sem nome]'

now = datetime.datetime.now(zoneinfo.ZoneInfo('America/Sao_Paulo'))
BUILD = now.strftime('%d/%m/%Y %H:%M')
import os
EXTRACAO = datetime.datetime.fromtimestamp(os.path.getmtime('../dados/rows_vendas_4.json'),
                                           zoneinfo.ZoneInfo('America/Sao_Paulo')).strftime('%d/%m/%Y %H:%M')

# logo vetorial: sprite SVG + <use> (mesmo esquema do rebuild_vendas_2.py)
_svg = open('logo_nexo.svg', encoding='utf-8').read()
_vb = _svg.split('viewBox="')[1].split('"')[0]
_w, _h = _vb.split()[2], _vb.split()[3]
LOGO_SPRITE = (f'<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>'
               f'<symbol id="nexoLogo" viewBox="{_vb}">{_svg.split("-->", 1)[1].strip()}</symbol></defs></svg>')
LOGO_USE = (f'<svg class="logo" viewBox="0 0 {_w} {_h}" role="img" aria-label="Nexo Gestão Imobiliária">'
            f'<use href="#nexoLogo" width="{_w}" height="{_h}"/></svg>')

html = open('funil4.html', encoding='utf-8').read()
data = json.dumps(slim, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
for k, v in {'__LOGO_SPRITE__': LOGO_SPRITE, '__LOGO_USE__': LOGO_USE, '__BUILD__': BUILD, '__EXTRACAO__': EXTRACAO,
             '__CATMAP__': json.dumps(CAT, ensure_ascii=False), '__DATA__': data}.items():
    assert k in html, k
    html = html.replace(k, v)
assert not re.search(r'[\w.+-]+@[\w-]+\.[a-z]{2,}', data), 'sobrou e-mail nos dados'
open('../funilvendas_4.html', 'w', encoding='utf-8').write(html)
print('ok', BUILD, len(slim), 'cadastros', len(html) // 1024, 'KB')
