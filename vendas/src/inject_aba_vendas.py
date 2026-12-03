# Injeta a aba "Vendas Realizadas" (src/aba_vendas.js) e o tema "Vendas Realizadas" (src/tema_vendas.css)
# nos 4 painéis do Funil de Venda.
# Rodar DEPOIS dos rebuilds: cd src && python inject_aba_vendas.py   (idempotente)
import re, os, datetime, zoneinfo
here = os.path.dirname(os.path.abspath(__file__))
js = open(os.path.join(here, 'aba_vendas.js'), encoding='utf-8').read()
css = open(os.path.join(here, 'tema_vendas.css'), encoding='utf-8').read()
A, B = '<!--ABA_VENDAS-->', '<!--/ABA_VENDAS-->'
TA, TB = '<!--TEMA_VENDAS-->', '<!--/TEMA_VENDAS-->'
# o tema é aplicado já no <head> (antes do primeiro desenho), lendo a mesma chave de tema do funilvendas/_2
HEAD = (TA + '<style>' + css + '</style><script>try{if(localStorage.getItem("nexoVendaTema")==="vendas")'
        'document.documentElement.dataset.theme="vendas";}catch(e){}</script>' + TB)
# data dos dados = última gravação da base corrigida (rows_vendas_2.json), não a hora do build
DT = datetime.datetime.fromtimestamp(os.path.getmtime(os.path.join(here, '..', 'dados', 'rows_vendas_2.json')),
                                     zoneinfo.ZoneInfo('America/Sao_Paulo')).strftime('%d/%m/%Y %H:%M')
for f in ['funilvendas.html', 'funilvendas_2.html', 'funilvendas_3.html', 'funilvendas_4.html']:
    p = os.path.join(here, '..', f)
    h = open(p, encoding='utf-8').read()
    h = re.sub(re.escape(A) + '.*?' + re.escape(B), '', h, flags=re.S)
    h = re.sub(re.escape(TA) + '.*?' + re.escape(TB), '', h, flags=re.S)
    i = h.find('</head>'); assert i > 0, f
    h = h[:i] + HEAD + h[i:]
    blk = A + '<script>' + js.replace('__EXTRACAO__', DT) + '</script>' + B
    i = h.rfind('</body>'); assert i > 0, f
    h = h[:i] + blk + h[i:]
    open(p, 'w', encoding='utf-8').write(h)
    print('ok', f, DT)
