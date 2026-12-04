/* ===== dados e constantes ===== */
const DATA = __DATA__;
const CATMAP = __CATMAP__;
const LOGO = "__LOGO__";
const HOJE = "__EXTRACAO__";
const PRODUTOS_LABEL = ["85 VILLAGIO SIENA", "97 VILLAGIO SIENA ( LOTES BRDU )"];
/* produtos de Siena: só eles entram na Previsão x Execução (planilha SIENA) — a base do funilvendas_2
   tem também Veneto, Texas, Reserva do Parque I/II e Verona I/II (01/10/2026) */
const SIENA_PROD = new Set([...PRODUTOS_LABEL, "Pasta de Clientes - SIENA"]); /* 05/10/2026: Pasta de Clientes - SIENA também entra (pedido do usuário) */

/* Ordem canônica dos passos do Funil de Venda, lida diretamente do quadro Kanban
   do Imobmeet (/leads/gestao/126) em 23/09/2026 — cobre TODOS os produtos do funil,
   não só Villagio Siena; por isso a lista é maior do que os passos que de fato têm
   cadastro de Siena hoje (ver ETAPAS abaixo, que filtra pelos presentes). */
const ETAPAS_VENDA_TODAS = ["Visita Espontânea","Lead Recebido","Em atendimento","Lead Quente","Lead Frio",
  "Visita Agendada","Pré Cadastro","Negociação Corretor","Reserva","Proposta","Conferência BrDU","Pendente Nexo",
  "Proposta Enviada para Assinatura","Proposta assinada","Elaboração Contrato","Enviado para assinatura",
  "Contrato c/pendência","Devolvido Ass. Cliente","Contrato Finalizado","Venda Perdida","Descarte"];
const ETAPAS_FINAIS = ["Contrato Finalizado","Venda Perdida","Descarte"];
/* cores dos gráficos: vêm do tema ativo (src/charts_2.css), recarregadas por loadPalette() a cada troca de tema */
let SER=[], CATCOLOR={}, PAL={};
const CAT_ORDEM=["PAGAMENTO","CONTRATO","TEMPERATURA","CANAL/PARCEIRO","CAMPANHA","RELACIONAMENTO","OUTROS"];
const FAIXAS=["0 / não informado","até R$ 3 mil","R$ 3–5 mil","R$ 5–8 mil","R$ 8–12 mil","R$ 12–20 mil","acima de R$ 20 mil"];
const FAIXAS_NEG=["0 / não informado","até R$ 400 mil","R$ 400–500 mil","R$ 500–650 mil","acima de R$ 650 mil"];

/* ===== temas (mesmo mecanismo do Funil de Pasta) ===== */
const THEMES=[
  {id:'nexo',label:'Nexo (padrão)'},
  {id:'nexo-noite',label:'Nexo Noite'},
  {id:'abissal',label:'Abissal'},
  {id:'bordo',label:'Bordô'},
  {id:'terracota',label:'Terracota'}
];
const cssVar=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
(function initTheme(){
  let saved='nexo';
  try{ saved=localStorage.getItem('nexoVendaTema')||'nexo'; }catch(e){}
  if(!THEMES.some(t=>t.id===saved)) saved='nexo';
  if(saved!=='nexo') document.documentElement.dataset.theme=saved;
})();
let INK=cssVar('--ink')||"#141414", INK2=cssVar('--ink-2')||"#4a4a52", LINE=cssVar('--line')||"#e3e5ec", NAVY=cssVar('--navy')||"#1F2A66";
function loadPalette(){
  SER=[1,2,3,4,5,6,7,8,9,10].map(i=>cssVar('--c'+i)).filter(Boolean);
  if(!SER.length) SER=[NAVY];
  CATCOLOR={}; CAT_ORDEM.forEach((c,i)=>{ CATCOLOR[c]=SER[i%SER.length]; });
  PAL={main:SER[0], meta:cssVar('--c-meta')||LINE, ok:cssVar('--c-ok')||SER[0], bad:cssVar('--c-bad')||SER[2%SER.length],
       muted:cssVar('--ink-3')||INK2, Imob:SER[0], Eq:SER[1%SER.length], Ger:SER[2%SER.length], Corr:SER[3%SER.length], Cli:SER[4%SER.length]};
}
loadPalette();
function applyTheme(id){
  if(!THEMES.some(t=>t.id===id)) id='nexo';
  document.documentElement.dataset.theme=id;
  try{ localStorage.setItem('nexoVendaTema',id); }catch(e){}
  INK=cssVar('--ink'); INK2=cssVar('--ink-2'); LINE=cssVar('--line'); NAVY=cssVar('--navy'); loadPalette();
  if(typeof gx!=='undefined') gx.grid.color=LINE;
  if(typeof Chart!=='undefined'){
    Chart.defaults.color=INK2;
    Chart.defaults.plugins.tooltip.backgroundColor=cssVar('--navy-d');
  }
  if(typeof paint==='function') paint();
}

/* ===== agrupamento imobiliária (mesmo critério do Funil de Pasta) ===== */
const GRUPOS_LANCADORA=[
  {label:'HUNA',     re:/^HUNA(\s|$)/},
  {label:'Lopes',    re:/^LOPES(\s|$)/},
  {label:'URBS',     re:/^URBS(\s|$)/},
  {label:'AEVO',     re:/^AEVO(\s|$)/},
  {label:'Adão',     re:/^ADAO(\s|$)/},
  {label:'MyBroker', re:/^MY\s+BROKER(\s|$)/}
];
const normMarca=s=>String(s||'').toUpperCase().normalize('NFD').replace(/[^\x00-\x7F]/g,'');
function grupoLancadora(raw){
  const n=normMarca(raw);
  const g=GRUPOS_LANCADORA.find(g=>g.re.test(n));
  return g? g.label : 'Mercado';
}
DATA.forEach(r=>{
  const raw=(r.equipe||'').split(/\s*-\s*/)[0].trim() || '(sem equipe)';
  r.marca = grupoLancadora(raw);
  r.tipo_imob = r.marca==='Mercado' ? 'Mercado' : 'Lançadora';
});

/* ===== previsão de vendas por imobiliária (aba "Previsão x Execução") — MESMA planilha e MESMA
   lógica de casamento do Painel do Funil de Pasta (`SIENA2` em src/a1.js, "Expectativa de vendas -
   SIENA", fornecida pelo usuário em 11/09/2026): as 6 Lançadoras (`keys:null`, casam direto por
   `marca`) + ~29 imobiliárias do Mercado (`keys` com lista de palavras-chave, casadas contra o
   prefixo bruto de `equipe`, antes do "-"). Portada 1:1 a pedido do usuário (28/09/2026) — só a
   base de execução muda: aqui é TODO cadastro de Villagio Siena no Funil de Venda (85+97+Pasta de Clientes - SIENA juntos,
   nenhuma etapa excluída), em vez dos cadastros do Funil de Pasta sem os Desistentes. */
const SIENA2=[
  {imob:'AEVO',     meta:50, keys:null},
  {imob:'Adão',     meta:60, keys:null},
  {imob:'MyBroker', meta:20, keys:null},
  {imob:'HUNA',     meta:50, keys:null},
  {imob:'URBS',     meta:35, keys:null},
  {imob:'Lopes',    meta:5,  keys:null},
  {imob:'Mikasa',          meta:25, keys:['MIKASA']},
  {imob:'Data Imóveis',    meta:5,  keys:['DATA']},
  {imob:'Hopp',            meta:20, keys:['HOPP']},
  {imob:'Argon',           meta:10, keys:['ARGON']},
  {imob:'Kadosh',          meta:8,  keys:['KADOSH']},
  {imob:'Provenda',        meta:10, keys:['PROVENDA']},
  {imob:'Nex Imóveis',     meta:8,  keys:['NEX ']},
  {imob:'Alitz',           meta:2,  keys:['ALITZ']},
  {imob:'Veld Imobiliária',meta:3,  keys:['VELD']},
  {imob:'RCF',             meta:5,  keys:['RCF']},
  {imob:'41 Business',     meta:5,  keys:['41 BUSINES']},
  {imob:'Inovart',         meta:5,  keys:['INOVART']},
  {imob:'Sharks',          meta:5,  keys:['SHARKS']},
  {imob:'AJ Imóveis',      meta:1,  keys:['AJ IMO']},
  {imob:'Paraíso Imóveis', meta:1,  keys:['PARAISO']},
  {imob:'W',               meta:1,  keys:['W N NEGOCIOS']},
  {imob:'One Percent Prime',meta:1, keys:['ONE PERCENT']},
  {imob:'Villa Bamboo',    meta:25, keys:['VILLA BAMB']},
  {imob:'Neri e Cabral',   meta:5,  keys:['NERI']},
  {imob:'VW Imóveis',      meta:5,  keys:['VW ']},
  {imob:'Alfa Center',     meta:5,  keys:['ALFA']},
  {imob:'Morar Mais',      meta:5,  keys:['MORAR']},
  {imob:'Rosa',            meta:5,  keys:['ROSA']},
  {imob:'Alpha Soluções',  meta:5,  keys:['ALPHA']},
  {imob:'Amiz',            meta:5,  keys:['AMIZ']},
  {imob:'Casa 41',         meta:5,  keys:['CASA 41']},
  {imob:'Lago Premium',    meta:5,  keys:['LAGO']},
  {imob:'Melhor Imóveis',  meta:5,  keys:['MELHOR']},
  {imob:'Portfólio',       meta:5,  keys:['PORTFOLIO']}
];
function siena2MatchMercado(r){
  const raw=normMarca((r.equipe||'').split(/\s*-\s*/)[0]);
  const hit=SIENA2.find(s=>s.keys && s.keys.some(k=>raw.includes(normMarca(k))));
  return hit?hit.imob:null;
}
/* 28/09/2026 — a pedido do usuário, a execução passa a ser recalculada em cima do recorte
   filtrado (rowsFor()), não mais da base DATA inteira: todo filtro do topo (Passo, Produto,
   Mês, Equipe...) agora se reflete nesta aba. `rows` já vem com o filtro Imobiliária/tipo_imob
   aplicado (é uma dimensão normal de ST), então as Lançadoras somem naturalmente quando só
   "Mercado" está selecionado (e vice-versa) — sem precisar de lógica extra aqui. */
function siena2Compute(rows){
  rows=rows.filter(r=>SIENA_PROD.has(r.produto));
  const exec=SIENA2.map(s=>Object.assign({},s,{exec:
    s.keys===null ? rows.filter(r=>r.marca===s.imob).length
                  : rows.filter(r=>r.marca==='Mercado'&&siena2MatchMercado(r)===s.imob).length}));
  const by={};
  rows.filter(r=>r.marca==='Mercado'&&!siena2MatchMercado(r)).forEach(r=>{
    const k=(r.equipe||'').split(/\s*-\s*/)[0].trim()||'(sem equipe)';
    (by[k]=by[k]||[]).push(r);
  });
  const unmapped=Object.keys(by).map(k=>({equipe:k,n:by[k].length})).sort((a,b)=>b.n-a.n);
  return {exec, unmapped, fora: unmapped.reduce((a,u)=>a+u.n,0)};
}

/* campos derivados: alimentam os filtros GLOBAIS por clique (hierarquia, cliente, previsão) */
const PG_BAT='Imobiliárias na meta ou acima', PG_ABX='Imobiliárias abaixo da meta', PG_FORA='Cadastros fora da previsão';
const PREV_META={}; SIENA2.forEach(x=>{ PREV_META[x.imob]=x.meta; });
DATA.forEach(r=>{
  const p=t3Parts(r.equipe);
  r.h_imob=p.imob; r.h_eq=p.eq; r.h_ger=p.gerente;
  r.cliente=(r.nome||'(sem nome)')+' · Nº '+r.numero;
  r.imob_prev=!SIENA_PROD.has(r.produto)?'(outro produto)':r.marca==='Mercado'?(siena2MatchMercado(r)||'(fora da previsão)'):r.marca;
});
function prevGrupoTest(g,r,exec){
  const m=PREV_META[r.imob_prev], e=exec[r.imob_prev]||0;
  if(g===PG_BAT) return m>0&&e>=m;
  if(g===PG_ABX) return m>0&&e<m;
  if(g===PG_FORA) return r.imob_prev==='(fora da previsão)';
  return true;
}
function orderedEtapas(){
  const seen=new Set(DATA.map(r=>r.etapa).filter(Boolean));
  return ETAPAS_VENDA_TODAS.filter(e=>seen.has(e)).concat([...seen].filter(e=>!ETAPAS_VENDA_TODAS.includes(e)).sort((a,b)=>String(a).localeCompare(String(b),'pt-BR')));
}
const ETAPAS=orderedEtapas();
const corEtapa=i=>SER[i%SER.length];
const nf=n=>Number(n).toLocaleString('pt-BR');
const money=n=>n==null?'—':'R$ '+Number(n).toLocaleString('pt-BR',{maximumFractionDigits:0});
const pct=(a,b)=>b?(100*a/b).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'%':'—';
const cat=t=>CATMAP[t]||'OUTROS';
const faixa=v=>(v==null||v===0)?FAIXAS[0]:v<=3000?FAIXAS[1]:v<=5000?FAIXAS[2]:v<=8000?FAIXAS[3]:v<=12000?FAIXAS[4]:v<=20000?FAIXAS[5]:FAIXAS[6];
const faixaNeg=v=>(v==null||v===0)?FAIXAS_NEG[0]:v<=400000?FAIXAS_NEG[1]:v<=500000?FAIXAS_NEG[2]:v<=650000?FAIXAS_NEG[3]:FAIXAS_NEG[4];
const has=(r,t)=>r.tags_list.includes(t);
const median=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const uniq=k=>[...new Set(DATA.map(r=>r[k]).filter(v=>v!==''&&v!=null))].sort((a,b)=>String(a).localeCompare(String(b),'pt-BR'));
const ALLTAGS=(()=>{const c={};DATA.forEach(r=>r.tags_list.forEach(t=>c[t]=(c[t]||0)+1));
  return Object.keys(c).sort((a,b)=>c[b]-c[a]||a.localeCompare(b,'pt-BR'));})();
const ALLCATS=[...new Set(ALLTAGS.map(cat))];
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const estagnado=r=>(r.dias_sem_movimento||0)>=14 && !ETAPAS_FINAIS.includes(r.etapa);
const LEADS_TOTAL=DATA.length;
let FS=1, FS_IDX=2;                      // escala de fonte (ver applyFontScale)

/* ===== estado / filtros ===== */
const DIMS=['etapa','produto','tipo_imob','equipe','responsavel','origem','finalidade','mes','tag','categoria','faixa','faixa_neg','data',
  'h_imob','h_eq','h_ger','cliente','imob_prev','alerta','prev_grupo'];
const DIMLABEL={etapa:'Passo',produto:'Produto',tipo_imob:'Imobiliária',equipe:'Equipe',responsavel:'Responsável',origem:'Origem',
  finalidade:'Finalidade',mes:'Mês',tag:'Tag',categoria:'Categoria',faixa:'Faixa de renda',faixa_neg:'Faixa de valor de negócio',data:'Dia de entrada',
  h_imob:'Imobiliária (time)',h_eq:'Equipe (time)',h_ger:'Gerente',cliente:'Cliente',imob_prev:'Imobiliária (previsão)',
  alerta:'Ponto de atenção',prev_grupo:'Previsão'};
let ST={}; DIMS.forEach(d=>ST[d]=[]); ST.tagMode='or';
const HIST=[];
const snap=()=>JSON.parse(JSON.stringify(ST));
const pushHist=()=>{HIST.push(snap()); if(HIST.length>60)HIST.shift();};

function matchDim(r,d,v){
  if(!v.length) return true;
  if(d==='prev_grupo') return true;                 // depende do conjunto filtrado: tratado em rowsFor()
  if(d==='alerta') return v.some(l=>{ const a=alertByLabel()[l]; return !!(a&&a.test(r)); });
  if(d==='tag') return ST.tagMode==='and'? v.every(t=>has(r,t)) : v.some(t=>has(r,t));
  if(d==='categoria') return v.some(c=>r.tags_list.some(t=>cat(t)===c));
  if(d==='faixa') return v.includes(faixa(r.valor_renda));
  if(d==='faixa_neg') return v.includes(faixaNeg(r.valor_negocio));
  return v.includes(r[d]||'');
}
function rowsFor(except){
  const ex = except? (Array.isArray(except)?except:[except]) : [];
  let out=DATA.filter(r=>{
    if(ST.tagMode==='none' && !ex.includes('tag') && r.tags_list.length) return false;
    return DIMS.every(d=> ex.includes(d) || matchDim(r,d,ST[d]));
  });
  if(ST.prev_grupo.length && !ex.includes('prev_grupo')){          // grupo de previsão: status de cada imobiliária no recorte
    const exec={}; out.forEach(r=>{ exec[r.imob_prev]=(exec[r.imob_prev]||0)+1; });
    out=out.filter(r=>ST.prev_grupo.some(g=>prevGrupoTest(g,r,exec)));
  }
  return out;
}
const activeCount=()=>DIMS.reduce((a,d)=>a+ST[d].length,0)+(ST.tagMode==='none'?1:0);

function setDim(d,vals){ pushHist(); ST[d]=vals; apply(); }
/* Clique num item (barra/fatia de gráfico, card, linha de tabela) = filtro GLOBAL, válido em todas as abas.
   - clicar de novo no mesmo item -> limpa TODOS os filtros;
   - clicar em outro item        -> limpa os filtros anteriores e aplica só o novo;
   - "Limpar tudo"                -> limpa todos os filtros (clearAll);
   - Ctrl/Cmd+clique              -> acumula (e é como o "x" dos chips remove um valor).
   `pairs` = [[dimensão, valor], ...] (um item pode filtrar mais de uma dimensão, ex.: mês + passo). */
function pick(pairs,additive){
  pushHist();
  if(additive){ pairs.forEach(([d,v])=>{ const cur=ST[d], i=cur.indexOf(v); i>=0?cur.splice(i,1):cur.push(v); }); }
  else {
    const same=pairs.every(([d,v])=>ST[d].length===1&&ST[d][0]===v);
    DIMS.forEach(d=>{ ST[d]=[]; }); ST.tagMode='or';
    if(!same) pairs.forEach(([d,v])=>{ ST[d]=[v]; });
  }
  apply();
}
function toggle(d,val,additive){ pick([[d,val]],additive); }
function clearAll(){ pushHist(); DIMS.forEach(d=>ST[d]=[]); ST.tagMode='or';
  const q=document.getElementById('q'); if(q)q.value=''; apply(); }
function undo(){ if(HIST.length){ ST=HIST.pop(); apply(true); } }

/* ===== url hash ===== */
let TAB='visao';
function writeHash(){
  const p=new URLSearchParams(); p.set('t',TAB);
  DIMS.forEach(d=>{ if(ST[d].length) p.set(d, ST[d].join('~')); });
  if(ST.tagMode!=='or') p.set('m',ST.tagMode);
  history.replaceState(null,'','#'+p.toString());
  saveFiltersLS();
}
function readHash(){
  const p=new URLSearchParams(location.hash.slice(1));
  if(p.get('t')) TAB=p.get('t');
  if(!TABS.some(([k])=>k===TAB)) TAB='visao';
  DIMS.forEach(d=>{ if(p.get(d)) ST[d]=p.get(d).split('~'); });
  if(p.get('m')) ST.tagMode=p.get('m');
}
const LS_KEY='nexoFiltros_venda';
function saveFiltersLS(){ try{ localStorage.setItem(LS_KEY, JSON.stringify({TAB,ST})); }catch(e){} }
function loadFiltersLS(){
  try{
    const o=JSON.parse(localStorage.getItem(LS_KEY)||'null'); if(!o) return;
    if(o.TAB && TABS.some(([k])=>k===o.TAB)) TAB=o.TAB;
    if(o.ST){ DIMS.forEach(d=>{ if(Array.isArray(o.ST[d])) ST[d]=o.ST[d]; }); if(o.ST.tagMode) ST.tagMode=o.ST.tagMode; }
  }catch(e){}
}

/* ===== plugin de rótulos + helpers de gráfico (Chart.js) ===== */
function lum(hex){const c=hex.replace('#','');const r=parseInt(c.substr(0,2),16),g=parseInt(c.substr(2,2),16),b=parseInt(c.substr(4,2),16);
  return (0.2126*r+0.7152*g+0.0722*b)/255;}
function fade(hex,on){ if(on) return hex;
  const c=hex.replace('#','');return 'rgba('+parseInt(c.substr(0,2),16)+','+parseInt(c.substr(2,2),16)+','+parseInt(c.substr(4,2),16)+',0.22)'; }
const DL={
  id:'dl',
  afterDatasetsDraw(ch){
    const o=ch.options.plugins&&ch.options.plugins.dl; if(o&&o.off) return;
    const cx=ch.ctx, horiz=ch.options.indexAxis==='y';
    const stacked=!!(ch.options.scales&&((ch.options.scales.x&&ch.options.scales.x.stacked)||(ch.options.scales.y&&ch.options.scales.y.stacked)));
    const tot=(o&&o.total)||0;
    cx.save(); cx.font='600 '+Math.round(11*FS)+'px Inter, Segoe UI, Arial, sans-serif';
    ch.data.datasets.forEach((ds,di)=>{
      if(!ch.isDatasetVisible(di)) return;
      const meta=ch.getDatasetMeta(di);
      meta.data.forEach((el,i)=>{
        const v=ds.data[i]; if(v==null||v===0) return;
        let txt=nf(v); if(tot&&!stacked) txt=nf(v)+' ('+pct(v,tot).replace(',0%','%')+')';
        const bg=Array.isArray(ds.backgroundColor)?ds.backgroundColor[i]:ds.backgroundColor;
        const solid=typeof bg==='string'&&bg.charAt(0)==='#';
        if(meta.type==='line'||ch.config.type==='line'){
          cx.fillStyle=INK2; cx.textAlign='center'; cx.textBaseline='bottom'; cx.fillText(txt,el.x,el.y-7); return;
        }
        const p=el.getProps(['x','y','base','width','height'],true);
        if(horiz){
          const w=Math.abs(p.x-p.base);
          if(stacked){
            if(w<30) return;
            cx.fillStyle = solid&&lum(bg)<0.62 ? '#fff' : INK;
            cx.textAlign='center'; cx.textBaseline='middle'; cx.fillText(txt,(p.x+p.base)/2,p.y);
          } else {
            cx.fillStyle=INK2; cx.textAlign='left'; cx.textBaseline='middle'; cx.fillText(txt,p.x+6,p.y);
          }
        } else {
          const h=Math.abs(p.base-p.y);
          if(stacked){
            if(h<17) return;
            cx.fillStyle = solid&&lum(bg)<0.62 ? '#fff' : INK;
            cx.textAlign='center'; cx.textBaseline='middle'; cx.fillText(txt,p.x,(p.y+p.base)/2);
          } else {
            cx.fillStyle=INK2; cx.textAlign='center'; cx.textBaseline='bottom'; cx.fillText(txt,p.x,p.y-6);
          }
        }
      });
    });
    cx.restore();
  }
};
Chart.register(DL);
Chart.defaults.font.family="Inter, Segoe UI, Roboto, Helvetica, Arial, sans-serif";
Chart.defaults.font.size=12; Chart.defaults.color=INK2; Chart.defaults.maintainAspectRatio=false;
Chart.defaults.plugins.legend.labels.boxWidth=11; Chart.defaults.plugins.legend.labels.boxHeight=11;
Chart.defaults.plugins.tooltip.backgroundColor=cssVar('--navy-d'); Chart.defaults.plugins.tooltip.padding=10;
Chart.defaults.plugins.tooltip.cornerRadius=8;
Chart.defaults.layout = {padding:{right:74,top:18,left:2}};
/* ===== tamanho da fonte (botões A− / A+ no cabeçalho): vale para todas as abas, inclusive textos dos gráficos ===== */
const FS_STEPS=[.85,.92,1,1.1,1.2,1.35,1.5];
function applyFontScale(i,noPaint){
  FS_IDX=Math.max(0,Math.min(FS_STEPS.length-1,i)); FS=FS_STEPS[FS_IDX];
  document.documentElement.style.setProperty('--fsUser',String(FS));
  Chart.defaults.font.size=Math.round(12*FS*10)/10;
  Chart.defaults.layout={padding:{right:Math.round(74*FS),top:Math.round(18*FS),left:2}};
  try{ localStorage.setItem('nexoVendaFs',String(FS_IDX)); }catch(e){}
  const v=document.getElementById('fsVal'); if(v) v.textContent=Math.round(FS*100)+'%';
  const dn=document.getElementById('fsDown'), up=document.getElementById('fsUp');
  if(dn) dn.disabled=FS_IDX===0; if(up) up.disabled=FS_IDX===FS_STEPS.length-1;
  if(!noPaint){ paint(); sizeHeader(); }
}
function initFontScale(){
  let i=2; try{ const v=parseInt(localStorage.getItem('nexoVendaFs'),10); if(v>=0&&v<FS_STEPS.length) i=v; }catch(e){}
  applyFontScale(i,true);
  const dn=document.getElementById('fsDown'), up=document.getElementById('fsUp'), rs=document.getElementById('fsVal');
  if(dn) dn.onclick=()=>applyFontScale(FS_IDX-1);
  if(up) up.onclick=()=>applyFontScale(FS_IDX+1);
  if(rs) rs.onclick=()=>applyFontScale(2);
}

const CH={};
const gx={grid:{color:LINE,drawTicks:false},border:{display:false},ticks:{precision:0}};
const gn={grid:{display:false},border:{display:false}};
/* ===== legendas dos gráficos =====
   Legenda HTML padronizada acima de cada gráfico: o que a barra mede (e a cor, quando é única). Gráficos com
   várias séries já têm legenda do Chart.js (Mês × passo) ou legenda própria (Tags por categoria, Entradas por dia). */
const LEG_CNT='Nº de cadastros (e % do recorte)';
const CHART_LEGEND={
  cProduto:[{t:LEG_CNT+' — uma cor por produto'}],
  cTempo:[{k:'main',t:'Cadastros que entraram no funil (nº por dia)'}],
  cEtapa:[{t:LEG_CNT+' — uma cor por passo do funil'}],
  cTempoEtapa:[{t:'Mediana de dias parado no passo atual'}],
  cCat:[{t:'Nº de cadastros com pelo menos uma tag da categoria'}],
  cFin:[{t:LEG_CNT}], cRenda:[{t:LEG_CNT}],
  cValorNeg:[{t:'Nº de cadastros com valor de negócio informado (e %)'}],
  cOrigem:[{k:'main',t:LEG_CNT}], cImob:[{t:LEG_CNT}], cEquipe:[{k:'main',t:LEG_CNT}],
  cPrev2Imob:[{k:'meta',t:'Meta de cadastros'},{k:'ok',t:'Execução na meta ou acima'},{k:'bad',t:'Execução abaixo da meta'}]
};
['Imob','Eq','Ger','Corr'].forEach(k=>{
  CHART_LEGEND['t3'+k]=[{k,t:LEG_CNT}]; CHART_LEGEND['p2'+k]=[{k,t:LEG_CNT}];
});
CHART_LEGEND.t3Cli=CHART_LEGEND.p2Cli=[{k:'Cli',t:'Dias desde o cadastro (barra maior = cadastro mais antigo)'}];
function mountLegend(id,T){
  const L=CHART_LEGEND[id], cv=document.getElementById(id); if(!L||!cv) return;
  const anchor=cv.closest('.cbox')||cv; let el=anchor.previousElementSibling;
  if(!el||!el.classList.contains('cl')){ el=document.createElement('div'); el.className='legend cl'; anchor.parentNode.insertBefore(el,anchor); }
  el.innerHTML=L.map(x=>{ const c=x.k?PAL[x.k]:x.c; return `<span>${c?`<i style="background:${c}"></i>`:'<i class="bars"></i>'}${esc(x.t)}</span>`; }).join('');
  el.style.display=(T&&['pie','doughnut','polar'].includes(T.cur))?'none':'';     // pizza/rosca/polar têm legenda própria com valores
}

/* ===== vidro (glassmorphism) + troca de tipo de gráfico =====
   - GLASS: plugin que dá brilho de vidro às barras/fatias (reflexo diagonal + borda de luz) e um brilho suave às linhas;
     o cartão do gráfico ganha o visual de vidro fosco (ver src/glass_2.css).
   - Cada gráfico tem um seletor "Visualizar como": barras horizontais, colunas, linha, área, pizza, rosca, área polar
     e radar — os mesmos dados, só muda a forma. A escolha fica salva (localStorage `nexoVendaViews`).
   - build() é o ponto único por onde todos os gráficos passam: guarda a configuração original (CHSRC, usada nas
     exportações para Excel) e a converte para o tipo escolhido (viewCfg). Cliques em pizza/rosca com "Outros"
     agrupado são ignorados (T.map). */
const VIEWS=(()=>{ try{ return JSON.parse(localStorage.getItem('nexoVendaViews')||'{}'); }catch(e){ return {}; } })();
const saveViews=()=>{ try{ localStorage.setItem('nexoVendaViews',JSON.stringify(VIEWS)); }catch(e){} };
const CHSRC={};
const MODE_LABEL={'bar-h':'Barras horizontais','bar-v':'Colunas','line':'Linha','area':'Área','pie':'Pizza','doughnut':'Rosca','polar':'Área polar','radar':'Radar'};
const ARC_MODES=['pie','doughnut','polar'];
const TIME_CHARTS=['cTempo'];

function rrPath(c,x,y,w,h,r){
  c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath();
}
const alphaOf=c=>{ const m=typeof c==='string'&&c.match(/rgba\([^)]*,\s*([\d.]+)\s*\)/); return m?parseFloat(m[1]):1; };
const GLASS={
  id:'glass',
  beforeDatasetDraw(ch,args){
    const t=args.meta.type; if(t!=='line'&&t!=='radar') return;
    const c=ch.ctx, col=ch.data.datasets[args.index].borderColor;
    c.save(); c.shadowColor=typeof col==='string'?col:PAL.main; c.shadowBlur=9; c.shadowOffsetY=3;
  },
  afterDatasetDraw(ch,args){
    const m=args.meta, t=m.type, c=ch.ctx, ds=ch.data.datasets[args.index];
    if(t==='line'||t==='radar'){ c.restore(); return; }
    if(t==='bar'){
      const horiz=ch.options.indexAxis==='y';
      m.data.forEach((el,i)=>{
        const v=ds.data[i]; if(!v) return;
        const p=el.getProps(['x','y','base','width','height'],true);
        let x,y,w,h;
        if(horiz){ x=Math.min(p.x,p.base); w=Math.abs(p.x-p.base); y=p.y-p.height/2; h=p.height; }
        else { x=p.x-p.width/2; w=p.width; y=Math.min(p.y,p.base); h=Math.abs(p.base-p.y); }
        if(!(w>2&&h>2)) return;
        const bg=Array.isArray(ds.backgroundColor)?ds.backgroundColor[i]:ds.backgroundColor, faded=alphaOf(bg)<.5;
        const r=Math.min(4,w/2,h/2);
        c.save(); c.globalAlpha=faded?.3:1; rrPath(c,x,y,w,h,r); c.clip();
        const g=horiz?c.createLinearGradient(0,y,0,y+h):c.createLinearGradient(x,0,x+w,0);
        g.addColorStop(0,'rgba(255,255,255,.55)'); g.addColorStop(.38,'rgba(255,255,255,.14)'); g.addColorStop(.62,'rgba(255,255,255,0)'); g.addColorStop(1,'rgba(0,0,0,.12)');
        c.fillStyle=g; c.fillRect(x,y,w,h);
        c.strokeStyle='rgba(255,255,255,.45)'; c.lineWidth=1; rrPath(c,x+.5,y+.5,w-1,h-1,r); c.stroke();
        c.restore();
      });
    } else if(t==='doughnut'||t==='pie'||t==='polarArea'){
      m.data.forEach(el=>{
        const p=el.getProps(['x','y','startAngle','endAngle','innerRadius','outerRadius'],true);
        if(!(p.outerRadius>2)) return;
        c.save(); c.beginPath(); c.arc(p.x,p.y,p.outerRadius,p.startAngle,p.endAngle); c.arc(p.x,p.y,p.innerRadius,p.endAngle,p.startAngle,true); c.closePath(); c.clip();
        const g=c.createRadialGradient(p.x-p.outerRadius*.35,p.y-p.outerRadius*.45,0,p.x,p.y,p.outerRadius);
        g.addColorStop(0,'rgba(255,255,255,.5)'); g.addColorStop(.55,'rgba(255,255,255,.06)'); g.addColorStop(1,'rgba(0,0,0,.14)');
        c.fillStyle=g; c.fillRect(p.x-p.outerRadius,p.y-p.outerRadius,p.outerRadius*2,p.outerRadius*2);
        c.restore();
      });
    }
  }
};
Chart.register(GLASS);

function baseRGB(c){
  if(typeof c!=='string') return [42,120,214];
  if(c[0]==='#'){ const h=c.length===4?c.slice(1).split('').map(x=>x+x).join(''):c.slice(1); return [parseInt(h.substr(0,2),16),parseInt(h.substr(2,2),16),parseInt(h.substr(4,2),16)]; }
  const m=c.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/); return m?[Math.round(+m[1]),Math.round(+m[2]),Math.round(+m[3])]:[42,120,214];
}
function dsRGB(d,multi){
  const bg=d.backgroundColor;
  if(!Array.isArray(bg)) return baseRGB(bg);
  const bright=bg.filter(x=>alphaOf(x)>=.5), pool=bright.length?bright:bg, cnt={};
  pool.forEach(x=>{ const k=baseRGB(x).join(','); cnt[k]=(cnt[k]||0)+1; });
  const keys=Object.keys(cnt);
  if(!multi&&keys.length>1) return baseRGB(SER[0]);            // uma cor por categoria: linha/radar em cor única
  return keys.sort((a,b)=>cnt[b]-cnt[a])[0].split(',').map(Number);
}
function origMode(cfg){ return cfg.type==='line'?'line':(cfg.options&&cfg.options.indexAxis==='y'?'bar-h':'bar-v'); }
function viewModes(id,cfg){
  const n=cfg.data.labels.length, multi=cfg.data.datasets.length>1;
  if(TIME_CHARTS.includes(id)) return ['line','area','bar-v'];
  const m=['bar-h','bar-v','line','area'];
  if(!multi&&n>=2) m.push('pie','doughnut','polar');
  if(n>=3&&n<=24) m.push('radar');
  return m;
}
function viewCfg(id,cfg){
  const modes=viewModes(id,cfg), orig=origMode(cfg);
  let cur=VIEWS[id]; if(!modes.includes(cur)) cur=orig;
  const T={cfg,map:null,modes,cur,orig};
  if(cur===orig) return T;
  const labels=cfg.data.labels, ds=cfg.data.datasets, n=labels.length, multi=ds.length>1;
  const o0=cfg.options||{}, sc=o0.scales||{}, P0=o0.plugins||{};
  const stacked=!!((sc.x&&sc.x.stacked)||(sc.y&&sc.y.stacked));
  const out={type:'bar',data:{labels:labels.slice(),datasets:[]},options:{}}, opt=out.options;
  if(o0.animation!==undefined) opt.animation=o0.animation;
  if(o0.layout) opt.layout=o0.layout;

  if(ARC_MODES.includes(cur)){
    const d=ds[0], bg=d.backgroundColor, vals=d.data;
    /* gráfico de cor única (ex.: todas as barras azuis): a pizza precisa de uma cor por fatia, mantendo o esmaecido da seleção */
    const uniform=!Array.isArray(bg)||new Set(bg.map(x=>baseRGB(x).join(','))).size<2;
    const arcColor=i=>{ if(!uniform) return bg[i]; const [r,g,b]=baseRGB(SER[i%SER.length]); const a=Array.isArray(bg)?alphaOf(bg[i]):1; return `rgba(${r},${g},${b},${a})`; };
    let it=labels.map((l,i)=>({i,l:String(l),v:+vals[i]||0,c:arcColor(i)})).filter(x=>x.v>0);
    if(it.length>15){ const s=[...it].sort((a,b)=>b.v-a.v), top=s.slice(0,14), rest=s.slice(14);
      it=top.concat([{i:null,l:`Outros (${rest.length})`,v:rest.reduce((a,x)=>a+x.v,0),c:PAL.muted}]); }
    const total=it.reduce((a,x)=>a+x.v,0);
    out.type=cur==='polar'?'polarArea':cur;
    out.data={labels:it.map(x=>x.l),datasets:[{data:it.map(x=>x.v),backgroundColor:it.map(x=>x.c),borderWidth:0,hoverOffset:cur==='polar'?0:8}]};
    opt.layout={padding:8}; if(cur==='doughnut') opt.cutout='58%';
    const ov=Chart.overrides[out.type], base=(ov&&ov.plugins&&ov.plugins.legend&&ov.plugins.legend.labels&&ov.plugins.legend.labels.generateLabels)||Chart.overrides.doughnut.plugins.legend.labels.generateLabels;
    opt.plugins={dl:{off:true},
      legend:{display:true,position:innerWidth<700?'bottom':'right',labels:{boxWidth:11,boxHeight:11,padding:9,font:{size:Math.round(11*FS)},color:INK2,
        generateLabels(ch){ const g=base(ch); g.forEach(l=>{ l.text=shortT(String(ch.data.labels[l.index]),28)+' · '+nf(ch.data.datasets[0].data[l.index]); l.fontColor=INK2; }); return g; }}},
      tooltip:{callbacks:{title:c=>c[0].label,label:c=>` ${nf(c.raw)} (${pct(c.raw,total)})`}}};
    if(out.type==='polarArea') opt.scales={r:{grid:{color:LINE},ticks:{display:false},border:{display:false}}};
    T.map=it.map(x=>x.i); T.cfg=out; return T;
  }
  if(cur==='radar'){
    out.type='radar';
    out.data.datasets=ds.map(d=>{ const [r,g,b]=dsRGB(d,multi), col=`rgb(${r},${g},${b})`;
      return {label:d.label,data:d.data,borderColor:col,backgroundColor:`rgba(${r},${g},${b},.18)`,borderWidth:2,pointRadius:3,pointBackgroundColor:col,pointBorderWidth:0,pointHitRadius:10}; });
    opt.layout={padding:10};
    opt.scales={r:{beginAtZero:true,grid:{color:LINE},angleLines:{color:LINE},pointLabels:{color:INK2,font:{size:Math.round(10.5*FS)},callback:l=>shortT(String(l),18)},
      ticks:{precision:0,backdropColor:'transparent',color:INK2}}};
    opt.plugins={dl:{off:true},legend:{display:multi,position:'bottom'}};
    T.cfg=out; return T;
  }
  if(cur==='bar-h'||cur==='bar-v'){
    const horiz=cur==='bar-h';
    out.data.datasets=ds.map(d=>({...d,borderRadius:4,borderSkipped:false,borderWidth:0,fill:undefined,tension:undefined}));
    const val={...gx,grace:'14%',stacked}, catAx={...gn,stacked};
    opt.indexAxis=horiz?'y':'x';
    opt.scales=horiz?{x:val,y:catAx}:{y:val,x:{...catAx,ticks:{maxRotation:38,minRotation:0,autoSkip:true,maxTicksLimit:n>40?16:undefined}}};
    opt.plugins={...P0,dl:{...(P0.dl||{}),off:(P0.dl&&P0.dl.off)||n>40||undefined}};
    if(cfg.plugins) out.plugins=cfg.plugins;
    T.cfg=out; return T;
  }
  /* linha / área */
  out.type='line';
  out.data.datasets=ds.map((d,k)=>{ const [r,g,b]=dsRGB(d,multi), col=`rgb(${r},${g},${b})`;
    return {label:d.label,data:d.data,borderColor:col,backgroundColor:cur==='area'?`rgba(${r},${g},${b},.22)`:col,borderWidth:2.5,
      fill:cur==='area'?(stacked&&k>0?'-1':'origin'):false,tension:.3,pointRadius:n>60?0:3,pointHoverRadius:5,pointHitRadius:12,pointBackgroundColor:col,pointBorderWidth:0}; });
  opt.interaction={mode:'index',intersect:false};
  opt.scales={y:{...gx,beginAtZero:true,grace:'12%',stacked},x:{...gn,ticks:{maxRotation:38,minRotation:0,autoSkip:true,maxTicksLimit:n>40?14:24}}};
  opt.plugins={...P0,dl:{...(P0.dl||{}),total:0,off:(P0.dl&&P0.dl.off)||multi||n>18||undefined}};
  if(cfg.plugins) out.plugins=cfg.plugins;
  T.cfg=out; return T;
}
/* caixas com rolagem (hierarquia): só barras horizontais crescem com o nº de itens; os demais tipos usam a altura da caixa */
function fitInner(cv,T){
  const inner=cv.parentElement&&cv.parentElement.classList.contains('cbox-inner')?cv.parentElement:null; if(!inner) return;
  const box=inner.parentElement, n=T.cfg.data.labels.length;
  if(T.cur==='bar-h'){ inner.style.width=''; box.style.overflowX=''; return; }
  inner.style.height=Math.max(300,box.clientHeight)+'px';
  const wide=(T.cur==='bar-v'||T.cur==='line'||T.cur==='area')&&n>25;
  inner.style.width=wide?Math.max(box.clientWidth,n*22)+'px':''; box.style.overflowX=wide?'auto':'';
}
/* botão do cabeçalho: devolve TODOS os gráficos ao tipo original (só aparece se algum foi alterado) */
function syncResetBtn(){
  const b=document.getElementById('btnResetViews'); if(!b) return;
  const n=Object.keys(VIEWS).length; b.style.display=n?'':'none';
  b.title='Voltar todos os gráficos ao tipo original ('+n+' alterado'+(n>1?'s':'')+')';
}
function initResetViews(){
  const b=document.getElementById('btnResetViews'); if(!b) return;
  b.onclick=()=>{ Object.keys(VIEWS).forEach(k=>{ delete VIEWS[k]; }); saveViews(); syncResetBtn(); paint(); };
  syncResetBtn();
}
function typeUI(id,T){
  const cv=document.getElementById(id), card=cv&&cv.closest('.card'); if(!card) return;
  let bar=card.querySelector('.ctype');
  if(!bar){
    bar=document.createElement('div'); bar.className='ctype';
    bar.innerHTML='<label>Visualizar como</label><select aria-label="Tipo de gráfico"></select>';
    const cb=cv.closest('.cbox')||cv, prev=cb.previousElementSibling, anchor=(prev&&prev.classList.contains('cl'))?prev:cb;
    anchor.parentNode.insertBefore(bar,anchor); card.classList.add('glass');
    bar.querySelector('select').onchange=e=>{ if(e.target.value===T.orig) delete VIEWS[id]; else VIEWS[id]=e.target.value; saveViews(); syncResetBtn(); paint(); };
  }
  const sel=bar.querySelector('select');
  sel.innerHTML=T.modes.map(m=>`<option value="${m}">${MODE_LABEL[m]}${m===T.orig?' (padrão)':''}</option>`).join('');
  sel.value=T.cur;
}
function build(id,cfg,click){
  if(CH[id]) CH[id].destroy();
  const el=document.getElementById(id); if(!el) return;
  CHSRC[id]={labels:cfg.data.labels.slice(),datasets:cfg.data.datasets};
  const T=viewCfg(id,cfg); cfg=T.cfg;
  if(click){
    cfg.options=cfg.options||{};
    cfg.options.onClick=(e,els,ch)=>{ if(!els.length) return;
      const i=T.map?T.map[els[0].index]:els[0].index; if(i==null) return;
      const d=els[0].datasetIndex, add=!!(e.native&&(e.native.ctrlKey||e.native.metaKey));
      setTimeout(()=>click(i,d,add),0); };
    cfg.options.onHover=(e,els)=>{ e.native.target.style.cursor=els.length?'pointer':'default'; };
  }
  fitInner(el,T);
  CH[id]=new Chart(el,cfg);
  mountLegend(id,T);
  typeUI(id,T);
}
function bar(id,dim,labels,values,colors,opts){
  opts=opts||{};
  const sel=ST[dim]||[];
  const bgs=labels.map((l,i)=>fade(typeof colors==='string'?colors:colors[i], !sel.length||sel.includes(opts.key?opts.key(l,i):l)));
  const horiz=opts.vertical!==true;
  build(id,{type:'bar',data:{labels:labels.map(l=>opts.short?opts.short(l):l),
      datasets:[{data:values,backgroundColor:bgs,borderRadius:4,borderSkipped:false,borderWidth:0}]},
    options:{indexAxis:horiz?'y':'x',
      plugins:{legend:{display:false},dl:{total:opts.total||0},
        tooltip:{callbacks:{title:c=>labels[c[0].dataIndex],
          label:c=>opts.suffix? nf(c.raw)+' '+opts.suffix : nf(c.raw)+(opts.total?' cadastros ('+pct(c.raw,opts.total)+')':'')}}},
      scales: horiz?{x:{...gx,grace:'16%'},y:gn}:{y:{...gx,grace:'14%'},x:{...gn,ticks:{maxRotation:38,minRotation:0}}}}},
    dim? ((i,d,add)=>toggle(dim, opts.key?opts.key(labels[i],i):labels[i], add)) : null);
}

/* ===== exportação (CSV + Excel, sem PDF nesta versão) ===== */
function dl(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);}
let DLNS=null;
(async()=>{ try{ if(window.claude&&typeof claude.use==='function') DLNS=await claude.use('downloads'); }catch(e){}
  if(DLNS) document.querySelectorAll('.xlsBtn,.chart-export').forEach(b=>b.remove()); })();
async function saveFile(name,data,mime){
  if(DLNS){
    try{ await DLNS.save({filename:name,data}); }
    catch(e){ const c=e&&e.code;
      if(c==='declined'||c==='rate_limited') return;
      alert('Não foi possível salvar o arquivo neste ambiente'+(e&&e.message?': '+e.message:'.')); }
    return;
  }
  dl(new Blob([data],{type:mime||'application/octet-stream'}),name);
}
function stamp(){const d=new Date();return d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');}
function grab(id){
  const t=document.getElementById(id); if(!t) return {head:[],rows:[]};
  const head=[...t.querySelectorAll('thead th')].map(th=>th.textContent.replace(/[↕↑↓]/g,'').trim());
  const rows=[...t.querySelectorAll('tbody tr')].map(tr=>[...tr.children].map(td=>
    (td.innerText||td.textContent||'').trim().replace(/\s*\n+\s*/g,' · ').replace(/[ \t]+/g,' ')));
  return {head,rows};
}
function filtersText(){
  const out=[];
  DIMS.forEach(d=>{ if(ST[d].length) out.push(DIMLABEL[d]+': '+ST[d].join(', ')); });
  if(ST.tagMode==='none') out.push('Somente cadastros sem tag');
  else if(ST.tag.length&&ST.tagMode==='and') out.push('Tags combinadas com E');
  const q=document.getElementById('q'); if(q&&q.value.trim()) out.push('Busca: "'+q.value.trim()+'"');
  return out.length?out.join('  |  '):'Sem filtros — base completa';
}
function expCSV(id,name){
  const {head,rows}=grab(id);
  const q=v=>'"'+String(v).replace(/"/g,'""')+'"';
  const csv=[head.map(q).join(';')].concat(rows.map(r=>r.map(q).join(';'))).join('\r\n');
  saveFile('nexo_funil_venda_'+name+'_'+stamp()+'.csv','﻿'+csv,'text/csv;charset=utf-8');
}
/* --- xlsx mínimo (zip store + OOXML), idêntico ao usado no Funil de Pasta --- */
const CRCT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRCT[(c^b[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function zipStore(files){
  const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  files.forEach(f=>{
    const nm=enc.encode(f.name),d=f.data,crc=crc32(d);
    const lh=new DataView(new ArrayBuffer(30));
    lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint32(14,crc,true);
    lh.setUint32(18,d.length,true);lh.setUint32(22,d.length,true);lh.setUint16(26,nm.length,true);
    parts.push(new Uint8Array(lh.buffer),nm,d);
    const ch=new DataView(new ArrayBuffer(46));
    ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);
    ch.setUint32(16,crc,true);ch.setUint32(20,d.length,true);ch.setUint32(24,d.length,true);
    ch.setUint16(28,nm.length,true);ch.setUint32(42,off,true);
    cen.push(new Uint8Array(ch.buffer),nm);
    off+=30+nm.length+d.length;
  });
  const cs=cen.reduce((a,b)=>a+b.length,0);
  const eo=new DataView(new ArrayBuffer(22));
  eo.setUint32(0,0x06054b50,true);eo.setUint16(8,files.length,true);eo.setUint16(10,files.length,true);
  eo.setUint32(12,cs,true);eo.setUint32(16,off,true);
  const all=parts.concat(cen,[new Uint8Array(eo.buffer)]);
  const total=all.reduce((a,b)=>a+b.length,0),out=new Uint8Array(total);let p=0;
  all.forEach(b=>{out.set(b,p);p+=b.length;});
  return out;
}
function expXLSX(id,name,title){
  const {head,rows}=grab(id);
  const enc=new TextEncoder(),E=s=>enc.encode(s);
  const col=n=>{let s='';n++;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=(n-m-1)/26;}return s;};
  const cell=(c,r,v,st)=>{
    const num = v!=='' && !isNaN(String(v).replace(/\./g,'').replace(',','.')) && /^-?[\d.,]+$/.test(String(v));
    if(num) return `<c r="${col(c)}${r}"${st?' s="1"':''}><v>${String(v).replace(/\./g,'').replace(',','.')}</v></c>`;
    return `<c r="${col(c)}${r}" t="inlineStr"${st?' s="1"':''}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  };
  let sd='<row r="1" ht="20" customHeight="1">'+head.map((h,i)=>cell(i,1,h,1)).join('')+'</row>';
  rows.forEach((r,ri)=>{ sd+=`<row r="${ri+2}">`+r.map((v,i)=>cell(i,ri+2,v,0)).join('')+'</row>'; });
  const widths=head.map((h,i)=>{const m=Math.max(h.length,...rows.map(r=>String(r[i]||'').length));
    return `<col min="${i+1}" max="${i+1}" width="${Math.min(48,Math.max(9,m+3))}" customWidth="1"/>`;}).join('');
  const sheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths}</cols><sheetData>${sd}</sheetData><autoFilter ref="A1:${col(head.length-1)}${rows.length+1}"/></worksheet>`;
  const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F2A66"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs></styleSheet>`;
  const files=[
   {name:'[Content_Types].xml',data:E('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>')},
   {name:'_rels/.rels',data:E('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')},
   {name:'xl/workbook.xml',data:E('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="'+esc((title||'Dados').slice(0,28))+'" sheetId="1" r:id="rId1"/></sheets></workbook>')},
   {name:'xl/_rels/workbook.xml.rels',data:E('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>')},
   {name:'xl/styles.xml',data:E(styles)},
   {name:'xl/worksheets/sheet1.xml',data:E(sheet)}
  ];
  saveFile('nexo_funil_venda_'+name+'_'+stamp()+'.xlsx',zipStore(files),
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
/* --- exportação de gráfico para Excel (com logo e rodapé de origem) --- */
const CHART_META={
  cEtapa:{dim:'Passo'}, cProduto:{dim:'Produto'}, cMes:{dim:'Mês'}, cTempo:{dim:'Data'}, cTempoEtapa:{dim:'Passo'},
  cTags:{dim:'Tag'}, cCat:{dim:'Categoria'}, cFin:{dim:'Finalidade'}, cRenda:{dim:'Faixa de renda'},
  cValorNeg:{dim:'Faixa de valor'}, cOrigem:{dim:'Origem'}, cImob:{dim:'Imobiliária'}, cEquipe:{dim:'Equipe'},
  t3Imob:{dim:'Imobiliária'}, t3Eq:{dim:'Equipe'}, t3Ger:{dim:'Gerente'}, t3Corr:{dim:'Corretor'}, t3Cli:{dim:'Cliente'},
  cPrev2Imob:{dim:'Imobiliária'},
  p2Imob:{dim:'Imobiliária'}, p2Eq:{dim:'Equipe'}, p2Ger:{dim:'Gerente'}, p2Corr:{dim:'Corretor'}, p2Cli:{dim:'Cliente'}
};
function chartRows(id){
  const ch=CH[id]; if(!ch) return {head:[],rows:[]};
  const meta=CHART_META[id]||{dim:'Categoria'};
  const SRCD=CHSRC[id]||ch.data;
  const labels=SRCD.labels.map(l=>Array.isArray(l)?l.join(' '):String(l));
  const dss=SRCD.datasets||[];
  if(dss.length<=1){
    const d=dss[0]?dss[0].data:[];
    return {head:[meta.dim,'Valor'], rows:labels.map((l,i)=>[l, d[i]==null?0:d[i]])};
  }
  return {head:[meta.dim, ...dss.map(d=>d.label)], rows:labels.map((l,i)=>[l, ...dss.map(d=>d.data[i]==null?0:d.data[i])])};
}
function b64ToBytes(b64){ return Uint8Array.from(atob(b64), c=>c.charCodeAt(0)); }
const ACCENT_MAP={'a':'áàãâä','e':'éèêë','i':'íìîï','o':'óòõôö','u':'úùûü','c':'ç','n':'ñ'};
const UNACCENT={}; Object.keys(ACCENT_MAP).forEach(plain=>{ ACCENT_MAP[plain].split('').forEach(acc=>{ UNACCENT[acc]=plain; UNACCENT[acc.toUpperCase()]=plain; }); });
function slug(s){ return String(s).split('').map(c=>UNACCENT[c]||c).join('').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,''); }
function expChartXLSX(canvasId, chartTitle){
  const {head,rows}=chartRows(canvasId);
  if(!head.length || !rows.length){
    const b=document.querySelector(`.chart-export[data-chart="${canvasId}"]`);
    if(b && !b.dataset.busy){ b.dataset.busy='1'; const old=b.textContent; b.textContent='Sem dados para exportar';
      setTimeout(()=>{ b.textContent=old; delete b.dataset.busy; },2200); }
    return;
  }
  const enc=new TextEncoder(), E=s=>enc.encode(s);
  const col=n=>{let s='';n++;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=(n-m-1)/26;}return s;};
  const cell=(c,r,v,st)=>{
    const num = v!=='' && v!=null && !isNaN(String(v).replace(/\./g,'').replace(',','.')) && /^-?[\d.,]+$/.test(String(v));
    if(num) return `<c r="${col(c)}${r}"${st?` s="${st}"`:''}><v>${String(v).replace(/\./g,'').replace(',','.')}</v></c>`;
    return `<c r="${col(c)}${r}" t="inlineStr"${st?` s="${st}"`:''}><is><t xml:space="preserve">${esc(v==null?'':v)}</t></is></c>`;
  };
  const tabEntry=TABS.find(([k])=>k===TAB); const tabLabel=tabEntry?tabEntry[1]:TAB;
  const now=new Date().toLocaleString('pt-BR');
  let r=1, sd='';
  sd+=`<row r="${r}">`+cell(2,r,'Nexo Gestão Imobiliária',2)+'</row>'; r++;
  sd+=`<row r="${r}">`+cell(2,r,'Painel do Funil de Venda — Empreendimentos',3)+'</row>'; r++;
  r+=2;
  sd+=`<row r="${r}">`+cell(0,r,chartTitle,2)+'</row>'; r++;
  const headerRow=r;
  sd+=`<row r="${r}" ht="20" customHeight="1">`+head.map((h,i)=>cell(i,r,h,1)).join('')+'</row>'; r++;
  rows.forEach(row=>{ sd+=`<row r="${r}">`+row.map((v,i)=>cell(i,r,v,0)).join('')+'</row>'; r++; });
  r++;
  const origem=`Fonte: Painel do Funil de Venda — Empreendimentos — Nexo Gestão Imobiliária  ·  Aba: ${tabLabel}  ·  Gráfico: ${chartTitle}  ·  Gerado em: ${now}`;
  sd+=`<row r="${r}">`+cell(0,r,origem,3)+'</row>';
  const widths=head.map((h,i)=>{const m=Math.max(String(h).length,...rows.map(rr=>String(rr[i]==null?'':rr[i]).length));
    return `<col min="${i+1}" max="${i+1}" width="${Math.min(48,Math.max(10,m+3))}" customWidth="1"/>`;}).join('');
  const sheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><cols>${widths}</cols><sheetData>${sd}</sheetData><autoFilter ref="A${headerRow}:${col(head.length-1)}${headerRow}"/><drawing r:id="rId1"/></worksheet>`;
  const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF1F2A66"/><name val="Calibri"/></font><font><i/><sz val="9"/><color rgb="FF7B7B86"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F2A66"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf xfId="0" fontId="2" applyFont="1"/><xf xfId="0" fontId="3" applyFont="1"/></cellXfs></styleSheet>`;
  const drawing=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>19050</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>19050</xdr:rowOff></xdr:from><xdr:ext cx="1257300" cy="628650"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo Nexo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1257300" cy="628650"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`;
  let logoBytes; try{ logoBytes=b64ToBytes(LOGO); }catch(e){ logoBytes=new Uint8Array(0); }
  const files=[
   {name:'[Content_Types].xml',data:E('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>')},
   {name:'_rels/.rels',data:E('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')},
   {name:'xl/workbook.xml',data:E('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="'+esc((chartTitle||'Grafico').slice(0,28))+'" sheetId="1" r:id="rId1"/></sheets></workbook>')},
   {name:'xl/_rels/workbook.xml.rels',data:E('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>')},
   {name:'xl/styles.xml',data:E(styles)},
   {name:'xl/worksheets/sheet1.xml',data:E(sheet)},
   {name:'xl/worksheets/_rels/sheet1.xml.rels',data:E('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>')},
   {name:'xl/drawings/drawing1.xml',data:E(drawing)},
   {name:'xl/drawings/_rels/drawing1.xml.rels',data:E('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/></Relationships>')},
   {name:'xl/media/image1.png',data:logoBytes}
  ];
  saveFile('nexo_grafico_'+slug(chartTitle)+'_'+stamp()+'.xlsx',zipStore(files),
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
function mountChartExports(){
  document.querySelectorAll('.chart-export').forEach(b=>{
    if(b.dataset.ready) return; b.dataset.ready='1';
    b.title='Exportar os dados deste gráfico em Excel, com logo e rodapé de origem';
    b.onclick=()=>expChartXLSX(b.dataset.chart, b.dataset.title);
  });
}
function mountBars(){
  document.querySelectorAll('.tbar').forEach(b=>{
    if(b.dataset.ready) return; b.dataset.ready='1';
    const sp=document.createElement('span'); sp.className='sp'; b.appendChild(sp);
    const D=()=>[b.dataset.table,b.dataset.name,b.dataset.title];
    [['CSV',()=>{const[i,n]=D();expCSV(i,n);}],['Excel',()=>{const[i,n,t]=D();expXLSX(i,n,t);}]].forEach(([l,fn])=>{
      if(l==='Excel'&&DLNS) return;
      const btn=document.createElement('button'); btn.className='btn sec xs'+(l==='Excel'?' xlsBtn':''); btn.textContent=l;
      btn.title='Exportar a tabela como '+l+' respeitando os filtros atuais';
      btn.onclick=fn; b.appendChild(btn);
    });
  });
}

/* ===== abas ===== */
const TABS=[['visao','Visão Geral'],['tempo','Tempo por Etapa'],['tags','Tags'],['perfil','Perfil e Valores'],
            ['equipes','Equipes e Corretores'],['times','Times'],['previsao2','Previsão x Execução'],
            ['alertas','Pontos de Atenção'],['base','Base de Cadastros']];
const TAB_ICON={
  visao:'<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  tempo:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  tags:'<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
  perfil:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>',
  equipes:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14c2.2.8 3.5 2.9 3.5 6"/>',
  times:'<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M5 16v-4h14v4"/>',
  previsao2:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  alertas:'<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  base:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>'
};
const sideNarrow=()=>matchMedia('(max-width:900px)').matches;
function mountTabs(){
  const c=document.getElementById('tabsIn');
  c.innerHTML=TABS.map(([k,l])=>`<button class="tab" role="tab" data-tab="${k}" aria-selected="false" title="${l}"><svg viewBox="0 0 24 24" aria-hidden="true">${TAB_ICON[k]||''}</svg><span class="tl">${l}</span><span class="cnt" data-cnt="${k}"></span></button>`).join('');
  c.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{TAB=b.dataset.tab;showTab();writeHash();window.scrollTo(0,0);if(sideNarrow())sideSet(true);});
}
function showTab(){
  document.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===TAB)));
  document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('on',p.dataset.tab===TAB));
  paint();
}
function mountTheme(){
  const s=document.getElementById('fTema'); if(!s) return;
  s.innerHTML=THEMES.map(t=>`<option value="${t.id}">${t.label}</option>`).join('');
  s.value=document.documentElement.dataset.theme||'nexo';
  s.onchange=()=>applyTheme(s.value);
}
function sizeHeader(){
  const h=document.getElementById('hdr').offsetHeight;
  document.getElementById('spacer').style.height=h+'px';
  document.documentElement.style.setProperty('--hdrH',h+'px');
}
addEventListener('scroll',()=>{ document.body.classList.toggle('shrunk',scrollY>90); requestAnimationFrame(sizeHeader); });
addEventListener('resize',sizeHeader);

/* ===== filtros de topo — combobox com checkbox (multi-seleção) ===== */
function mSelBuild(id,arr,placeholder){
  const box=document.getElementById(id);
  const dim=box.dataset.dim;
  box.dataset.placeholder=placeholder;
  const labelledby=box.getAttribute('aria-labelledby')||'';
  box.innerHTML=`<button type="button" class="msel-btn" aria-haspopup="listbox" aria-expanded="false"${labelledby?` aria-labelledby="${labelledby}"`:''}></button>
    <div class="msel-panel" role="listbox">
      ${arr.length>8?'<div class="msel-search"><input type="search" placeholder="Buscar…"></div>':''}
      <div class="msel-opts">${arr.map(v=>`<label class="msel-opt"><input type="checkbox" value="${esc(v)}">${esc(v)}</label>`).join('')}</div>
    </div>`;
  const opts=box.querySelector('.msel-opts');
  opts.querySelectorAll('input[type=checkbox]').forEach(cb=>cb.onchange=()=>{
    setDim(dim,[...opts.querySelectorAll('input[type=checkbox]:checked')].map(c=>c.value));
  });
  const search=box.querySelector('.msel-search input');
  if(search) search.oninput=()=>{
    const q=search.value.toLowerCase();
    opts.querySelectorAll('.msel-opt').forEach(l=>{ l.style.display=l.textContent.toLowerCase().includes(q)?'':'none'; });
  };
  box.querySelector('.msel-btn').onclick=e=>{
    e.stopPropagation();
    const willOpen=!box.classList.contains('open');
    mSelCloseAll();
    if(willOpen){ box.classList.add('open'); box.querySelector('.msel-btn').setAttribute('aria-expanded','true');
      if(search){ search.value=''; search.oninput(); search.focus(); } }
  };
  mSelSync(box);
}
function mSelSync(box){
  const dim=box.dataset.dim, v=ST[dim]||[];
  box.querySelectorAll('.msel-opts input[type=checkbox]').forEach(cb=>cb.checked=v.includes(cb.value));
  const btn=box.querySelector('.msel-btn');
  if(!btn) return;
  btn.classList.toggle('has',v.length>0);
  btn.textContent = v.length===0 ? box.dataset.placeholder : v.length===1 ? v[0] : `(${v.length} selecionados)`;
}
function mSelCloseAll(){
  document.querySelectorAll('.msel.open').forEach(m=>{ m.classList.remove('open'); m.querySelector('.msel-btn').setAttribute('aria-expanded','false'); });
}
document.addEventListener('click',e=>{ if(!e.target.closest('.msel')) mSelCloseAll(); });
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){ mSelCloseAll(); openFilters(false); }
  else if((e.key==='f'||e.key==='F')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName||'')){ e.preventDefault(); openFilters(); }
});
function openFilters(on){
  const f=document.getElementById('fbar'); if(!f) return;
  const open=on==null?!f.classList.contains('open'):!!on;
  f.classList.toggle('open',open); document.body.classList.toggle('fopen',open);
  ['fbarToggle','fab'].forEach(id=>{ const b=document.getElementById(id); if(b) b.setAttribute('aria-expanded',String(open)); });
  if(!open) mSelCloseAll();
}

function mountFilters(){
  mSelBuild('fEtapa',ETAPAS.filter(e=>uniq('etapa').includes(e)),'Todos os passos');
  mSelBuild('fProduto',uniq('produto'),'Todos os produtos');
  mSelBuild('fMarca',uniq('tipo_imob'),'Todas as imobiliárias');
  mSelBuild('fEquipe',uniq('equipe'),'Todas as equipes');
  mSelBuild('fResp',uniq('responsavel'),'Todos os responsáveis');
  mSelBuild('fOrigem',uniq('origem'),'Todas as origens');
  mSelBuild('fFin',uniq('finalidade'),'Todas as finalidades');
  mSelBuild('fRenda',FAIXAS.filter(f=>DATA.some(r=>faixa(r.valor_renda)===f)),'Todas as faixas');
  mSelBuild('fMes',uniq('mes'),'Todos os meses');
  mSelBuild('fTag',ALLTAGS,'Todas as tags');
  mSelBuild('fCat',ALLCATS,'Todas as categorias');
  document.getElementById('fModo').onchange=e=>{pushHist();ST.tagMode=e.target.value;apply();};
  document.getElementById('btnClear').onclick=clearAll;
  document.getElementById('btnClear2').onclick=clearAll;
  document.getElementById('btnUndo').onclick=undo;
  document.getElementById('btnUndoTop').onclick=undo;
  let _qT; document.getElementById('q').oninput=()=>{ clearTimeout(_qT); _qT=setTimeout(()=>{tLeads(rowsFor());mountBars();},140); };
  document.getElementById('fbarToggle').onclick=()=>openFilters();
  document.getElementById('fab').onclick=()=>openFilters();
  document.getElementById('fbarClose').onclick=()=>openFilters(false);
  document.getElementById('fbarDone').onclick=()=>openFilters(false);
  document.getElementById('scrim').onclick=()=>openFilters(false);
}
function syncFilters(){
  document.querySelectorAll('.msel[data-dim]').forEach(mSelSync);
  document.getElementById('fModo').value=ST.tagMode;
}
function chips(n){
  const out=[];
  DIMS.forEach(d=>ST[d].forEach(v=>out.push(
    `<span class="chip"><b>${DIMLABEL[d]}:</b> ${esc(v)}<button class="x" data-d="${d}" data-v="${esc(v)}" title="Remover">×</button></span>`)));
  if(ST.tagMode==='none') out.push(`<span class="chip"><b>Somente sem tag</b><button class="x" data-mode="1" title="Remover">×</button></span>`);
  else if(ST.tagMode==='and'&&ST.tag.length>1) out.push(`<span class="chip"><b>Tags combinadas com E</b><button class="x" data-mode="1">×</button></span>`);
  out.push(`<span class="chip stat">${nf(n)} de ${nf(LEADS_TOTAL)} cadastros</span>`);
  if(activeCount()) out.push(`<button class="btn sec xs clAll">Limpar tudo</button>`);
  const el=document.getElementById('chips'); el.innerHTML=out.join('');
  el.querySelectorAll('.x').forEach(b=>b.onclick=()=>{
    if(b.dataset.mode){pushHist();ST.tagMode='or';apply();}
    else toggle(b.dataset.d,b.dataset.v,true);
  });
  el.querySelectorAll('.clAll').forEach(b=>b.onclick=clearAll);
  const hc=document.getElementById('hchips');
  if(activeCount()){ hc.classList.add('on');
    hc.innerHTML='<div class="in">'+out.join('')+'</div>';
    hc.querySelectorAll('.x').forEach(b=>b.onclick=()=>{
      if(b.dataset.mode){pushHist();ST.tagMode='or';apply();} else toggle(b.dataset.d,b.dataset.v,true);});
    hc.querySelectorAll('.clAll').forEach(b=>b.onclick=clearAll);
  } else { hc.classList.remove('on'); hc.innerHTML=''; }
  const ac=activeCount();
  ['fN','fN2'].forEach(id=>{ const e=document.getElementById(id); if(e) e.textContent=ac||''; });
  document.getElementById('btnUndoTop').disabled=!HIST.length;
  sizeHeader();
}

/* ===== KPIs e tabelas genéricas ===== */
function kpiCards(id,K){
  document.getElementById(id).innerHTML=K.map(([l,v,s,k,dim,val,tip])=>
    `<div class="kpi ${k||''}${dim&&ST[dim].includes(val)?' on':''}"${dim?` data-dim="${dim}" data-val="${esc(val)}"`:''}${tip?` title="${esc(tip)}"`:''}>`+
    `<div class="lb">${esc(l)}</div><div class="vl">${v}</div><div class="sb">${s}</div></div>`).join('');
  document.querySelectorAll('#'+id+' .kpi[data-dim]').forEach(el=>el.onclick=e=>
    toggle(el.dataset.dim,el.dataset.val,e.ctrlKey||e.metaKey));
  document.querySelectorAll('#'+id+' .kpi:not([data-dim])').forEach(el=>{ el.classList.add('kclr'); el.title='Clique para limpar todos os filtros'; el.onclick=clearAll; });
}
function kpiClassEtapa(e){
  if(/descart|perdid|frio/i.test(e)) return 'k-crit';
  if(/finalizad|reserva|assinada/i.test(e)) return 'k-good';
  if(/pendente|pend.ncia|devolvid|pr.\s*cadastro/i.test(e)) return 'k-warn';
  return '';
}
const SORT={};
function tbl(id,head,rows,opts){
  opts=opts||{};
  const s=SORT[id]||(SORT[id]={k:opts.k!=null?opts.k:0,d:opts.d||1});
  const d=[...rows].sort((a,b)=>{
    let x=a[s.k],y=b[s.k];
    const nx=typeof x==='object'?x.v:x, ny=typeof y==='object'?y.v:y;
    if(typeof nx==='number'||typeof ny==='number') return ((nx||0)-(ny||0))*s.d;
    return String(nx==null?'':nx).localeCompare(String(ny==null?'':ny),'pt-BR')*s.d;
  });
  const num=head.map(h=>typeof h==='object'&&h.num);
  let h='<thead><tr>'+head.map((c,i)=>{const t=typeof c==='object'?c.t:c;
    return `<th class="${num[i]?'num':''}${s.k===i?' on':''}" data-a="${s.d>0?'↑':'↓'}" data-i="${i}">${t}</th>`;}).join('')+'</tr></thead><tbody>';
  d.forEach(r=>{ h+=(r.f?`<tr class="rk${r.f.every(([x,y])=>ST[x].includes(y))?' rsel':''}" data-f="${encodeURIComponent(JSON.stringify(r.f))}">`:'<tr>')+r.map((c,i)=>{const v=typeof c==='object'?(c.h!=null?c.h:c.v):c;
    return `<td class="${num[i]?'num':''}">${v==null||v===''?'—':v}</td>`;}).join('')+'</tr>'; });
  h+='</tbody>';
  const t=document.getElementById(id); t.innerHTML=h;
  t.querySelectorAll('tr[data-f]').forEach(tr=>tr.onclick=e=>{ if(e.target.closest('a')) return; pick(JSON.parse(decodeURIComponent(tr.dataset.f)),e.ctrlKey||e.metaKey); });
  t.querySelectorAll('th').forEach(th=>th.onclick=()=>{
    const i=+th.dataset.i;
    if(s.k===i) s.d=-s.d; else {s.k=i; s.d = num[i]?-1:1;}
    tbl(id,head,rows,opts);
  });
  return d.length;
}
/* ===== mapa de calor clicável ===== */
function heat(id,rowsLabel,rowsKeyDim,cols,rowsData,getCount){
  const max=Math.max(1,...rowsLabel.map(rl=>cols.map(c=>getCount(rl,c)).reduce((a,b)=>Math.max(a,b),0)));
  let h='<thead><tr><th>'+rowsKeyDim.label+'</th>'+cols.map(c=>`<th class="num" data-tag="${esc(c)}">${esc(c)}</th>`).join('')+'<th class="num">Total</th></tr></thead><tbody>';
  rowsLabel.forEach(rl=>{
    const tot=rowsData(rl);
    h+=`<tr><td class="lbl" data-dim="${rowsKeyDim.dim}" data-v="${esc(rl)}">${esc(rl)}</td>`+
      cols.map(c=>{const v=getCount(rl,c),a=v/max;
        return `<td data-dim="${rowsKeyDim.dim}" data-v="${esc(rl)}" data-dim2="tag" data-v2="${esc(c)}" style="${v?`background:rgba(${baseRGB(PAL.main).join(',')},${(0.10+0.80*a).toFixed(2)});`:''}${a>0.55?`color:${lum(PAL.main)<0.6?'#fff':cssVar('--card')};font-weight:600;`:''}">${v||'—'}</td>`;}).join('')+
      `<td class="tot" data-dim="${rowsKeyDim.dim}" data-v="${esc(rl)}">${tot}</td></tr>`;
  });
  h+='</tbody>';
  const t=document.getElementById(id); t.innerHTML=h;
  t.querySelectorAll('td[data-dim]').forEach(td=>td.onclick=e=>{
    const add=e.ctrlKey||e.metaKey;
    if(td.dataset.v2){ pick([[td.dataset.dim,td.dataset.v],['tag',td.dataset.v2]],add); }
    else toggle(td.dataset.dim,td.dataset.v,add);
  });
  t.querySelectorAll('th[data-tag]').forEach(th=>{ th.classList.toggle('on',ST.tag.includes(th.dataset.tag));
    th.onclick=e=>toggle('tag',th.dataset.tag,e.ctrlKey||e.metaKey); });
}
const cnt=(rows,f)=>rows.filter(f).length;
const byKey=(rows,k)=>rows.reduce((a,r)=>{const v=r[k]||'(não informado)';a[v]=(a[v]||0)+1;return a;},{});
const topN=(o,n)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,n);
const shortT=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
const fitBox=(id,n)=>{const b=document.getElementById(id); if(b) b.style.height=Math.max(300,n*23+40)+'px';};

/* ===== Visão Geral ===== */
function kpis(rows){
  const n=rows.length;
  const et=e=>rows.filter(r=>r.etapa===e).length;
  const K=[['Cadastros no recorte',nf(n),pct(n,LEADS_TOTAL)+' da base','']];
  ETAPAS.forEach(e=>K.push([e,nf(et(e)),pct(et(e),n),kpiClassEtapa(e),'etapa',e]));
  kpiCards('kpis',K);
}

/* ===== Base de Cadastros ===== */
function tLeads(rows){
  const q=(document.getElementById('q').value||'').trim().toLowerCase();
  let d=rows;
  if(q) d=d.filter(r=>[r.nome,r.telefone,r.email,r.equipe,r.responsavel,r.resp_tel,r.resp_email,r.origem,r.etapa,r.produto,r.tags_list.join(' ')]
    .join(' ').toLowerCase().includes(q));
  const head=[{t:'Nº',num:1},'Cliente','Telefone','E-mail','Passo','Produto','Tags','Responsável','Telefone do corretor','E-mail do corretor',
    'Equipe','Origem','Finalidade',{t:'Renda',num:1},{t:'Valor negócio',num:1},{t:'Dias no passo',num:1},{t:'Dias desde cadastro',num:1},'Cadastro em'];
  const wa=t=>String(t||'').replace(/\D/g,'');
  const rr=d.map(r=>[{v:+r.numero},r.nome,r.telefone,
    {v:r.sem_email==='Sim'?'sem e-mail':r.email,h:r.sem_email==='Sim'?'<span style="color:#b06a00">sem e-mail</span>':esc(r.email)},
    r.etapa,r.produto,{v:r.tags_list.join(' | '),h:r.tags_list.length?r.tags_list.map(t=>`<span class="tg">${esc(t)}</span>`).join(''):'—'},
    r.responsavel,
    {v:r.resp_tel||'',h:r.resp_tel? `<a href="https://wa.me/55${wa(r.resp_tel)}" target="_blank" rel="noopener" style="color:var(--navy);font-weight:600;text-decoration:none">${esc(r.resp_tel)}</a>` : '—'},
    {v:r.resp_email||'',h:r.resp_email? `<a href="mailto:${esc(r.resp_email)}" style="color:var(--ink-2);text-decoration:none">${esc(r.resp_email)}</a>` : '—'},
    r.equipe,r.origem,r.finalidade&&r.finalidade!=='-'?r.finalidade:'—',
    {v:r.valor_renda||0,h:r.valor_renda?money(r.valor_renda):'—'},
    {v:r.valor_negocio||0,h:r.valor_negocio?money(r.valor_negocio):'—'},
    {v:r.dias_sem_movimento},{v:r.dias_cadastro},r.cadastro]);
  rr.forEach((row,i)=>{ row.f=[['cliente',d[i].cliente]]; });
  tbl('tLeads',head,rr,{k:0,d:-1});
  document.getElementById('nLeads').textContent=nf(rr.length)+' linhas exibidas'+(q?' (busca ativa)':'')+'. Clique no cabeçalho para ordenar; as exportações seguem exatamente o que está na tela.';
}

/* ===== Pontos de Atenção ===== */
/* ===== Pontos de Atenção =====
   Filtro GLOBAL: clicar num card grava o motivo em ST.alerta (vale para todas as abas, como qualquer outro
   filtro). Clicar de novo no mesmo card, clicar em outro item ou "Limpar tudo" limpa. As contagens dos cards
   ignoram o próprio filtro de alerta (senão os outros cards zerariam ao escolher um). */
function alertDefs(){
  const byTel={}; DATA.forEach(r=>{ if(r.telefone){ (byTel[r.telefone]=byTel[r.telefone]||[]).push(r); } });
  const dupIds=new Set(Object.values(byTel).filter(a=>a.length>1).flat().map(r=>r.lead_id));
  return [
    {key:'estagnado',  label:'Parado 14+ dias sem concluir', test:r=>estagnado(r),
      tip:'Sem nenhuma atualização na ficha há 14 dias ou mais, e ainda não chegou em Contrato Finalizado, Venda Perdida ou Descarte.'},
    {key:'semtag',     label:'Sem nenhuma tag', test:r=>r.tags_list.length===0, tip:'Cadastro sem nenhuma marcação de tag.'},
    {key:'sememail',   label:'Sem e-mail válido', test:r=>r.sem_email==='Sim'||!r.email, tip:'E-mail vazio ou placeholder automático do CRM.'},
    {key:'semcontato', label:'Corretor sem contato localizado', test:r=>r.corretor_sem_contato,
      tip:'O responsável não foi encontrado (ou está sem telefone/e-mail) na listagem de usuários do Imobmeet.'},
    {key:'duplicado',  label:'Possível cadastro duplicado', test:r=>dupIds.has(r.lead_id), tip:'Mesmo telefone aparece em mais de um cadastro do funil.'},
    {key:'faltapix',   label:'Tag FALTA PIX', test:r=>has(r,'FALTA PIX'), tip:'Cadastro com a marcação FALTA PIX.'}
  ];
}
let _ALERT_MAP=null;
function alertByLabel(){ if(!_ALERT_MAP){ _ALERT_MAP={}; alertDefs().forEach(a=>{ _ALERT_MAP[a.label]=a; }); } return _ALERT_MAP; }
function alerts(rows){                       // rows = rowsFor('alerta')
  const defs=alertDefs().map(a=>({...a, rows:rows.filter(a.test)}));
  document.getElementById('alerts').innerHTML=defs.map(a=>
    `<div class="card alert${ST.alerta.includes(a.label)?' on':''}" data-key="${a.key}" data-label="${esc(a.label)}" title="${esc(a.tip)}">`+
    `<p class="ch-t">${nf(a.rows.length)}</p><p class="ch-s">${esc(a.label)}</p></div>`).join('');
  document.querySelectorAll('#alerts .card[data-key]').forEach(el=>el.onclick=e=>pick([['alerta',el.dataset.label]],e.ctrlKey||e.metaKey));

  const R=rowsFor();                          // já filtrado, inclusive pelo(s) card(s) escolhido(s)
  const active=ST.alerta.length? defs.filter(a=>ST.alerta.includes(a.label)) : defs;
  const shown=R.filter(r=>active.some(a=>a.test(r)));
  const head=['Nº','Cliente','Passo','Telefone','E-mail','Responsável','Motivo(s)'];
  const rr=shown.map(r=>{
    const motivos=defs.filter(a=>a.test(r)).map(a=>a.label);
    const row=[{v:+r.numero},r.nome,r.etapa,r.telefone,r.sem_email==='Sim'?'sem e-mail':r.email,r.responsavel,motivos.join(' · ')];
    row.f=[['cliente',r.cliente]]; return row;
  });
  tbl('tAcao',head,rr,{k:0,d:-1});
  document.getElementById('nAcao').textContent = ST.alerta.length
    ? `${nf(rr.length)} cadastro(s) para o(s) motivo(s) selecionado(s), no recorte atual. Clique no mesmo card de novo (ou em "Limpar tudo") para remover o filtro.`
    : `${nf(rr.length)} cadastro(s) com pelo menos um ponto de atenção, no recorte atual. Clique num card para filtrar todas as telas por aquele motivo.`;
}

/* ===== aba Times — cartão de detalhe do cliente (compartilhado com Times) ===== */
function mmClientCard(r){
  return `<div class="mm-client"><div class="nm">${esc(r.nome)}</div><dl>
    <dt>Telefone</dt><dd>${esc(r.telefone)||'—'}</dd>
    <dt>E-mail</dt><dd>${r.sem_email==='Sim'?'sem e-mail':esc(r.email)||'—'}</dd>
    <dt>Origem</dt><dd>${esc(r.origem)||'—'}</dd>
    <dt>Passo</dt><dd>${esc(r.etapa)}</dd>
    <dt>Produto</dt><dd>${esc(r.produto)||'—'}</dd>
    <dt>Finalidade</dt><dd>${esc(r.finalidade)&&r.finalidade!=='-'?esc(r.finalidade):'—'}</dd>
    <dt>Valor de renda</dt><dd>${r.valor_renda?money(r.valor_renda):'—'}</dd>
    <dt>Tags</dt><dd>${r.tags_list.length?r.tags_list.map(t=>`<span class="tg">${esc(t)}</span>`).join(''):'—'}</dd>
    <dt>Cadastro em</dt><dd>${esc(r.cadastro)}</dd>
  </dl></div>`;
}

/* ===== hierarquia Imobiliária → Equipe → Gerente → Corretor → Cliente (abas Times e Previsão x Execução) =====
   Na string de `equipe` ("MARCA SUBUNIDADE - GERENTE"): 1ª palavra = Imobiliária, palavra(s) do meio = Equipe,
   o que vem depois do "-" = Gerente (divisão mecânica, diferente de tipo_imob/grupoLancadora).
   FILTROS GLOBAIS: cada barra grava em ST (h_imob, h_eq, h_ger, responsavel, cliente) via pick(), então as
   duas abas de hierarquia, as outras abas e os chips do topo ficam sempre em sincronia. Cada gráfico ignora só
   o próprio filtro (as demais barras continuam visíveis para comparação); clicar de novo na mesma barra, em
   outro item de qualquer tela ou em "Limpar tudo" limpa tudo. Clique em níveis mais fundos leva junto a cadeia
   (imobiliária/equipe/gerente) já escolhida, para o drill-down continuar funcionando. */
function t3Parts(equipe){
  const p=(equipe||'').split(/\s*-\s*/);
  const prefix=(p[0]||'').trim();
  const gerente=p.length>1?p.slice(1).join(' - ').trim():'(sem gerente)';
  const words=prefix.split(/\s+/).filter(Boolean);
  return {imob:words[0]||'(sem imobiliária)', eq:words.slice(1).join(' ')||'(sem equipe)', gerente};
}
const HIER_DIMS=['h_imob','h_eq','h_ger'];
const hierPairs=()=>HIER_DIMS.filter(d=>ST[d].length===1).map(d=>[d,ST[d][0]]);
function t3Bar(id,labels,values,color,isSel,onSel,opts){
  opts=opts||{};
  const keys=opts.keys||labels;
  const sels=keys.map(k=>!!(isSel&&isSel(k))), any=sels.some(Boolean);
  const bgs=labels.map((l,i)=>fade(color,!any||sels[i]));
  build(id,{type:'bar',data:{labels:labels.map(l=>shortT(String(l),opts.trunc||30)),
      datasets:[{data:values,backgroundColor:bgs,borderRadius:4,borderSkipped:false,borderWidth:0}]},
    options:{indexAxis:'y',plugins:{legend:{display:false},dl:{total:opts.total||0},
      tooltip:{callbacks:{title:c=>String(labels[c[0].dataIndex]),
        label:c=>opts.tooltip?opts.tooltip(c.dataIndex):nf(c.raw)+' cadastro(s)'}}},
      scales:{x:{...gx,grace:'16%'},y:gn}}},
    (i,d,add)=>onSel(keys[i],i,add));
}
const CLI_N=300, CLI_PG={t3:0,p2:0};
/* navegação entre páginas do gráfico "Cliente" (abas Times e Previsão x Execução) */
function cliPager(pfx,cap,nPg,pg0,nVis,nTot){
  let el=document.getElementById('pg'+cap+'Cli');
  if(!el){
    el=document.createElement('div'); el.id='pg'+cap+'Cli'; el.className='cli-pager';
    el.style.cssText='display:flex;align-items:center;gap:8px;justify-content:flex-end;margin:0 0 8px;font-size:12px;color:var(--ink-2)';
    const box=document.getElementById('box'+cap+'Cli'); box.parentNode.insertBefore(el,box);
    el.addEventListener('click',e=>{ const b=e.target.closest('button[data-d]'); if(!b||b.disabled) return;
      CLI_PG[pfx]+=+b.dataset.d; paint(); });
  }
  el.style.display=nPg>1?'flex':'none';
  if(nPg<=1) return;
  const p=pg0/CLI_N;
  el.innerHTML=`<button type="button" class="btn sec xs" data-d="-1" ${p<=0?'disabled':''} aria-label="Clientes anteriores">‹ Anteriores</button>`+
    `<span>${nf(pg0+1)}–${nf(pg0+nVis)} de ${nf(nTot)}</span>`+
    `<button type="button" class="btn sec xs" data-d="1" ${p>=nPg-1?'disabled':''} aria-label="Próximos clientes">Próximos ›</button>`;
}
function t3Show(id,show){ const el=document.getElementById(id); if(el) el.style.display=show?'':'none'; }
function paintHier(pfx){                 // pfx: 't3' (aba Times) ou 'p2' (aba Previsão x Execução)
  const cap=pfx.charAt(0).toUpperCase()+pfx.slice(1);
  const note=(k,t)=>{ const e=document.getElementById('n'+cap+k); if(e) e.textContent=t; };
  const wp=rows=>rows.map(r=>({r,p:t3Parts(r.equipe)}));
  const COLD='Clique de novo na mesma barra (ou em "Limpar tudo") para remover o filtro.';

  /* 1. Imobiliária */
  const R1=rowsFor('h_imob'), g1={}; wp(R1).forEach(x=>(g1[x.p.imob]=g1[x.p.imob]||[]).push(x));
  const imobs=Object.keys(g1).sort((a,b)=>g1[b].length-g1[a].length);
  fitBox('inner'+cap+'Imob',imobs.length);
  t3Bar(pfx+'Imob',imobs,imobs.map(k=>g1[k].length),PAL.Imob,k=>ST.h_imob.includes(k),(v,i,add)=>pick([['h_imob',v]],add),{total:R1.length});
  note('Imob',`${nf(imobs.length)} imobiliária(s) no recorte; clique numa para filtrar todas as telas. ${COLD}`);

  /* 2. Equipe — com 1 imobiliária escolhida mostra só as equipes dela; senão mostra os pares (imobiliária, equipe) */
  const R2=rowsFor('h_eq'), unico=ST.h_imob.length===1, g2={};
  wp(R2).forEach(x=>{ const k=unico?x.p.eq:x.p.imob+'||'+x.p.eq; (g2[k]=g2[k]||[]).push(x); });
  const eqKeys=Object.keys(g2).sort((a,b)=>g2[b].length-g2[a].length);
  const eqLabels=unico?eqKeys:eqKeys.map(k=>k.split('||').join(' '));
  const eqPair=k=>unico?[ST.h_imob[0],k]:k.split('||');
  fitBox('inner'+cap+'Eq',eqKeys.length);
  t3Bar(pfx+'Eq',eqLabels,eqKeys.map(k=>g2[k].length),PAL.Eq,
    k=>{ const [im,eq]=eqPair(k); return ST.h_eq.includes(eq)&&(!ST.h_imob.length||ST.h_imob.includes(im)); },
    (k,i,add)=>{ const [im,eq]=eqPair(k); pick([['h_imob',im],['h_eq',eq]],add); },
    {total:R2.length,keys:eqKeys,trunc:34});
  note('Eq',unico?`${nf(eqKeys.length)} equipe(s) em ${ST.h_imob[0]}. ${COLD}`
                 :`${nf(eqKeys.length)} equipe(s) no recorte (rótulo com a imobiliária); clique numa para filtrar imobiliária e equipe de uma vez. ${COLD}`);

  /* 3. Gerente — a chave é a string completa de `equipe` (pode haver mais de um gerente por imobiliária+equipe) */
  const R3=rowsFor('h_ger'), g3={}; wp(R3).forEach(x=>(g3[x.r.equipe]=g3[x.r.equipe]||[]).push(x));
  const gerKeys=Object.keys(g3).sort((a,b)=>g3[b].length-g3[a].length);
  const gerQualificado=!(ST.h_imob.length===1&&ST.h_eq.length===1);
  const gerLabels=gerKeys.map(full=>{ const p=t3Parts(full); return gerQualificado?`${p.imob} ${p.eq} · ${p.gerente}`:p.gerente; });
  fitBox('inner'+cap+'Ger',gerKeys.length);
  t3Bar(pfx+'Ger',gerLabels,gerKeys.map(k=>g3[k].length),PAL.Ger,
    full=>{ const p=t3Parts(full); return ST.h_ger.includes(p.gerente)&&(!ST.h_imob.length||ST.h_imob.includes(p.imob))&&(!ST.h_eq.length||ST.h_eq.includes(p.eq)); },
    (full,i,add)=>{ const p=t3Parts(full); pick([['h_imob',p.imob],['h_eq',p.eq],['h_ger',p.gerente]],add); },
    {total:R3.length,keys:gerKeys,trunc:44});
  note('Ger',`${nf(gerKeys.length)} gerente(s) no recorte; clique num para filtrar imobiliária, equipe e gerente de uma vez. ${COLD}`);

  /* 4. Corretor */
  const R4=rowsFor('responsavel'), g4={}; R4.forEach(r=>(g4[r.responsavel]=g4[r.responsavel]||[]).push(r));
  const corretores=Object.keys(g4).sort((a,b)=>g4[b].length-g4[a].length);
  fitBox('inner'+cap+'Corr',corretores.length);
  t3Bar(pfx+'Corr',corretores,corretores.map(k=>g4[k].length),PAL.Corr,k=>ST.responsavel.includes(k),
    (v,i,add)=>pick([...hierPairs(),['responsavel',v]],add),{total:R4.length});
  note('Corr',`${nf(corretores.length)} corretor(es) no recorte; clique num para filtrar todas as telas. ${COLD}`);

  /* 5. Cliente — barra = dias desde o cadastro (linha do tempo), mais antigo primeiro.
     Paginado em CLI_N por página: com a base multi-produto (~4 mil clientes) o canvas passaria de 90 mil px
     de altura, acima do limite do navegador, e o gráfico ficava em branco (02/10/2026). */
  const R5all=[...rowsFor('cliente')].sort((a,b)=>(b.dias_cadastro||0)-(a.dias_cadastro||0));
  const nPg=Math.max(1,Math.ceil(R5all.length/CLI_N));
  if(ST.cliente.length===1){ const ix=R5all.findIndex(r=>r.cliente===ST.cliente[0]); if(ix>=0) CLI_PG[pfx]=Math.floor(ix/CLI_N); }
  CLI_PG[pfx]=Math.min(Math.max(0,CLI_PG[pfx]||0),nPg-1);
  const pg0=CLI_PG[pfx]*CLI_N, R5=R5all.slice(pg0,pg0+CLI_N);
  cliPager(pfx,cap,nPg,pg0,R5.length,R5all.length);
  fitBox('inner'+cap+'Cli',R5.length);
  t3Bar(pfx+'Cli',R5.map(r=>r.nome),R5.map(r=>r.dias_cadastro||0),PAL.Cli,k=>ST.cliente.includes(k),
    (k,i,add)=>pick([...hierPairs(),...(ST.responsavel.length===1?[['responsavel',ST.responsavel[0]]]:[]),['cliente',k]],add),
    {keys:R5.map(r=>r.cliente),trunc:22,tooltip:i=>`Cadastrado em ${R5[i].cadastro} (${nf(R5[i].dias_cadastro||0)} dia(s) atrás)`});
  note('Cli',`${nf(R5all.length)} cliente(s) no recorte, do mais antigo pro mais recente (a barra é há quantos dias foi cadastrado); clique num para filtrar todas as telas. ${COLD}`);

  /* cartão com os dados do cliente filtrado */
  const box=pfx+'DetalheBox', cli=ST.cliente.length? DATA.find(r=>r.cliente===ST.cliente[0]) : null;
  if(!cli){ t3Show(box,false); return; }
  t3Show(box,true);
  document.getElementById(pfx+'Detalhe').innerHTML=mmClientCard(cli);
}

function p2KpiCards(id,K){
  document.getElementById(id).innerHTML=K.map(([l,v,s,k,key])=>
    `<div class="kpi ${k||''}${key&&ST.prev_grupo.includes(key)?' on':''}"${key?` data-key="${esc(key)}" style="cursor:pointer"`:''}>`+
    `<div class="lb">${esc(l)}</div><div class="vl">${v}</div><div class="sb">${s}</div></div>`).join('');
  document.querySelectorAll('#'+id+' .kpi[data-key]').forEach(el=>el.onclick=e=>pick([['prev_grupo',el.dataset.key]],e.ctrlKey||e.metaKey));
  const G=[PG_BAT,PG_ABX], gOn=ST.prev_grupo.length===2&&G.every(g=>ST.prev_grupo.includes(g));
  document.querySelectorAll('#'+id+' .kpi:not([data-key])').forEach(el=>{ el.style.cursor='pointer'; el.classList.toggle('on',gOn);
    el.title='Filtrar os cadastros das imobiliárias com meta (na meta + abaixo da meta)';
    el.onclick=()=>{ if(gOn) clearAll(); else { pushHist(); DIMS.forEach(d=>{ ST[d]=[]; }); ST.tagMode='or'; ST.prev_grupo=G.slice(); apply(); } }; });
}

/* ===== ciclo principal ===== */
function paint(){
  const R=rowsFor(), n=R.length;
  if(TAB==='visao'){
    kpis(R);
    const produtos=uniq('produto');
    const Rp=rowsFor('produto');
    bar('cProduto','produto',produtos,produtos.map(p=>cnt(Rp,r=>r.produto===p)),SER,{total:Rp.length,vertical:true});
    document.getElementById('nProduto').textContent = produtos.length
      ? produtos.map(p=>`${esc(p)}: ${nf(cnt(Rp,r=>r.produto===p))} (${pct(cnt(Rp,r=>r.produto===p),Rp.length)})`).join(' · ')
      : 'Sem cadastros neste recorte.';
    const Re=rowsFor('etapa');
    const ev=ETAPAS.map(e=>cnt(Re,r=>r.etapa===e));
    bar('cEtapa','etapa',ETAPAS,ev,ETAPAS.map((_,i)=>corEtapa(i)),{total:Re.length});
    const mx=Math.max(0,...ev);
    document.getElementById('nEtapa').textContent=Re.length?`${pct(mx,Re.length)} dos cadastros do recorte estão em "${ETAPAS[ev.indexOf(mx)]}".`:'Sem cadastros neste recorte.';

    const Rm=rowsFor(['mes','etapa']), meses=uniq('mes');
    const selM=ST.mes, selE=ST.etapa;
    build('cMes',{type:'bar',data:{labels:meses,datasets:ETAPAS.map((e,i)=>({label:e,
      backgroundColor:meses.map(m=>fade(corEtapa(i),(!selM.length||selM.includes(m))&&(!selE.length||selE.includes(e)))),
      borderWidth:0,data:meses.map(m=>cnt(Rm,r=>r.mes===m&&r.etapa===e))}))},
      options:{plugins:{legend:{position:'bottom'}},scales:{x:{stacked:true,...gn},y:{stacked:true,...gx}}}},
      (i,d,add)=>pick([['mes',meses[i]],['etapa',ETAPAS[d]]],add));
    document.getElementById('nMes').textContent='Safras mensais empilhadas pelo passo em que o cadastro está hoje. Clique num segmento para filtrar mês e passo juntos.';

    const days=[...new Set(DATA.map(r=>r.data).filter(Boolean))].sort();
    if(days.length){
      const ax=[]; for(let d=new Date(days[0]+'T00:00:00'),z=new Date(days[days.length-1]+'T00:00:00');d<=z;d.setDate(d.getDate()+1))ax.push(d.toISOString().slice(0,10));
      const cd=byKey(rowsFor('data'),'data'), selD=ST.data;
      const onD=d=>!selD.length||selD.includes(d);
      const gLine={color:LINE,drawTicks:false};
      build('cTempo',{type:'line',data:{labels:ax.map(d=>d.slice(8,10)+'/'+d.slice(5,7)),
        datasets:[{label:'Entradas por dia',data:ax.map(d=>cd[d]||0),borderColor:PAL.main,backgroundColor:PAL.main,borderWidth:2,
          pointRadius:ax.map(d=>cd[d]?(selD.includes(d)?5:2.5):0),pointHoverRadius:5,pointBackgroundColor:ax.map(d=>fade(PAL.main,onD(d))),pointBorderColor:ax.map(d=>fade(PAL.main,onD(d))),pointBorderWidth:0,tension:.3}]},
        options:{layout:{padding:{top:24,right:10,left:2}},animation:{duration:250},interaction:{mode:'index',intersect:false},
          plugins:{legend:{display:false},dl:{off:true},
            tooltip:{backgroundColor:cssVar('--ink'),titleColor:cssVar('--card'),bodyColor:cssVar('--card'),padding:9,boxPadding:4,usePointStyle:true,
              callbacks:{label:c=>` ${c.dataset.label}: ${nf(c.parsed.y)}`}}},
          scales:{x:{grid:gLine,border:{display:false},ticks:{maxTicksLimit:14,font:{size:Math.round(11*FS)}}},
                  y:{grid:gLine,border:{display:false},beginAtZero:true,ticks:{precision:0,font:{size:Math.round(11*FS)}}}}},
        plugins:[{id:'tempoNums',afterDatasetsDraw(ch){
          const cx=ch.ctx,m=ch.getDatasetMeta(0),d=ch.data.datasets[0].data,it=[];
          m.data.forEach((el,i)=>{ if(d[i]>0) it.push({v:d[i],i,x:el.x,y:el.y}); });
          it.sort((a,b)=>b.v-a.v||a.i-b.i);
          const box=[]; cx.save(); cx.font='600 '+Math.round(11*FS)+'px Inter, Segoe UI, Arial, sans-serif'; cx.fillStyle=INK; cx.textAlign='center'; cx.textBaseline='bottom';
          it.forEach(o=>{ const t=nf(o.v),w=cx.measureText(t).width+4,b={l:o.x-w/2,r:o.x+w/2,t:o.y-20,b:o.y-4};
            if(box.some(q=>b.l<q.r&&b.r>q.l&&b.t<q.b&&b.b>q.t)) return; box.push(b); cx.fillText(t,o.x,o.y-6); });
          cx.restore(); }}]},
        (i,d,add)=>{ if(cd[ax[i]]) toggle('data',ax[i],add); });
    }
    document.getElementById('nTempo').textContent='Data de entrada do cadastro no Funil de Venda. Clique num dia para filtrar todas as telas pelos cadastros que entraram nele.';

    const comVal=R.filter(r=>r.valor_negocio>0);
    const soma=comVal.reduce((a,r)=>a+r.valor_negocio,0);
    document.getElementById('nValor').innerHTML = comVal.length
      ? `<div class="vt"><span>Soma</span><b>${money(soma)}</b></div><div class="vt"><span>Média</span><b>${money(soma/comVal.length)}</b></div><div class="vt"><span>Mediana</span><b>${money(median(comVal.map(r=>r.valor_negocio)))}</b></div>`+
        `<p class="note">${nf(comVal.length)} de ${nf(n)} cadastros do recorte (${pct(comVal.length,n)}) têm valor de negócio informado. Clique num valor para filtrar só esses cadastros.</p>`
      : '<p class="note">Nenhum cadastro do recorte tem valor de negócio informado.</p>';
    const FN_COM=FAIXAS_NEG.slice(1), comOn=ST.faixa_neg.length===FN_COM.length&&FN_COM.every(f=>ST.faixa_neg.includes(f));
    document.querySelectorAll('#nValor .vt').forEach(el=>{ el.classList.toggle('on',comOn); el.title='Filtrar cadastros com valor de negócio informado';
      el.onclick=()=>{ if(comOn) clearAll(); else { pushHist(); DIMS.forEach(d=>{ ST[d]=[]; }); ST.tagMode='or'; ST.faixa_neg=FN_COM.slice(); apply(); } }; });

  } else if(TAB==='tempo'){
    const Re=rowsFor('etapa');
    const medEtapa=ETAPAS.map(e=>{ const arr=Re.filter(r=>r.etapa===e).map(r=>r.dias_sem_movimento); return arr.length?median(arr):0; });
    bar('cTempoEtapa','etapa',ETAPAS,medEtapa,ETAPAS.map((_,i)=>corEtapa(i)),{suffix:'dia(s), mediana'});

    const resumoHead=['Passo',{t:'Cadastros',num:1},{t:'Mediana (dias)',num:1},{t:'Média (dias)',num:1},{t:'Mín (dias)',num:1},{t:'Máx (dias)',num:1},{t:'Parados 14+ dias',num:1}];
    const resumoRows=ETAPAS.map(e=>{
      const rs=R.filter(r=>r.etapa===e), arr=rs.map(r=>r.dias_sem_movimento);
      return [e,{v:rs.length},{v:arr.length?median(arr):0},{v:arr.length?Math.round(mean(arr)):0},{v:arr.length?Math.min(...arr):0},{v:arr.length?Math.max(...arr):0},{v:rs.filter(estagnado).length}];
    });
    resumoRows.forEach((r,i)=>{ r.f=[['etapa',ETAPAS[i]]]; });
    tbl('tTempoResumo',resumoHead,resumoRows,{k:2,d:-1});

    const cliHead=[{t:'Nº',num:1},'Cliente','Passo',{t:'Dias no passo',num:1},{t:'Dias desde o cadastro',num:1},'Responsável','Equipe','Última atualização'];
    const cliRows=R.map(r=>[{v:+r.numero},r.nome,r.etapa,{v:r.dias_sem_movimento},{v:r.dias_cadastro},r.responsavel,r.equipe,r.ultima_atualizacao]);
    cliRows.forEach((r,i)=>{ r.f=[['cliente',R[i].cliente]]; });
    tbl('tTempoCli',cliHead,cliRows,{k:3,d:-1});

  } else if(TAB==='tags'){
    const Rt=rowsFor('tag');
    bar('cTags','tag',ALLTAGS,ALLTAGS.map(t=>cnt(Rt,r=>has(r,t))),ALLTAGS.map(t=>CATCOLOR[cat(t)]||PAL.muted),{total:Rt.length});
    document.getElementById('lgCat').innerHTML=ALLCATS.map(c=>`<span class="lgk${ST.categoria.includes(c)?' on':''}" data-c="${esc(c)}" title="Filtrar pela categoria"><i style="background:${CATCOLOR[c]||PAL.muted}"></i>${esc(c)}</span>`).join('');
    document.querySelectorAll('#lgCat .lgk').forEach(el=>el.onclick=e=>toggle('categoria',el.dataset.c,e.ctrlKey||e.metaKey));

    const Rc=rowsFor('categoria');
    bar('cCat','categoria',ALLCATS,ALLCATS.map(c=>cnt(Rc,r=>r.tags_list.some(t=>cat(t)===c))),ALLCATS.map(c=>CATCOLOR[c]||PAL.muted),{total:Rc.length,vertical:true});
    document.getElementById('nCat').textContent='Um cadastro pode contar em mais de uma categoria se tiver tags de naturezas diferentes.';

    heat('tHeat', ETAPAS, {dim:'etapa',label:'Passo'}, ALLTAGS, e=>R.filter(r=>r.etapa===e).length,
      (e,t)=>R.filter(r=>r.etapa===e&&has(r,t)).length);

    const dimHead=['Tag','Categoria',{t:'Cadastros',num:1},{t:'% da base',num:1}];
    const dimRows=ALLTAGS.map(t=>{const c=cnt(R,r=>has(r,t)); return [t,cat(t),{v:c},{v:c,h:pct(c,n)}];});
    dimRows.forEach((r,i)=>{ r.f=[['tag',ALLTAGS[i]]]; });
    tbl('tDim',dimHead,dimRows,{k:2,d:-1});

  } else if(TAB==='perfil'){
    const fins=uniq('finalidade');
    const Rf=rowsFor('finalidade');
    bar('cFin','finalidade',fins,fins.map(f=>cnt(Rf,r=>r.finalidade===f)),SER,{total:Rf.length,vertical:true,short:l=>shortT(l,22)});

    const faixasPresentes=FAIXAS.filter(f=>DATA.some(r=>faixa(r.valor_renda)===f));
    const Rr=rowsFor('faixa');
    bar('cRenda','faixa',faixasPresentes,faixasPresentes.map(f=>cnt(Rr,r=>faixa(r.valor_renda)===f)),SER,{total:Rr.length,vertical:true});

    const comVal=rowsFor('faixa_neg').filter(r=>r.valor_negocio>0);
    const faixasNeg=FAIXAS_NEG.filter(f=>DATA.some(r=>r.valor_negocio>0&&faixaNeg(r.valor_negocio)===f));
    bar('cValorNeg','faixa_neg',faixasNeg,faixasNeg.map(f=>cnt(comVal,r=>faixaNeg(r.valor_negocio)===f)),SER,{total:comVal.length,vertical:true});
    document.getElementById('nValorFaixa').textContent=`${nf(comVal.length)} de ${nf(n)} cadastros do recorte têm valor de negócio informado (${pct(comVal.length,n)}). Os demais aparecem como "0 / não informado".`;

    const origens=uniq('origem');
    const Ro=rowsFor('origem');
    bar('cOrigem','origem',origens,origens.map(o=>cnt(Ro,r=>r.origem===o)),PAL.main,{total:Ro.length,short:l=>shortT(l,34)});
    document.getElementById('nOrigem').textContent='Origem declarada do cadastro no Imobmeet.';

  } else if(TAB==='equipes'){
    const imobs=uniq('tipo_imob');
    const Ri=rowsFor('tipo_imob');
    bar('cImob','tipo_imob',imobs,imobs.map(i=>cnt(Ri,r=>r.tipo_imob===i)),SER,{total:Ri.length,vertical:true});

    const eqCounts=byKey(R,'equipe'), eqTop=topN(eqCounts,9999);
    fitBox('innerEquipe',eqTop.length);
    const Req=rowsFor('equipe');
    bar('cEquipe','equipe',eqTop.map(x=>x[0]),eqTop.map(x=>x[1]),PAL.main,{total:Req.length,short:l=>shortT(l,38)});

    const corrHead=['Corretor','Equipe',{t:'Cadastros',num:1},{t:'% do recorte',num:1},'Corretor sem contato'];
    const corrs=[...new Set(R.map(r=>r.responsavel))];
    const corrRows=corrs.map(c=>{
      const rs=R.filter(r=>r.responsavel===c), v=rs.length;
      return [c, rs[0]?rs[0].equipe:'', {v}, {v,h:pct(v,n)}, rs.some(r=>r.corretor_sem_contato)?'Sim':'Não'];
    });
    corrRows.forEach((r,i)=>{ r.f=[['responsavel',corrs[i]]]; });
    tbl('tCorr',corrHead,corrRows,{k:2,d:-1});

  } else if(TAB==='times'){
    paintHier('t3');
  } else if(TAB==='previsao2'){
    /* Filtros GLOBAIS: os cards (na meta / abaixo / fora da previsão) gravam em ST.prev_grupo e clicar numa
       imobiliária (gráfico ou tabela) grava em ST.imob_prev. A execução por imobiliária é calculada com todos os
       filtros MENOS esses dois (senão as demais imobiliárias zerariam ao escolher uma); os gráficos de hierarquia
       e as outras abas usam o recorte completo. */
    const R=rowsFor(['prev_grupo','imob_prev']);
    const tSel=ST.tipo_imob, soLanc=tSel.length===1&&tSel[0]==='Lançadora', soMerc=tSel.length===1&&tSel[0]==='Mercado';
    const {exec, unmapped, fora}=siena2Compute(R);
    const SV=soLanc?exec.filter(s=>s.keys===null):soMerc?exec.filter(s=>s.keys!==null):exec;
    const svTotal=SV.reduce((a,s)=>a+s.meta,0), svExecTotal=SV.reduce((a,s)=>a+s.exec,0);
    const svFora=soLanc?0:fora;
    const svBaseN=R.filter(r=>SIENA_PROD.has(r.produto)).length;

    const comMeta2=SV.filter(s=>s.meta>0);
    const batendo2=cnt(SV,s=>s.meta>0&&s.exec>=s.meta);
    const abaixo2=cnt(SV,s=>s.meta>0&&s.exec<s.meta);
    const K2=[
      ['Meta total (imobiliárias)',nf(svTotal),nf(SV.length)+' imobiliária(s) no recorte',''],
      ['Execução mapeada',nf(svExecTotal),svTotal?pct(svExecTotal,svTotal)+' da meta total':'—','k-good'],
      ['Imobiliárias na meta ou acima',nf(batendo2),comMeta2.length?pct(batendo2,comMeta2.length)+' das imobiliárias com meta':'—','k-good',PG_BAT],
      ['Imobiliárias abaixo da meta',nf(abaixo2),comMeta2.length?pct(abaixo2,comMeta2.length)+' das imobiliárias com meta':'—','k-warn',PG_ABX],
      ['Cadastros fora da previsão',nf(svFora),pct(svFora,svBaseN)+' do recorte','k-crit',PG_FORA]
    ];
    p2KpiCards('prev2Kpis',K2);
    document.getElementById('nPrev2Sel').textContent = ST.prev_grupo.length
      ? 'Filtro global ativo: todas as telas mostram só os cadastros do(s) card(s) selecionado(s). Clique de novo no mesmo card (ou em "Limpar tudo") para remover.'
      : 'Clique num card, numa barra ou numa linha de tabela para filtrar TODAS as telas; clicar de novo no mesmo item, em outro item ou em "Limpar tudo" limpa o filtro.';

    const wantBatendo=ST.prev_grupo.includes(PG_BAT), wantAbaixo=ST.prev_grupo.includes(PG_ABX), wantFora=ST.prev_grupo.includes(PG_FORA);
    const dispSV = (wantBatendo||wantAbaixo)
      ? SV.filter(s=>s.meta>0 && ((wantBatendo&&s.exec>=s.meta)||(wantAbaixo&&s.exec<s.meta)))
      : (wantFora ? [] : SV);

    const ratio=s=>s.meta?s.exec/s.meta:(s.exec?999:0);
    const ordenado2=[...dispSV].sort((a,b)=>ratio(b)-ratio(a));
    const selImob=ST.imob_prev;
    fitBox('innerPrev2Imob',ordenado2.length);
    build('cPrev2Imob',{type:'bar',data:{labels:ordenado2.map(x=>x.imob),
      datasets:[
        {label:'Meta',data:ordenado2.map(x=>x.meta),backgroundColor:ordenado2.map(x=>fade(PAL.meta,!selImob.length||selImob.includes(x.imob))),borderRadius:4,borderSkipped:false,borderWidth:0},
        {label:'Execução',data:ordenado2.map(x=>x.exec),backgroundColor:ordenado2.map(x=>fade(x.exec>=x.meta?PAL.ok:PAL.bad,!selImob.length||selImob.includes(x.imob))),borderRadius:4,borderSkipped:false,borderWidth:0}
      ]},
      options:{indexAxis:'y',plugins:{legend:{display:false}},scales:{x:{...gx,grace:'12%'},y:gn}}},
      (i,d,add)=>pick([['imob_prev',ordenado2[i].imob]],add));
    const comMeta2Disp=dispSV.filter(s=>s.meta>0);
    const perto=[...comMeta2Disp].sort((a,b)=>Math.abs(1-ratio(a))-Math.abs(1-ratio(b)))[0];
    document.getElementById('nPrev2Imob').textContent = perto
      ? `${perto.imob} é quem está mais perto da expectativa: ${nf(perto.exec)} de ${nf(perto.meta)} (${pct(perto.exec,perto.meta)}). Clique numa barra para filtrar todas as telas por aquela imobiliária.`
      : (wantFora&&!wantBatendo&&!wantAbaixo ? 'Card "Fora da previsão" selecionado — veja a tabela "Cadastros fora da previsão" abaixo.' : 'Nenhuma imobiliária no recorte atual.');

    paintHier('p2');

    const headPrev2=['Imobiliária','Grupo',{t:'Meta',num:1},{t:'Execução',num:1},{t:'Diferença',num:1},{t:'% atingido',num:1}];
    const rowsPrev2=dispSV.map(s=>{
      const diff=s.exec-s.meta;
      const row=[s.imob, s.keys===null?'Lançadora':'Mercado', {v:s.meta},{v:s.exec},
        {v:diff,h:`<span style="color:${diff>=0?'var(--good)':'var(--crit)'};font-weight:600">${diff>=0?'+':''}${nf(diff)}</span>`},
        {v:s.meta?100*s.exec/s.meta:(s.exec?999:0), h:s.meta?pct(s.exec,s.meta):(s.exec?'sem meta':'—')}];
      row.f=[['imob_prev',s.imob]]; return row;
    });
    tbl('tPrev2',headPrev2,rowsPrev2,{k:5,d:-1});
    document.getElementById('nPrev2').textContent=`${nf(dispSV.length)} de ${nf(SV.length)} imobiliária(s) da planilha de metas no recorte. Ordenado pelo maior % atingido; clique no cabeçalho pra reordenar e numa linha para filtrar todas as telas.`;

    const showFora = !ST.prev_grupo.length || wantFora;
    const foraRows2=(soLanc||!showFora)?[]:unmapped.map(u=>{ const p=t3Parts(u.equipe); const row=[u.equipe,{v:u.n}]; row.f=[['h_imob',p.imob],['h_eq',p.eq]]; return row; });
    const headFora2=['Equipe (como está no CRM, sem meta correspondente)',{t:'Cadastros',num:1}];
    tbl('tPrev2Fora',headFora2,foraRows2,{k:1,d:-1});
    document.getElementById('nPrev2Fora').textContent = soLanc
      ? 'Filtro "Lançadora" ativo — cadastros fora da previsão são sempre do Mercado.'
      : !showFora ? 'Selecione o card "Cadastros fora da previsão" acima (ou limpe o filtro) para ver esta tabela.'
      : foraRows2.length
        ? `${nf(svFora)} cadastro(s) do Mercado sem imobiliária correspondente na planilha de metas — não entram em "Execução mapeada" acima.`
        : 'Todo cadastro do Mercado tem uma imobiliária correspondente na planilha.';
  } else if(TAB==='alertas'){
    alerts(rowsFor('alerta'));
  } else if(TAB==='base'){
    tLeads(R);
  }
  mountChartExports(); mountBars();
}
function apply(skipHist){
  const R=rowsFor(), n=R.length;
  syncFilters(); chips(n); writeHash();
  document.getElementById('empty').classList.toggle('on', n===0);
  document.getElementById('panels').style.display = n===0 ? 'none' : '';
  TABS.forEach(([k])=>{const e=document.querySelector('[data-cnt="'+k+'"]'); if(e) e.textContent = k==='base'?nf(n):'';});
  if(n) paint();
}
loadFiltersLS(); readHash(); mountTabs(); mountFilters(); mountTheme(); mountChartExports();
document.getElementById('bTot').textContent=nf(DATA.length);
document.getElementById('bTags').textContent=ALLTAGS.length;
const _st=document.querySelector('.stamp .dt');
document.getElementById('fMeta').textContent='Página gerada em '+(_st?_st.textContent.trim():'—')+'. Relatório a partir de '+nf(DATA.length)+' cadastros do Funil de Venda ('+uniq('produto').length+' produtos) e '+
  nf(DATA.reduce((a,r)=>a+r.tags_list.length,0))+' marcações de tag. Tags sem categoria conhecida: '+
  (ALLTAGS.filter(t=>cat(t)==='OUTROS').join(', ')||'nenhuma')+'.';
(function initSide(){
  /* três estados no desktop: 'open' (menu completo), 'rail' (só ícones), 'off' (oculto — relatório em largura total).
     No celular (<=900px) só existe gaveta: aberta ou fechada, nunca gravada. */
  const KEY='nexoVendaSide2', body=document.body;
  const b=document.getElementById('sideToggle'), hide=document.getElementById('sideHide'), peek=document.getElementById('sidePeek'),
        nav=document.getElementById('navBtn'), scrim=document.getElementById('sideScrim');
  const savedMode=()=>{ let v=null; try{ v=localStorage.getItem(KEY); }catch(e){} return v==='shut'?'rail':(v==='off'?'off':'open'); };
  const paintSide=mode=>{
    const shut=mode!=='open';
    body.classList.toggle('side-shut',shut); body.classList.toggle('side-off',mode==='off');
    if(b){ b.setAttribute('aria-expanded',String(!shut)); const lb=b.querySelector('span'); if(lb) lb.textContent=shut?'Abrir menu':'Recolher menu'; }
    if(nav) nav.setAttribute('aria-expanded',String(!shut));
    setTimeout(()=>dispatchEvent(new Event('resize')),260);
  };
  const mode=()=>body.classList.contains('side-off')?'off':body.classList.contains('side-shut')?'rail':'open';
  window.sideMode=m=>{ paintSide(m); try{ localStorage.setItem(KEY,m==='rail'?'shut':m); }catch(e){} };
  window.sideSet=shut=>{ if(sideNarrow()) paintSide(shut?'rail':'open'); else sideMode(shut?'rail':'open'); };
  const toggleSide=()=>{ if(sideNarrow()) return sideSet(mode()==='open'); sideMode(mode()==='open'?'rail':'open'); };
  if(b) b.onclick=toggleSide;
  if(nav) nav.onclick=toggleSide;
  if(hide) hide.onclick=()=>sideMode('off');
  if(peek) peek.querySelectorAll('button').forEach(x=>x.onclick=()=>sideMode(x.dataset.go));
  if(scrim) scrim.onclick=()=>sideSet(true);
  addEventListener('keydown',e=>{ if(e.key==='Escape'&&sideNarrow()&&mode()==='open') sideSet(true); });
  let wasNarrow=sideNarrow();
  paintSide(wasNarrow?'rail':savedMode());
  addEventListener('resize',()=>{ const n=sideNarrow(); if(n!==wasNarrow){ wasNarrow=n; paintSide(n?'rail':savedMode()); } });
})();
initFontScale(); initResetViews();
document.getElementById('sTot').textContent=nf(DATA.length); document.getElementById('sTags').textContent=ALLTAGS.length;
(function initFull(){
  const b=document.getElementById('btnFull'); if(!b) return;
  const el=document.documentElement;
  const req=el.requestFullscreen||el.webkitRequestFullscreen, ex=document.exitFullscreen||document.webkitExitFullscreen;
  if(!req||!ex){ b.style.display='none'; return; }
  const isFull=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
  const sync=()=>{
    const on=isFull();
    b.setAttribute('aria-pressed',String(on)); b.classList.toggle('on',on);
    b.title=on?'Voltar ao normal (Esc)':'Tela inteira';
    b.querySelector('span').textContent=on?'Voltar ao normal':'Tela inteira';
    b.querySelector('.i-exp').style.display=on?'none':''; b.querySelector('.i-cmp').style.display=on?'':'none';
  };
  b.onclick=()=>{ try{ Promise.resolve(isFull()?ex.call(document):req.call(el)).catch(()=>{}); }catch(e){} };
  document.addEventListener('fullscreenchange',sync); document.addEventListener('webkitfullscreenchange',sync);
  sync();
})();
showTab(); apply(); sizeHeader();
setTimeout(sizeHeader,300);
