# funilvendas_5.html = funilvendas.html (mesmas regras de cálculo) + visual "Executivo" (visual_5.css/js).
# Rodar DEPOIS de rebuild_vendas.py e inject_aba_vendas.py.
import re
h = open('../funilvendas.html', encoding='utf-8').read()
css = open('visual_5.css', encoding='utf-8').read()
js = open('visual_5.js', encoding='utf-8').read()
SER_OLD = 'SER=["#2a78d6","#eb6834","#1baf7a","#eda100","#e87ba4","#008300","#4a3aa7","#e34948","#6b5b95","#00a6a6","#c2185b","#795548"];'
SER_NEW = 'SER=["#0f7c90","#f08a4b","#2bb673","#f2b134","#d9577a","#5b7cfa","#7c4dbb","#e04f5f","#38bdf8","#a3a948","#0f3d5e","#94a3b8"];'
PAL_OLD = "const PAL=['#1f3a68','#e0a030','#e4572e','#3d6fb0','#2f8f6f','#8c2f39','#7a8aa6','#b36b00','#5b8bd0','#c9a227']"
PAL_NEW = "const PAL=['#0f7c90','#f08a4b','#2bb673','#5b7cfa','#d9577a','#7c4dbb','#94a3b8','#f2b134','#38bdf8','#a3a948']"
for a, b in [(SER_OLD, SER_NEW), (PAL_OLD, PAL_NEW),
             ("{id:'nexo',label:'Nexo (padrão)'},", "{id:'exec',label:'Executivo (padrão)'},\n  {id:'nexo',label:'Nexo'},"),
             ("let saved='nexo';", "let saved='exec';"), ("localStorage.getItem('nexoVendaTema')||'nexo'", "localStorage.getItem('nexoVendaTema')||'exec'"),
             ("if(!THEMES.some(t=>t.id===saved)) saved='nexo';\n  if(saved!=='nexo') document", "if(!THEMES.some(t=>t.id===saved)) saved='exec';\n  document"),
             ('<title>Painel Funil de Venda</title>', '<title>Painel Funil de Venda — Executivo</title>'),
             ('>Painel do Funil de Venda<span>', '>Painel do Funil de Venda <small style="font-weight:400;opacity:.75">· Executivo</small><span>')]:
    assert h.count(a) >= 1, a[:60]
    h = h.replace(a, b)
for o, n in {'#2a78d6': '#0f7c90', '#eb6834': '#f08a4b', '#1baf7a': '#2bb673', '#eda100': '#f2b134', '#e87ba4': '#d9577a',
             '#4a3aa7': '#7c4dbb', '#e34948': '#e04f5f'}.items():  # paleta nova também nas cores fixas dos gráficos
    h = h.replace(o, n)
# padrões do Chart.js precisam valer ANTES de os gráficos nascerem: entram logo antes da 1ª configuração do app
_k = 'Chart.defaults.color=INK2;'
assert _k in h
h = h.replace(_k, open('visual_5_chart.js', encoding='utf-8').read() + _k, 1)
h = h.replace('nexoVendaTema', 'nexoVendaTema5')  # tema próprio: não interfere no tema escolhido nos outros painéis
h = h.replace('</head>', '<style id="visual5">' + css + '</style></head>', 1)
h = h.replace('<html lang="pt-BR">', '<html lang="pt-BR" data-theme="exec">', 1)
i = h.rfind('</body>')
h = h[:i] + '<script id="visual5js">' + js + '</script>' + h[i:]
assert 'data-theme="exec"' in h and 'visual5js' in h
open('../funilvendas_5.html', 'w', encoding='utf-8').write(h)
print('ok funilvendas_5.html', len(h) // 1024, 'KB')
