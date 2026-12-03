import json, datetime, zoneinfo, os

rows = json.load(open('../dados/rows_vendas.json', encoding='utf-8'))
CAT = json.load(open('../dados/catmap.json', encoding='utf-8'))
keep = ['lead_id', 'numero', 'nome', 'telefone', 'email', 'sem_email', 'etapa', 'responsavel', 'equipe',
        'produto', 'origem', 'finalidade', 'valor_renda', 'valor_negocio', 'plano_pagamento', 'cadastro',
        'mes', 'data', 'dias_cadastro', 'dias_sem_movimento', 'ultima_atualizacao', 'tags_list', 'n_tags',
        'resp_tel', 'resp_email', 'corretor_sem_contato']
slim = [{k: r.get(k) for k in keep} for r in rows]
logo = open('logo_b64.txt', encoding='utf-8').read().strip()
app = open('venda.js', encoding='utf-8').read()
app = app.replace('__DATA__', json.dumps(slim, ensure_ascii=False, separators=(',', ':')))
app = app.replace('__CATMAP__', json.dumps(CAT, ensure_ascii=False))
app = app.replace('__LOGO__', logo)
BUILD = datetime.datetime.now(zoneinfo.ZoneInfo('America/Sao_Paulo')).strftime('%d/%m/%Y %H:%M')
EXTRACAO = datetime.datetime.now(zoneinfo.ZoneInfo('America/Sao_Paulo')).strftime('%d/%m/%Y')
app = app.replace('__EXTRACAO__', EXTRACAO)
EXTRACAO_HM = datetime.datetime.fromtimestamp(os.path.getmtime('../dados/rows_vendas.json'), zoneinfo.ZoneInfo('America/Sao_Paulo')).strftime('%d/%m/%Y %H:%M')  # data+hora visíveis; HOJE do JS segue só a data

head = open('head2.html', encoding='utf-8').read().replace('__TITLE__', 'Painel Funil de Venda')
head += '\n<style>\n' + open('zebra.css', encoding='utf-8').read() + '</style>'  # tabelas zebradas (só Funil de Venda)
body = (open('body_vendas.html', encoding='utf-8').read()
        .replace('__LOGO__', logo).replace('__BUILD__', BUILD).replace('__EXTRACAO__', EXTRACAO_HM))
libs = '<script>\n' + open('chart.min.js', encoding='utf-8').read() + '\n</script>'
script = libs + '\n<script>\n' + app + '\n</script>'
html = ('<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1">\n' + head +
        '\n</head>\n<body>\n' + body + '\n' + script + '\n</body>\n</html>')
open('Painel_Funil_de_Venda_Siena.html', 'w', encoding='utf-8').write(html)

# mesma prática de privacidade já usada em index.html (Funil de Pasta): bloquear indexação,
# já que a página expõe nome/telefone/e-mail de clientes e corretores.
anchor = '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
metas = '<meta name="robots" content="noindex,nofollow,noarchive,noimageindex">\n<meta name="googlebot" content="noindex,nofollow">\n'
html_noindex = html.replace(anchor, anchor + metas, 1)
# 13/11/2026: painel passou a ter todos os produtos do funil 126 — textos de escopo ajustados aqui (body_vendas.html é compartilhado com o _2)
for _a, _b in [('<h1>Painel do Funil de Venda — Villagio Siena</h1>', '<h1>Painel do Funil de Venda</h1>'), ('"85 VILLAGIO SIENA" x "97 VILLAGIO SIENA ( LOTES BRDU )" — clique numa barra para isolar um produto.', 'Todos os produtos do Funil de Venda — clique numa barra para isolar um produto.'), ('Base de Cadastros — Funil de Venda (Villagio Siena)', 'Base de Cadastros — Funil de Venda'), ('produtos "85 VILLAGIO SIENA" e "97 VILLAGIO SIENA ( LOTES BRDU )". Use o filtro "Produto" no topo para ver um empreendimento, o outro, ou os dois juntos (padrão sem filtro = os dois).', 'todos os produtos. Use o filtro "Produto" no topo para ver um ou mais empreendimentos (padrão sem filtro = todos). A aba "Previsão x Execução" considera só 85 e 97 Villagio Siena (metas SIENA).')]:
    assert _a in html_noindex, _a
    html_noindex = html_noindex.replace(_a, _b)
# 14/11/2026: cabeçalho no mesmo padrão do funilvendas_4 (faixa escura, logo -> index, título + subtítulo, busca)
import re as _re
_svg = open('logo_nexo.svg', encoding='utf-8').read()
_vb = _svg.split('viewBox="')[1].split('"')[0]; _w, _h = _vb.split()[2], _vb.split()[3]
_sprite = (f'<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>'
           f'<symbol id="nexoLogo" viewBox="{_vb}">{_svg.split("-->", 1)[1].strip()}</symbol></defs></svg>')
_use = f'<svg class="t4logo" viewBox="0 0 {_w} {_h}" role="img" aria-label="Nexo Gestão Imobiliária"><use href="#nexoLogo" width="{_w}" height="{_h}"/></svg>'
_hdr = (f'<a href="index.html" title="Voltar à página inicial" class="t4a">{_use}</a>'
        f'<h1 class="t4h">Painel do Funil de Venda<span>Dados do Imobmeet de {EXTRACAO_HM}, todos os produtos do funil &middot; '
        f'<b id="bTot">142</b> cadastros &middot; <b id="bTags">12</b> tags em uso</span></h1><div style="flex:1"></div>'
        f'<label for="qTop" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">Buscar cadastro</label>'
        f'<input id="qTop" class="t4q" type="search" placeholder="Buscar cliente, nº, corretor, equipe ou tag">\n    ')
html_noindex, _n = _re.subn(r'<div class="brand">.*?(?=<div class="theme-switch">)', lambda m: _hdr, html_noindex, count=1, flags=_re.S)
assert _n == 1
_css = ('<style>#hdr .hdr-in{background:#141c47;padding:12px 24px}#hdr{background:#141c47}'
        '.t4a{line-height:0;flex:0 0 auto}.t4logo{height:30px;width:auto;display:block}'
        '.t4h{margin:0;font:500 18px/1.15 "Bahnschrift SemiCondensed","Barlow Semi Condensed","Bahnschrift","Arial Narrow",system-ui,sans-serif;letter-spacing:.2px;color:#fff;min-width:0}'
        '.t4h span{display:block;font:400 12.5px "Bahnschrift","Segoe UI",system-ui,sans-serif;color:#aab0cc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
        '.t4h span b{color:#fff;font-weight:600}'
        '#hdr input.t4q{background:#232a5a!important;border:1px solid #39417a!important;border-radius:6px!important;color:#fff!important;padding:7px 10px!important;width:260px!important;max-width:260px;flex:0 0 260px;font:inherit;box-shadow:none!important;margin:0}#hdr input.t4q::placeholder{color:#8f96bd}'
        'body.shrunk #hdr .hdr-in{padding:7px 24px}body.shrunk .t4h span{display:none}'
        '@media(max-width:820px){#hdr input.t4q{width:130px!important;flex-basis:130px}.t4h{font-size:15px}.t4h span{display:none}}</style>')
_js = ('<script>(function(){var t=document.getElementById("qTop");if(!t)return;t.addEventListener("input",function(){'
       'var q=document.getElementById("q");if(!q)return;q.value=t.value;'
       'var b=document.querySelector(\'.tab[data-tab="base"]\');if(b&&b.getAttribute("aria-selected")!=="true")b.click();'
       'if(q.oninput)q.oninput();});})();</script>')
html_noindex = html_noindex.replace('</head>', _css + '</head>', 1).replace('<body>', '<body>\n' + _sprite, 1).replace('</body>', _js + '</body>', 1)
open('../funilvendas.html', 'w', encoding='utf-8').write(html_noindex)

print('ok', BUILD, len(rows), 'cadastros')
