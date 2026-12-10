import json, re, sys, os
from collections import defaultdict
from playwright.sync_api import sync_playwright
H=sys.argv[1]
B=json.load(open(H+'/dados/rows_vendas_2.json',encoding='utf-8'))
CF='Contrato Finalizado'; CONTR={'Elaboração Contrato','Enviado para assinatura','Contrato c/pendência','Devolvido Ass. Cliente'}
V=[r for r in B if r['etapa']==CF]; val=lambda r: float(r.get('valor_negocio') or 0)
ym=lambda s:(lambda m: m and m.group(3)+'-'+m.group(2))(re.search(r'(\d\d)/(\d\d)/(\d{4})',s or ''))
def brl(x): s=f'{x:,.2f}'.replace(',','X').replace('.',',').replace('X','.'); return 'R$\xa0'+s
from decimal import Decimal, ROUND_HALF_UP
# arredonda como o navegador (toFixed/toLocaleString: meio para cima); o format do Python arredonda 1,25 para 1,2
def pc(a,b): return (str(Decimal(100*a/b).quantize(Decimal('0.1'),ROUND_HALF_UP)).replace('.',',')+'%') if b else '0%'
tot=sum(val(r) for r in V)
ref_k=[str(len(V)) if len(V)<1000 else f'{len(V):,}'.replace(',','.'), brl(tot), brl(tot/len(V)),
       str(sum(1 for r in V if ym(r['ultima_atualizacao'])==__import__('datetime').date.today().strftime('%Y-%m'))), str(sum(1 for r in B if r['etapa'] in CONTR)), pc(len(V),len(B))]
def grp(f):
    m=defaultdict(lambda:[0,0.0])
    for r in V: k=f(r) or '(não informado)'; m[k][0]+=1; m[k][1]+=val(r)
    return m
ref_t={'Por mês da venda':grp(lambda r:(lambda k:k[5:]+'/'+k[:4] if k else '')(ym(r['ultima_atualizacao']))),
       'Por equipe / imobiliária':grp(lambda r:r['equipe']),'Por corretor':grp(lambda r:r['responsavel']),'Por origem':grp(lambda r:r['origem'])}
E=defaultdict(lambda:[0,0,0.0,0])
for r in B:
    o=E[r['produto'] or '(não informado)']; o[0]+=1
    if r['etapa']==CF: o[1]+=1; o[2]+=val(r)
    elif r['etapa'] in CONTR: o[3]+=1
print('REFERÊNCIA: vendas',len(V),'valor',brl(tot))
JS='''()=>{const P=document.querySelector('#vrPane');const k=[...P.querySelectorAll('.vr-k b')].map(x=>x.innerText);
const t={};P.querySelectorAll('.vr-g .vr-box').forEach(b=>{t[b.querySelector('h3').firstChild.textContent.trim()]=[...b.querySelectorAll('tbody tr')].map(tr=>[...tr.cells].map(c=>c.innerText))});
const e=[...P.querySelectorAll('.vr-emp tbody tr')].map(tr=>[...tr.cells].map(c=>c.innerText));
const l=[...P.querySelectorAll('.vr-list tbody tr')].map(tr=>[...tr.cells].map(c=>c.innerText));
const h=P.querySelector('h2').innerText;return {k,t,e,l,h}}'''
with sync_playwright() as p:
    b=p.chromium.launch()
    for f in ['funilvendas','funilvendas_2','funilvendas_3','funilvendas_4']:
        pg=b.new_page(); pg.set_default_timeout(120000); pg.goto('file:///'+H+'/'+f+'.html'); pg.wait_for_timeout(2500)
        d=pg.evaluate(JS); err=[]
        if d['k']!=ref_k: err.append(('KPIs',d['k'],ref_k))
        for name,m in ref_t.items():
            rows=d['t'].get(name)
            if rows is None: err.append(('falta tabela',name)); continue
            got={r[0]:r[1:] for r in rows}
            exp={k:[str(n),pc(n,len(V)),brl(v)] for k,(n,v) in m.items()}
            if got!=exp: err.append((name,[(k,got.get(k),exp.get(k)) for k in set(got)|set(exp) if got.get(k)!=exp.get(k)][:5]))
        ev=sum(o[1] for o in E.values())
        gotE={r[0]:r[1:] for r in d['e']}
        expE={k:[f'{c:,}'.replace(',','.'),str(n),pc(n,ev),pc(n,c),str(k2),brl(v),brl(v/n if n else 0)] for k,(c,n,v,k2) in E.items()}
        if gotE!=expE: err.append(('empreendimentos',[(k,gotE.get(k),expE.get(k)) for k in set(gotE)|set(expE) if gotE.get(k)!=expE.get(k)][:5]))
        ls=round(sum(float(x[6].replace('R$\xa0','').replace('.','').replace(',','.')) for x in d['l']),2)
        if len(d['l'])!=len(V) or abs(ls-tot)>0.01: err.append(('lista',len(d['l']),ls))
        ids={x[0] for x in d['l']}; 
        if ids!={r['numero'] for r in V}: err.append(('lista ids difere',))
        print(f, '| título:',d['h'],'| KPIs:',d['k'],'| tabelas ok' if not err else '', '| ERROS:',err if err else 'nenhum')
    b.close()
