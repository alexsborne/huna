"""Gera ../funilvendas_2.html

É o funilvendas.html (mesmos dados, cabeçalho, filtros inline, gráficos, tabelas, exportações e
lógica de filtros — tudo vindo de head2.html / body_vendas.html / venda.js) com UMA mudança: a barra
de abas horizontal é substituída pelo menu lateral retrátil do funilvendas_novo_grok.html.

As trocas são feitas em memória sobre as fontes originais (com assert), então qualquer melhoria
futura em venda.js / body_vendas.html / head2.html já entra aqui na próxima geração.
Não altera funilvendas.html nem rebuild_vendas.py.
"""
import json, datetime, zoneinfo, os

# base multi-produto (Siena + Veneto, Texas, Reserva do Parque I/II, Verona I/II — pedido de 01/10/2026),
# extraída com VENDAS_ALVO=multi python automacao/extrair_vendas_siena.py
rows = json.load(open('../dados/rows_vendas_2.json', encoding='utf-8'))
CAT = json.load(open('../dados/catmap.json', encoding='utf-8'))
keep = ['lead_id', 'numero', 'nome', 'telefone', 'email', 'sem_email', 'etapa', 'responsavel', 'equipe',
        'produto', 'origem', 'finalidade', 'valor_renda', 'valor_negocio', 'plano_pagamento', 'cadastro',
        'mes', 'data', 'dias_cadastro', 'dias_sem_movimento', 'ultima_atualizacao', 'tags_list', 'n_tags',
        'resp_tel', 'resp_email', 'corretor_sem_contato']
slim = [{k: r.get(k) for k in keep} for r in rows]
logo = open('logo_b64.txt', encoding='utf-8').read().strip()
now = datetime.datetime.now(zoneinfo.ZoneInfo('America/Sao_Paulo'))
BUILD = now.strftime('%d/%m/%Y %H:%M')
EXTRACAO = now.strftime('%d/%m/%Y')
EXTRACAO_HM = datetime.datetime.fromtimestamp(os.path.getmtime('../dados/rows_vendas_2.json'), zoneinfo.ZoneInfo('America/Sao_Paulo')).strftime('%d/%m/%Y %H:%M')  # data+hora visíveis; HOJE do JS segue só a data


def sub(text, old, new, label):
    assert text.count(old) == 1, f'{label}: esperava 1 ocorrência, achei {text.count(old)}'
    return text.replace(old, new)


# ---------------------------------------------------------------- markup
body = open('body_vendas.html', encoding='utf-8').read()

ICO_MENU = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>'
ICO_LEFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>'
ICO_HIDE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v16M8 8l-4 4 4 4M21 12H8"/></svg>'
ICO_ICONS = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1.2"/><rect x="4" y="14" width="6" height="6" rx="1.2"/><path d="M14 7h6M14 17h6"/></svg>'
ICO_RIGHT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>'

# 0) logo vetorial (sem caixa branca, alta definição): sprite SVG único + <use> no cabeçalho e no menu
_svg = open('logo_nexo.svg', encoding='utf-8').read()
_vb = _svg.split('viewBox="')[1].split('"')[0]                 # "x y w h" gravado por make_logo_svg.py
_w, _h = _vb.split()[2], _vb.split()[3]
LOGO_SPRITE = (f'<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>'
               f'<symbol id="nexoLogo" viewBox="{_vb}">{_svg.split("-->",1)[1].strip()}</symbol></defs></svg>\n')
LOGO_USE = (f'<svg class="logo-svg" viewBox="0 0 {_w} {_h}" role="img" aria-label="Nexo Gestão Imobiliária">'
            f'<use href="#nexoLogo" width="{_w}" height="{_h}"/></svg>')
# clicar no logo da Nexo (cabeçalho ou menu lateral) volta para a página inicial
LOGO_LINK = '<a class="logo-home" href="index.html" title="Voltar à página inicial" aria-label="Voltar à página inicial">' + LOGO_USE + '</a>'
body = sub(body, '<img src="data:image/png;base64,__LOGO__" alt="Nexo Gestão Imobiliária">', LOGO_LINK, 'logo do cabeçalho')

# 1) tira a barra de abas do cabeçalho
body = sub(body, '  <nav id="tabs"><div class="tabs-in" id="tabsIn" role="tablist"></div></nav>\n', '', 'nav de abas')
# 2) botão de menu (só aparece no celular) no início do cabeçalho
body = sub(body, '  <div class="hdr-in">\n',
           '  <div class="hdr-in">\n    <button type="button" id="navBtn" aria-label="Abrir menu" aria-expanded="false" aria-controls="side" title="Menu">'
           + ICO_MENU + '</button>\n', 'hdr-in')
# 3) menu lateral + aba "peek" + cortina (mobile)
side = ('<div id="spacer"></div>\n'
        '<aside id="side" aria-label="Seções do painel">\n'
        '  <div class="brand-side"><div class="logo">' + LOGO_LINK + '</div>'
        '<div><div class="brand-t">Funil de Venda — Empreendimentos</div><div class="brand-s">CRM Imobmeet · TAJ Empreendimentos</div></div></div>\n'
        '  <nav><div class="tabs-in" id="tabsIn" role="tablist"></div></nav>\n'
        '  <div class="side-foot"><div class="side-info"><span class="lb">Base de dados</span>Extraído em <b>__EXTRACAO__</b><br><b id="sTot">0</b> cadastros · <b id="sTags">0</b> tags</div>'
        '<button type="button" class="side-toggle" id="sideToggle" aria-expanded="true" title="Recolher o menu lateral">'
        + ICO_LEFT + '<span>Recolher menu</span></button>'
        '<button type="button" class="side-toggle" id="sideHide" title="Ocultar o menu por completo (só o relatório, em largura total)">'
        + ICO_HIDE + '<span>Ocultar menu</span></button></div>\n'
        '</aside>\n'
        '<div class="side-peek" id="sidePeek" role="group" aria-label="Mostrar o menu novamente">'
        '<button type="button" data-go="open" title="Mostrar o menu completo" aria-label="Mostrar o menu completo">' + ICO_MENU + '</button>'
        '<button type="button" data-go="rail" title="Mostrar só os ícones do menu" aria-label="Mostrar só os ícones do menu">' + ICO_ICONS + '</button></div>\n'
        '<div id="sideScrim"></div>\n')
body = sub(body, '<div id="spacer"></div>\n', side, 'spacer')
# 3b) filtros: sai a barra inline, entra a gaveta lateral do funilvendas_novo_claude (mesmos ids/dimensões)
ICO_FILTER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4 2v-8z"/></svg>'
ICO_UNDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>'
i = body.index('  <div id="fbar">'); j = body.index('  <div id="empty" class="card">')
body = body[:i] + body[j:]
body = sub(body, '<select id="fTema"></select></div>\n',
           '<select id="fTema"></select></div>\n'
           '    <div class="hdr-actions">'
           '<button type="button" class="hbtn" id="btnResetViews" style="display:none" aria-label="Voltar todos os gráficos ao tipo original">'
           '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg><span>Gráficos originais</span></button>'
           '<div class="fsgrp" role="group" aria-label="Tamanho da fonte">'
           '<button type="button" class="hbtn sq" id="fsDown" title="Diminuir a fonte" aria-label="Diminuir a fonte"><span class="fa s">A</span><span class="fm">&minus;</span></button>'
           '<button type="button" class="hbtn fsv" id="fsVal" title="Voltar ao tamanho normal da fonte">100%</button>'
           '<button type="button" class="hbtn sq" id="fsUp" title="Aumentar a fonte" aria-label="Aumentar a fonte"><span class="fa b">A</span><span class="fm">+</span></button></div>'
           '<button type="button" class="hbtn" id="btnFull" aria-pressed="false" title="Tela inteira">'
           '<svg class="i-exp" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'
           '<svg class="i-cmp" viewBox="0 0 24 24" aria-hidden="true" style="display:none"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'
           '<span>Tela inteira</span></button>'
           '<button type="button" class="hbtn sq" id="btnUndoTop" title="Desfazer último filtro" aria-label="Desfazer último filtro">' + ICO_UNDO + '</button>'
           '<button type="button" class="hbtn" id="fbarToggle" aria-expanded="false" aria-controls="fbar" title="Abrir filtros (atalho: F)">'
           + ICO_FILTER + '<span>Filtros</span><span class="nbadge" id="fN"></span></button></div>\n', 'botões de filtro no cabeçalho')
FILT = [('lEtapa', 'fEtapa', 'etapa', 'Passo do funil'), ('lProduto', 'fProduto', 'produto', 'Produto'),
        ('lMarca', 'fMarca', 'tipo_imob', 'Imobiliária'), ('lEquipe', 'fEquipe', 'equipe', 'Equipe'),
        ('lResp', 'fResp', 'responsavel', 'Responsável'), ('lOrigem', 'fOrigem', 'origem', 'Origem'),
        ('lFin', 'fFin', 'finalidade', 'Finalidade'), ('lRenda', 'fRenda', 'faixa', 'Faixa de renda'),
        ('lMes', 'fMes', 'mes', 'Mês de cadastro'), ('lTag', 'fTag', 'tag', 'Tag'), ('lCat', 'fCat', 'categoria', 'Categoria de tag')]
fields = '\n'.join(f'      <div class="f"><label id="{l}">{t}</label><div class="msel" id="{i_}" data-dim="{d}" aria-labelledby="{l}"></div></div>'
                   for l, i_, d, t in FILT)
drawer = ('\n<div id="scrim"></div>\n'
          '<aside id="fbar" aria-label="Filtros do painel">\n'
          '  <div class="fb-h"><div><h2>Filtros</h2><p>Valem para todas as abas do painel</p></div>'
          '<button type="button" class="ibtn" id="fbarClose" aria-label="Fechar filtros" style="font-size:20px;line-height:1">&times;</button></div>\n'
          '  <div class="fb-b">\n    <div class="filters">\n' + fields + '\n'
          '      <div class="f"><label for="fModo">Combinação de tags</label>\n'
          '        <select id="fModo"><option value="or">Qualquer uma (OU)</option><option value="and">Todas (E)</option><option value="none">Somente sem tag</option></select></div>\n'
          '    </div>\n    <div class="chips" id="chips"></div>\n  </div>\n'
          '  <div class="fb-f"><button class="btn sec" id="btnClear">Limpar tudo</button><button class="btn" id="fbarDone">Ver resultados</button></div>\n'
          '</aside>\n'
          '<button type="button" class="btn fbtn" id="fab" aria-label="Abrir filtros">' + ICO_FILTER + '<span>Filtros</span><span class="nbadge" id="fN2"></span></button>\n')
body = body + drawer

# 4) estado inicial do menu antes de pintar (evita "piscar"): fechado no celular ou se o usuário recolheu
pre = ("<script>(function(){try{var n=matchMedia('(max-width:900px)').matches,s=localStorage.getItem('nexoVendaSide2');"
       "if(n||s==='shut'||s==='off')document.body.classList.add('side-shut');if(!n&&s==='off')document.body.classList.add('side-off');}catch(e){}})();</script>\n")
# 3c) Visão Geral: cartão "Valor de negócio somado e médio" (Soma/Média/Mediana) ao lado do gráfico de produtos
body = sub(body, '    <h2 class="sec">Comparativo entre produtos</h2>\n    <div class="card"><p class="ch-t">Cadastros por produto</p>',
           '    <h2 class="sec">Comparativo entre produtos</h2>\n    <div class="grid two">\n    <div class="card"><p class="ch-t">Cadastros por produto</p>', 'grid produtos')
body = sub(body, 'data-chart="cProduto" data-title="Cadastros por produto">Exportar Excel</button></div>\n',
           'data-chart="cProduto" data-title="Cadastros por produto">Exportar Excel</button></div>\n'
           '    <div class="card"><p class="ch-t">Valor de negócio somado e médio</p><p class="ch-s">Resultado da negociação nos cadastros do recorte.</p>\n'
           '      <div id="nValor" class="vtiles"></div></div>\n    </div>\n', 'card de valor')
body = sub(body, '    <h2 class="sec">Resultado da negociação</h2>\n    <div class="card"><p class="ch-t">Valor de negócio somado e médio</p><p class="ch-s" id="nValor">—</p></div>\n',
           '', 'seção antiga de valor')
body = sub(body, '      <div class="tbar" data-table="tHeat"',
           '      <div class="legend" style="margin:0 0 10px"><span>Menos cadastros</span>'
           '<i style="width:120px;height:9px;border-radius:6px;margin:0 8px;background:linear-gradient(90deg,rgba(42,120,214,.10),rgba(42,120,214,.90))"></i>'
           '<span>Mais cadastros (cor mais forte)</span></div>\n      <div class="tbar" data-table="tHeat"', 'legenda do mapa de calor')
body = sub(body, '<div class="cbox tall"><canvas id="cTempo"></canvas></div>',
           '<div class="cbox" style="height:260px"><canvas id="cTempo"></canvas></div>', 'altura do gráfico de entradas por dia')
# 3d) textos de Villagio Siena -> multi-produto (Previsão x Execução continua só Siena: a planilha de metas é dela)
body = sub(body, '<h1>Painel do Funil de Venda — Villagio Siena</h1>', '<h1>Painel do Funil de Venda — Empreendimentos</h1>', 'h1')
body = sub(body, '"85 VILLAGIO SIENA" x "97 VILLAGIO SIENA ( LOTES BRDU )" — clique', 'Um produto por barra — clique', 'subtítulo produtos')
body = sub(body, 'Base de Cadastros — Funil de Venda (Villagio Siena)', 'Base de Cadastros — Funil de Venda (todos os produtos)', 'título base')
# Texto fixo avisando que a tela analisa vários produtos (lista e contagem montadas a partir da base extraída)
from collections import Counter as _Counter
_pc = _Counter(r.get('produto') or '(sem produto)' for r in rows)
_prods = sorted(_pc, key=lambda p: (-_pc[p], p))
_lista = ', '.join(f'{p} ({_pc[p]:,})'.replace(',', '.') for p in _prods)  # nomes como estão no Imobmeet (iguais aos do filtro Produto)
_aviso = ('    <div class="card" id="multiProd" style="margin:0 0 14px;border-left:4px solid var(--navy)">'
          f'<p class="ch-t" style="margin:0 0 4px">Esta tela analisa {len(_prods)} produtos ao mesmo tempo</p>'
          f'<p class="ch-s" style="margin:0">Todos os números, gráficos e tabelas somam os cadastros destes produtos do Funil de Venda: {_lista}. '
          'Para ver um produto só, ou comparar alguns, use o filtro <b>Produto</b> (botão Filtros, no topo); ele vale para todas as abas. '
          'Exceção: a aba <b>Previsão x Execução</b> usa a planilha de metas por imobiliária, que hoje só existe para Villagio Siena. Por isso ela conta só os cadastros de 85 VILLAGIO SIENA, 97 VILLAGIO SIENA ( LOTES BRDU ) e Pasta de Clientes - SIENA.</p>'
          '<p class="ch-s" style="margin:6px 0 0"><b>Observação:</b> a tag "DESISTÊNCIA | PROPOSTA ENVIADA | TROCA DE UNIDADE" apareceu no Imobmeet sem categoria definida e foi classificada como <b>CONTRATO</b>, a mesma categoria da tag parecida "ALTERAÇÃO CONDIÇÃO DE PAGAMENTO | PROPOSTA ENVIADA". A escolha pode ser revista.</p></div>\n')
body = sub(body, '  <div id="panels">\n', '  <div id="panels">\n' + _aviso, 'aviso multi-produto')
body = sub(body, 'produtos "85 VILLAGIO SIENA" e "97 VILLAGIO SIENA ( LOTES BRDU )". Use o filtro "Produto" no topo para ver um empreendimento, o outro, ou os dois juntos (padrão sem filtro = os dois).',
           f'{len(_prods)} produtos analisados juntos ({", ".join(_prods)}). Use o filtro "Produto" para ver um produto só ou comparar alguns (sem filtro = todos).', 'fonte')
body = sub(body, 'só aparecem aqui os passos com pelo menos 1 cadastro de Villagio Siena.', 'só aparecem aqui os passos com pelo menos 1 cadastro de algum dos produtos analisados.', 'passos do funil')
body = sub(body, '<p class="hint">Mesma expectativa de cadastros por imobiliária usada no Painel do Funil de Pasta, planilha "Expectativa de vendas - SIENA" (Lançadoras e Mercado, fornecida pelo usuário em 11/09/2026) — meta acumulada do funil inteiro, sem período. A execução conta cadastros de Villagio Siena no Funil de Venda (produtos 85 e 97 juntos) e agora respeita todos os filtros do topo (Passo, Produto, Mês, Equipe...), além do filtro "Imobiliária" (Lançadora x Mercado).</p>',
           '<p class="hint">Compara a meta de cadastros de cada imobiliária (Lançadoras e Mercado) com o que já entrou no Funil de Venda. A meta é acumulada, sem período. '
           '<b>Atenção:</b> a planilha de metas só existe para Villagio Siena, então esta aba conta apenas os cadastros de 85 VILLAGIO SIENA, 97 VILLAGIO SIENA ( LOTES BRDU ) e Pasta de Clientes - SIENA; os demais produtos da tela ficam de fora daqui. '
           'Os filtros do topo (Passo, Produto, Mês, Equipe, Imobiliária…) continuam valendo.</p>', 'hint previsão')
body = sub(body, 'data-title="Meta x execução por imobiliária (SIENA)"', 'data-title="Meta x execução por imobiliária"', 'export previsão')
body = sub(body, 'Uma linha por imobiliária da planilha SIENA (Lançadoras e Mercado juntas).', 'Uma linha por imobiliária da planilha de metas (Lançadoras e Mercado juntas).', 'detalhamento previsão')
body = sub(body, 'sem imobiliária correspondente na planilha SIENA.', 'sem imobiliária correspondente na planilha de metas.', 'fora da previsão')
body = pre + LOGO_SPRITE + body
body = body.replace('__LOGO__', logo).replace('__BUILD__', BUILD).replace('__EXTRACAO__', EXTRACAO_HM)

# ---------------------------------------------------------------- lógica
# A lógica do funilvendas_2 vive em src/venda_2.js (fonte própria, derivada de venda.js em 29/09/2026 e
# evoluída à parte: filtros globais por clique, tipos de gráfico, vidro, menu de 3 estados, tela inteira...).
# Melhorias feitas em venda.js NÃO entram aqui automaticamente.
app = open('venda_2.js', encoding='utf-8').read()

app = app.replace('__DATA__', json.dumps(slim, ensure_ascii=False, separators=(',', ':')))
app = app.replace('__CATMAP__', json.dumps(CAT, ensure_ascii=False))
app = app.replace('__LOGO__', logo).replace('__EXTRACAO__', EXTRACAO)

# ---------------------------------------------------------------- montagem
head = open('head2.html', encoding='utf-8').read().replace('__TITLE__', 'Painel Funil de Venda — Empreendimentos')
head += '\n<style>\n' + open('side_2.css', encoding='utf-8').read() + open('filters_2.css', encoding='utf-8').read() + open('logo_2.css', encoding='utf-8').read() + open('zebra.css', encoding='utf-8').read() + open('mobile_2.css', encoding='utf-8').read() + open('interact_2.css', encoding='utf-8').read() + open('glass_2.css', encoding='utf-8').read() + open('charts_2.css', encoding='utf-8').read() + '</style>'
# Tamanho da fonte (botões A-/A+): --fsUser vale só para o conteúdo (.wrap) e a gaveta de filtros; cabeçalho e menu ficam em 1.
import re as _re
head = _re.sub(r'font-size:\s*(\d+(?:\.\d+)?)px', lambda m: 'font-size:calc(' + m.group(1) + 'px*var(--fs,1))', head)
head += '\n<style>:root{--fs:1;--fsUser:1}.wrap,#fbar{--fs:var(--fsUser)}</style>'
libs = '<script>\n' + open('chart.min.js', encoding='utf-8').read() + '\n</script>'
script = libs + '\n<script>\n' + app + '\n</script>'
metas = ('<meta name="robots" content="noindex,nofollow,noarchive,noimageindex">\n'
         '<meta name="googlebot" content="noindex,nofollow">\n')
html = ('<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
        '<meta name="theme-color" content="#141c47">\n'
        '<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n'
        '<meta name="apple-mobile-web-app-title" content="Funil de Venda">\n<meta name="format-detection" content="telephone=no">\n'
        + metas + head +
        '\n</head>\n<body>\n' + body + '\n' + script + '\n</body>\n</html>')
open('../funilvendas_2.html', 'w', encoding='utf-8').write(html)
print('ok', BUILD, len(rows), 'cadastros', len(html) // 1024, 'KB')
