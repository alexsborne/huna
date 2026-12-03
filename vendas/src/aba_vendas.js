/* Aba "Vendas Realizadas" — componente independente, injetado por src/inject_aba_vendas.py.
   Venda = cadastro na etapa "Contrato Finalizado" do Imobmeet. Filtros próprios da aba. */
(function(){
  const EXTR='__EXTRACAO__';
  const D=(typeof DATA!=='undefined'?DATA:(typeof RAW!=='undefined'?RAW:[]));
  const CONTR=['Elaboração Contrato','Enviado para assinatura','Contrato c/pendência','Devolvido Ass. Cliente'];
  const brl=n=>(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const nf=n=>(n||0).toLocaleString('pt-BR');
  const pc=(a,b)=>b?(100*a/b).toFixed(1).replace('.',',')+'%':'0%';
  const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const ym=s=>{const m=/(\d\d)\/(\d\d)\/(\d{4})/.exec(s||'');return m?m[3]+'-'+m[2]:'';};
  const mb=k=>k?k.slice(5)+'/'+k.slice(0,4):'';
  const key=s=>{const m=/(\d\d)\/(\d\d)\/(\d{4}) ?(\d\d:\d\d)?/.exec(s||'');return m?m[3]+m[2]+m[1]+(m[4]||''):'';};
  const NI='(não informado)', val=r=>+r.valor_negocio||0;
  const MV=new Map(D.map(r=>[r,ym(r.ultima_atualizacao)])), MC=new Map(D.map(r=>[r,ym(r.cadastro)]));
  const mv=r=>MV.get(r), mc=r=>MC.get(r);
  const mesAtual=ym(EXTR);
  const FX=[[0,1,'Sem valor'],[1,2e5,'Até 200 mil'],[2e5,3e5,'200–300 mil'],[3e5,4e5,'300–400 mil'],[4e5,5e5,'400–500 mil'],[5e5,75e4,'500–750 mil'],[75e4,1e6,'750 mil–1 mi'],[1e6,1/0,'Acima de 1 mi']], FXL=FX.map(x=>x[2]);
  const fxOf=r=>{const v=val(r),f=FX.find(([a,b])=>v>=a&&v<b);return f?f[2]:'Sem valor';};
  const RX=[[0,1,'Sem renda informada'],[1,3e3,'Até R$ 3 mil'],[3e3,5e3,'R$ 3–5 mil'],[5e3,8e3,'R$ 5–8 mil'],[8e3,12e3,'R$ 8–12 mil'],[12e3,2e4,'R$ 12–20 mil'],[2e4,1/0,'Acima de R$ 20 mil']], RXL=RX.map(x=>x[2]), ORDL=FXL.concat(RXL);
  const rxOf=r=>{const v=+r.valor_renda||0,f=RX.find(([a,b])=>v>=a&&v<b);return f?f[2]:RXL[0];};
  /* coordenador = nome depois do primeiro ' - ' da equipe (mesma regra do 'Gerente' do funilvendas_4) */
  /* Imobiliária = Lançadora x Mercado, mesma regra da Visão Geral (GRUPOS_LANCADORA do venda.js/venda_2.js; LANC do _3/_4):
     1ª parte da equipe (antes do ' - '), sem acento e em maiúsculas, começa com HUNA, LOPES, URBS, AEVO, ADAO ou MY BROKER = Lançadora */
  const LANCRE=[/^HUNA(\s|$)/,/^LOPES(\s|$)/,/^URBS(\s|$)/,/^AEVO(\s|$)/,/^ADAO(\s|$)/,/^MY\s+BROKER(\s|$)/];
  const imobOf=r=>{const n=String((r.equipe||'').split(/\s*-\s*/)[0].trim()||'(sem equipe)').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');return LANCRE.some(re=>re.test(n))?'Lançadora':'Mercado';};
  const coordOf=r=>(r.equipe||'').split(/\s*-\s*/).slice(1).join(' - ').trim()||'(sem coordenador)';
  /* filtros: [campo, rótulo, getter] */
  const F=[['produto','Empreendimento',r=>r.produto],['mv','Mês da venda',mv],['mc','Mês do cadastro',mc],
    ['imob','Imobiliária',imobOf],['equipe','Equipe / imobiliária',r=>r.equipe],['responsavel','Corretor',r=>r.responsavel],['coord','Coordenador',coordOf],['origem','Origem',r=>r.origem],['finalidade','Finalidade',r=>r.finalidade],['faixa','Faixa de valor',fxOf],['renda','Faixa de renda',rxOf]];
  const SEL={}; let Q='', LM='vendas'; const SORT={}, HIDE=new Set();
  /* sinalização de venda (13/11/2026): a partir de qual etapa do Kanban um cadastro conta como venda — seleção excludente */
  const ORD=['Reserva','Proposta','Conferência BrDU','Pendente Nexo','Proposta Enviada para Assinatura','Proposta assinada','Elaboração Contrato','Enviado para assinatura','Contrato c/pendência','Devolvido Ass. Cliente','Contrato Finalizado'];
  const from=e=>ORD.slice(ORD.indexOf(e));
  const CRITS=[['fin','Venda finalizada (Contrato Finalizado)','Contrato Finalizado',['Contrato Finalizado']],
    ['dev','Contrato assinado pelo cliente (Devolvido Ass. Cliente em diante)','Devolvido Ass. Cliente em diante',from('Devolvido Ass. Cliente')],
    ['env','Contrato enviado para assinatura (em diante)','Enviado para assinatura em diante',from('Enviado para assinatura')],
    ['ela','Contrato em elaboração (em diante)','Elaboração Contrato em diante',from('Elaboração Contrato')],
    ['pas','Proposta assinada (em diante)','Proposta assinada em diante',from('Proposta assinada')],
    ['pen','Proposta enviada para assinatura (em diante)','Proposta Enviada para Assinatura em diante',from('Proposta Enviada para Assinatura')],
    ['res','Reserva (em diante)','Reserva em diante',from('Reserva')]];
  let CR=CRITS[0], SALE=new Set(CR[3]);
  const isV=r=>SALE.has(r.etapa);
  F.forEach(([k])=>SEL[k]=[]);
  const on=k=>SEL[k].length>0;
  const isSel=(k,v)=>SEL[k].includes(v);
  const tog=(k,v)=>{const i=SEL[k].indexOf(v);i<0?SEL[k].push(v):SEL[k].splice(i,1);};
  const setSel=(k,v)=>{SEL[k]=v?[v]:[];};
  const clr=()=>F.forEach(([k])=>setSel(k,''));
  const opts=g=>{const s=new Set();D.forEach(r=>s.add(g(r)||NI));return [...s].sort((a,b)=>ORDL.includes(a)&&ORDL.includes(b)?ORDL.indexOf(a)-ORDL.indexOf(b):/^\d{4}-\d\d$/.test(a)?b.localeCompare(a):a.localeCompare(b,'pt-BR',{numeric:true}));};
  const pass=(r,skip)=>F.every(([k,,g])=>k===skip||!on(k)||isSel(k,g(r)||NI));
  const grp=(A,f)=>{const m={};A.forEach(r=>{const k=f(r)||NI;(m[k]=m[k]||{n:0,v:0}).n++;m[k].v+=val(r);});return Object.entries(m);};
  /* ===== exportação Excel (.xlsx) e PDF, sem bibliotecas (13/11/2026) ===== */
  const exBtns='<span class="vr-ex"><button type="button" class="vr-xb" data-x="xlsx" title="Baixar em Excel">Excel</button><button type="button" class="vr-xb" data-x="pdf" title="Baixar em PDF">PDF</button></span>';
  const byN=a=>a.sort((x,y)=>y[1].n-x[1].n||y[1].v-x[1].v);
  const tbl=(t,rows,h,N,fk)=>`<div class="vr-box" data-id="${fk}"><h3>${t}${exBtns}</h3><table><thead><tr><th>${h}</th><th class="n">Vendas</th><th class="n">%</th><th class="n">Valor</th></tr></thead><tbody>${rows.map(([k,o])=>`<tr class="pick${isSel(fk,k)?' sel':''}" data-fk="${fk}" data-fv="${esc(k)}" title="Clique para filtrar a aba por ${esc(h==='Mês'?mb(k):k)}"><td>${esc(h==='Mês'?mb(k):k)}</td><td class="n">${nf(o.n)}</td><td class="n">${pc(o.n,N)}</td><td class="n">${brl(o.v)}</td></tr>`).join('')||'<tr><td colspan="4">Nenhuma venda no recorte.</td></tr>'}</tbody></table></div>`;

  const st=document.createElement('style');
  st.textContent=`#vrPane{position:fixed;inset:0;z-index:99999;background:#f5f6f9;color:#1c2333;overflow:auto;display:none;font-family:inherit}
#vrPane.vr-inflow{position:relative;inset:auto;z-index:auto;overflow:visible;background:transparent}
#vrPane.on{display:block}#vrPane .vr-in{max-width:1280px;margin:0 auto;padding:20px 18px 60px}#vrPane.vr-inflow .vr-in{max-width:none;padding:6px 0 40px}#vrPane .vr-fi{z-index:100000}
#vrPane .vr-hd{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:6px}
#vrPane h2{margin:0;font-size:22px}#vrPane h3{margin:0 0 8px;font-size:15px}
#vrPane .vr-note{color:#5b6476;font-size:13px;margin:0 0 12px}
#vrPane button.vr-x,#vrPane button.vr-cl{border:0;background:#1f3a68;color:#fff;border-radius:8px;padding:8px 16px;font:inherit;cursor:pointer}
#vrPane button.vr-cl{background:#e4e8f0;color:#1f3a68}
#vrPane h3{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#vrPane .vr-ex{margin-left:auto;display:inline-flex;gap:4px}
#vrPane button.vr-xb{border:1px solid #cfd5e0;background:#fff;color:#1f3a68;border-radius:6px;padding:3px 9px;font:inherit;font-size:12px;font-weight:600;cursor:pointer}#vrPane button.vr-xb:hover{background:#1f3a68;color:#fff}
#vrPane .vr-all{margin-left:auto;font-size:13px;color:#5b6476;display:inline-flex;gap:6px;align-items:center}
#vrPane .vr-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;align-items:end;background:#fff;border:1px solid #dde1ea;border-radius:12px;padding:12px;margin-bottom:14px}
#vrPane .vr-cri{grid-column:span 2}#vrPane .vr-ctb{display:flex;justify-content:flex-end;margin:-4px 0 6px}#vrPane .vr-ctb label{white-space:nowrap;display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#5b6476}#vrPane .vr-ctb select{font:inherit;font-size:12px;padding:4px 6px;border:1px solid #cfd5e0;border-radius:6px;background:#fff;color:#1c2333}#vrPane button.vr-pad{margin-left:auto;margin-right:8px;background:#e0a030;border-color:#e0a030;color:#1c2333}#vrPane button.vr-pad[hidden]{display:none}#vrPane .vr-hd>.vr-x{display:none}#vrPane .vr-mol label.hi{background:#eef2fa}#vrPane select.vr-hid{position:absolute;opacity:0;pointer-events:none;width:1px;height:1px}#vrPane .vr-f label{position:relative}#vrPane .vr-cb summary{list-style:none;padding:7px 9px;border:1px solid #cfd5e0;border-radius:8px;font-size:13px;background:#fff;color:#1c2333;cursor:pointer;text-transform:none;letter-spacing:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#vrPane .vr-cb summary::-webkit-details-marker{display:none}#vrPane .vr-cb{position:relative}#vrPane .vr-cb summary,#vrPane .vr-ms summary{position:relative;padding-right:24px}#vrPane .vr-cb summary:after,#vrPane .vr-ms summary:after{content:'▾';float:none;position:absolute;right:9px;top:50%;transform:translateY(-50%);color:#5b6476}#vrPane .vr-mo.vr-r{left:auto;right:0}#vrPane .vr-cb.act summary{border-color:#1f3a68;box-shadow:0 0 0 2px #1f3a6833}#vrPane .vr-q{width:100%;box-sizing:border-box;margin:0 0 6px;padding:7px 9px;border:1px solid #cfd5e0;border-radius:7px;font:inherit;font-size:13px;text-transform:none;letter-spacing:0}#vrPane .vr-op{padding:6px 8px;border-radius:6px;font-size:13px;color:#1c2333;cursor:pointer;text-transform:none;letter-spacing:0;white-space:normal}#vrPane .vr-op:hover,#vrPane .vr-op.hi{background:#eef2fa}#vrPane .vr-op.on{font-weight:600;color:#1f3a68}#vrPane .vr-none{display:none;margin:6px 8px;font-size:12.5px;color:#9aa1ae;text-transform:none;letter-spacing:0}#vrPane .vr-msw{display:flex;flex-direction:column;gap:3px;font-size:11px;color:#5b6476;text-transform:uppercase;letter-spacing:.04em;position:relative}#vrPane .vr-msw small{text-transform:none;letter-spacing:0}#vrPane .vr-ms summary{list-style:none;padding:7px 9px;border:1px solid #cfd5e0;border-radius:8px;font-size:13px;background:#fff;color:#1c2333;cursor:pointer;text-transform:none;letter-spacing:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#vrPane .vr-ms summary::-webkit-details-marker{display:none}#vrPane .vr-ms summary:after{content:'▾';float:right;color:#5b6476}#vrPane .vr-ms.act summary{border-color:#1f3a68;box-shadow:0 0 0 2px #1f3a6833}#vrPane .vr-mo{position:absolute;z-index:5;top:100%;left:0;min-width:300px;max-height:340px;overflow:auto;background:#fff;border:1px solid #cfd5e0;border-radius:10px;box-shadow:0 8px 24px #0002;padding:6px;text-transform:none;letter-spacing:0}#vrPane .vr-f .vr-mo label{display:flex;flex-direction:row;align-items:center;gap:6px;padding:5px 6px;border-radius:6px;font-size:13px;color:#1c2333;text-transform:none;letter-spacing:0;cursor:pointer}#vrPane .vr-f .vr-mo label:hover{background:#eef2fa}#vrPane .vr-f .vr-mo em{margin-left:auto;font-style:normal;color:#5b6476;font-size:12px}#vrPane .vr-f .vr-mo input{width:auto;margin:0}#vrPane .vr-mb{display:flex;gap:6px;padding:2px 2px 6px;border-bottom:1px solid #eceef3;margin-bottom:4px}#vrPane .vr-mb button{border:1px solid #cfd5e0;background:#fff;color:#1f3a68;border-radius:6px;padding:3px 9px;font:inherit;font-size:12px;cursor:pointer}#vrPane .vr-f label{display:flex;flex-direction:column;gap:3px;font-size:11px;color:#5b6476;text-transform:uppercase;letter-spacing:.04em}
#vrPane select,#vrPane input{padding:7px 9px;border:1px solid #cfd5e0;border-radius:8px;font:inherit;font-size:13px;background:#fff;color:#1c2333;text-transform:none;letter-spacing:0;min-width:0}
#vrPane select.act{border-color:#1f3a68;box-shadow:0 0 0 2px #1f3a6833}
#vrPane .vr-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:16px}
#vrPane .vr-k div,#vrPane .vr-box{background:#fff;border:1px solid #dde1ea;border-radius:12px;padding:14px}
#vrPane .vr-k b{display:block;font-size:24px;color:#1f3a68}#vrPane .vr-k span{font-size:12px;color:#5b6476;text-transform:uppercase;letter-spacing:.04em}
#vrPane .vr-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(560px,1fr));gap:12px;margin-bottom:16px}
#vrPane .vr-box{overflow:visible}#vrPane .vr-tw{max-height:360px;overflow:auto}#vrPane .vr-list .vr-tw{max-height:none}#vrPane .vr-ch{margin:0 0 12px}#vrPane .vr-svg{width:100%;height:auto;display:block;font-size:11px}#vrPane .vr-svg text{fill:#1c2333}#vrPane .vr-svg .vr-tl{fill:#5b6476}#vrPane .vr-hit{cursor:pointer}#vrPane .vr-hit:hover rect:first-of-type{fill:#f1f4f9}#vrPane .vr-lg{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:#5b6476;margin:0 0 6px}#vrPane .vr-lg i{display:inline-block;width:12px;height:10px;border-radius:2px;margin-right:5px;vertical-align:middle}#vrPane .vr-in2{font-size:12.5px;color:#3a4356;margin:8px 0 0;line-height:1.45;background:#f6f8fc;border-left:3px solid #1f3a68;padding:7px 10px;border-radius:0 6px 6px 0}#vrPane .vr-wide{max-height:none;margin-bottom:16px}
#vrPane table{width:100%;border-collapse:collapse;font-size:13px}
#vrPane th,#vrPane td{padding:6px 8px;border-bottom:1px solid #eceef3;text-align:left;white-space:nowrap}
#vrPane th{position:sticky;top:0;background:#fff!important;color:#5b6476!important;font-weight:600;font-size:12px;height:auto!important}
#vrPane td{color:#1c2333!important;background:transparent}#vrPane td:first-child{white-space:normal;min-width:140px}
#vrPane td.n,#vrPane th.n{text-align:right}#vrPane tbody tr:nth-child(odd){background:#fff}#vrPane tbody tr:nth-child(even){background:#f8f9fb}
#vrPane tr.z td{color:#9aa1ae!important}#vrPane tr.sel td{background:#e3eaf7!important;font-weight:600}#vrPane .vr-hide{display:none}#vrPane .vr-k div[data-act]{cursor:pointer;transition:border-color .15s,box-shadow .15s}#vrPane .vr-k div[data-act]:hover{border-color:#1f3a68;box-shadow:0 2px 8px #1f3a6822}#vrPane .vr-k div.on{border-color:#1f3a68;background:#eef2fa}#vrPane th{cursor:pointer;user-select:none}#vrPane th.asc:after{content:' ▲';font-size:9px}#vrPane th.desc:after{content:' ▼';font-size:9px}#vrPane .vr-lg [data-lg]{cursor:pointer;padding:2px 6px;border-radius:6px}#vrPane .vr-lg [data-lg]:hover{background:#eef2fa}#vrPane .vr-lg .off{opacity:.45;text-decoration:line-through}#vrPane .vr-fi{position:fixed;inset:0;background:#0b152a66;display:flex;align-items:center;justify-content:center;z-index:2;padding:16px}#vrPane .vr-fi>div{background:#fff;border-radius:14px;max-width:620px;width:100%;max-height:90vh;overflow:auto;padding:20px;box-shadow:0 10px 40px #0004}#vrPane .vr-fi dl{display:grid;grid-template-columns:170px 1fr;gap:6px 12px;font-size:13.5px;margin:12px 0}#vrPane .vr-fi dt{color:#5b6476}#vrPane .vr-fi dd{margin:0}#vrPane .vr-fi .vr-fb{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}#vrPane tr.pick{cursor:pointer}#vrPane tr.pick:hover td{background:#eef2fa}
@media(max-width:600px){#vrPane .vr-g{grid-template-columns:1fr}}`;
  document.head.appendChild(st);

  const p=document.createElement('div'); p.id='vrPane'; p.setAttribute('role','tabpanel');
  p.innerHTML=`<div class="vr-in"><div class="vr-hd"><h2>Vendas Realizadas — até ${esc(EXTR)}</h2><button type="button" class="vr-xb vr-pad" hidden>Exibir gráficos padrão</button><span class="vr-all">Exportar todas as tabelas: <button type="button" class="vr-xb" data-x="xlsx">Excel</button><button type="button" class="vr-xb" data-x="pdf">PDF</button></span><button class="vr-x" type="button">✕ Voltar ao painel</button></div>
<p class="vr-note">Venda = cadastro na etapa <b class="vr-crit">Contrato Finalizado</b> do Imobmeet (escolha em "Sinalização de venda"). "Mês da venda" = mês da última atualização do cadastro (aproximação da data da venda). Os filtros abaixo valem só para esta aba.</p>
<div class="vr-f"><label class="vr-cri">Sinalização de venda<select data-crit>${CRITS.map(([id,l])=>`<option value="${id}">${l}</option>`).join('')}</select></label>${F.map(([k,l])=>`<div class="vr-msw"><span>${l}</span><details class="vr-ms" data-k="${k}"><summary>Todos</summary><div class="vr-mo"><input type="search" class="vr-q" placeholder="Pesquisar…" aria-label="Pesquisar ${l.toLowerCase()}"><div class="vr-mb"><button type="button" data-ms="all">Selecionar todos</button><button type="button" data-ms="none">Limpar</button></div><div class="vr-mol"></div></div></details></div>`).join('')}<label>Busca<input type="search" class="vr-busca" placeholder="Cliente, nº, corretor…"></label><button class="vr-cl" type="button">Limpar filtros</button></div>
<div class="vr-k"></div>
<div class="vr-box vr-wide vr-emp"></div>
<div class="vr-g"></div>
<div class="vr-box vr-wide vr-list"></div></div>`;
  document.body.appendChild(p);
  const $=s=>p.querySelector(s);

  function fillSel(){
    p.querySelectorAll('.vr-ms').forEach(ms=>{
      const k=ms.dataset.k, g=F.find(x=>x[0]===k)[2], lab=v=>/^\d{4}-\d\d$/.test(v)?mb(v):v;
      const c={}; D.forEach(r=>{if(isV(r)&&pass(r,k)){const v=g(r)||NI;c[v]=(c[v]||0)+1;}});
      const n=SEL[k].length; ms.querySelector('summary').textContent=!n?'Todos':n===1?lab(SEL[k][0]):n+' selecionados'; ms.classList.toggle('act',n>0);
      const hi=(ms.querySelector('.vr-mol label.hi input')||{}).value;
      ms.querySelector('.vr-mol').innerHTML=opts(g).map(v=>`<label${v===hi?' class="hi"':''}><input type="checkbox" value="${esc(v)}"${isSel(k,v)?' checked':''}> <span>${esc(lab(v))}</span> <em>${c[v]||0}</em></label>`).join('')+'<p class="vr-none">Nada encontrado.</p>';
      filtMs(ms);});
    const cs=$('select[data-crit]');if(cs)cs.value=CR[0];
    p.querySelectorAll('.vr-crit').forEach(x=>x.textContent=CR[2]);
  }
  /* ===== gráficos (SVG, sem bibliotecas) — um por tabela; clique numa barra filtra a aba (13/11/2026) ===== */
  const C1='#1f3a68',C2='#e0a030',C3='#e4572e',CG='#9aa1ae';
  const kfmt=v=>v>=1e6?'R$ '+(v/1e6).toFixed(1).replace('.',',')+' mi':v>=1e3?'R$ '+Math.round(v/1e3)+' mil':brl(v);
  const cut=(s,n)=>{s=String(s);return s.length>n?s.slice(0,n-1)+'…':s;};
  /* barras horizontais: it=[{k,lab,a,b,txt,fk,fv,tip}] (a = principal, b = empilhado opcional) */
  const wOf=b=>Math.max(340,((b&&b.clientWidth)||790)-30);
  function hbars(it,o){o=o||{};const W=o.W||760,LW=Math.min(o.lw||230,W*.32),RW=Math.min(o.rw||170,W*.36),RH=22,H=it.length*RH+8,mx=Math.max(1,...it.map(x=>x.a+(x.b||0)));
    const sc=v=>v/mx*(W-LW-RW);
    return `<svg viewBox="0 0 ${W} ${H}" class="vr-svg" role="img">`+it.map((x,i)=>{const y=i*RH+4,wa=sc(x.a),wb=sc(x.b||0),on=x.fk&&isSel(x.fk,x.fv);
      return `<g class="${x.fk?'vr-hit':''}" ${x.fk?`data-fk="${x.fk}" data-fv="${esc(x.fv)}"`:''}><title>${esc(x.tip||x.lab)}</title>
<rect x="0" y="${y}" width="${W}" height="${RH-2}" fill="${on?'#eef2fa':'transparent'}"/>
<text x="${LW-8}" y="${y+14}" text-anchor="end" class="vr-tl">${esc(cut(x.lab,Math.max(12,Math.floor(LW/6.6))))}</text>
<rect x="${LW}" y="${y+3}" width="${Math.max(wa,x.a?2:0)}" height="${RH-8}" rx="2" fill="${x.c||C1}"/>
${x.b?`<rect x="${LW+wa}" y="${y+3}" width="${wb}" height="${RH-8}" rx="2" fill="${C2}"/>`:''}
<text x="${LW+wa+wb+6}" y="${y+14}" class="vr-tv">${esc(x.txt)}</text></g>`;}).join('')+'</svg>';}
  const legend=a=>'<div class="vr-lg">'+a.map(([c,t,l,act,tip])=>`<span${act?` data-lg="${act}" role="button" tabindex="0" title="${tip||''}" class="${HIDE.has(act)||(act==='contr'&&LM==='contr')?'off':''}"`:''}><i style="background:${c}${l?';height:3px':''}"></i>${t}</span>`).join('')+'</div>';
  const note=t=>`<p class="vr-in2">${t}</p>`;
  /* tipos de gráfico (14/11/2026): cada gráfico tem "Padrão" + 5 alternativas */
  const CT={};
  const TYPES=[['barh','Barras horizontais'],['col','Colunas'],['pie','Pizza'],['donut','Rosca'],['line','Linha'],['tree','Mosaico (treemap)']];
  const DEFT={mes:'col'};
  const PAL=['#1f3a68','#e0a030','#e4572e','#3d6fb0','#2f8f6f','#8c2f39','#7a8aa6','#b36b00','#5b8bd0','#c9a227'],COUT='#c3c9d4';
  const capI=(it,n)=>{if(it.length<=n)return it.slice();const h=it.slice(0,n-1),r=it.slice(n-1);return h.concat([{lab:`Outros (${r.length})`,a:r.reduce((s,x)=>s+x.a,0),b:r.reduce((s,x)=>s+(x.b||0),0),tip:'Outros: '+r.map(x=>x.lab).join(', ').slice(0,300),c:COUT}]);};
  const hitG=(x,inner)=>`<g class="${x.fk?'vr-hit':''}"${x.fk?` data-fk="${x.fk}" data-fv="${esc(x.fv)}"`:''}><title>${esc(x.tip||x.lab)}: ${nf(x.a)}${x.b?' + '+nf(x.b)+' em contrato':''}</title>${inner}</g>`;
  const selS=x=>x.fk&&isSel(x.fk,x.fv)?' stroke="#0b152a" stroke-width="2.5"':'';
  function altChart(t,items,W){
    if(t==='barh')return hbars(capI(items,25).map(x=>Object.assign({},x,{txt:nf(x.a)+(x.b?' + '+nf(x.b):'')})),{W,rw:120});
    const it0=items.filter(x=>x.a||x.b);if(!it0.length)return note('Sem dados no recorte.');
    if(t==='col'||t==='line'){const it=capI(it0,20),H=280,L=10,R=10,T=22,B=72,cw=(W-L-R)/it.length,mx=Math.max(1,...it.map(x=>x.a+(t==='col'?(x.b||0):0)));
      const y=v=>T+(H-T-B)*(1-v/mx),lab=(x,i)=>`<text transform="translate(${L+i*cw+cw/2},${H-B+12}) rotate(-35)" text-anchor="end" class="vr-tl">${esc(cut(x.lab,22))}</text>`;
      let s=`<svg viewBox="0 0 ${W} ${H}" class="vr-svg" role="img"><line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" stroke="#cfd5e0"/>`;
      if(t==='col')it.forEach((x,i)=>{const X=L+i*cw,bw=cw*.62,ya=y(x.a),yb=y(x.a+(x.b||0));
        s+=hitG(x,`<rect x="${X}" y="${T}" width="${cw}" height="${H-B-T}" fill="transparent"/><rect x="${X+cw*.19}" y="${ya}" width="${bw}" height="${H-B-ya}" rx="2" fill="${x.c||PAL[0]}"${selS(x)}/>${x.b?`<rect x="${X+cw*.19}" y="${yb}" width="${bw}" height="${ya-yb}" rx="2" fill="${PAL[1]}"/>`:''}<text x="${X+cw/2}" y="${yb-4}" text-anchor="middle" class="vr-tv">${nf(x.a)}</text>${lab(x,i)}`);});
      else{s+=`<polyline fill="none" stroke="${PAL[0]}" stroke-width="2.5" points="${it.map((x,i)=>`${L+i*cw+cw/2},${y(x.a)}`).join(' ')}"/>`;
        it.forEach((x,i)=>{const X=L+i*cw+cw/2;s+=hitG(x,`<rect x="${X-cw/2}" y="${T}" width="${cw}" height="${H-B-T}" fill="transparent"/><circle cx="${X}" cy="${y(x.a)}" r="${x.fk&&isSel(x.fk,x.fv)?6:4}" fill="${x.c||PAL[0]}"/><text x="${X}" y="${y(x.a)-8}" text-anchor="middle" class="vr-tv">${nf(x.a)}</text>${lab(x,i)}`);});}
      return s+'</svg>';}
    const it=capI(it0.filter(x=>x.a>0).sort((a,b)=>b.a-a.a),t==='tree'?16:10);if(!it.length)return note('Sem vendas no recorte.');
    const tot=it.reduce((s,x)=>s+x.a,0);it.forEach((x,i)=>{if(!x.c)x.c=PAL[i%PAL.length];});
    if(t==='pie'||t==='donut'){const H=300,cx=150,cy=150,r=130,ri=t==='donut'?72:0;let a0=-Math.PI/2,s=`<svg viewBox="0 0 ${W} ${H}" class="vr-svg" role="img">`;
      const P=(a,rr)=>`${(cx+rr*Math.cos(a)).toFixed(2)},${(cy+rr*Math.sin(a)).toFixed(2)}`;
      it.forEach(x=>{const a1=a0+2*Math.PI*x.a/tot,lg=a1-a0>Math.PI?1:0,full=x.a===tot;
        const d=full?`M${cx-r},${cy}a${r},${r} 0 1,0 ${2*r},0a${r},${r} 0 1,0 ${-2*r},0`+(ri?`M${cx-ri},${cy}a${ri},${ri} 0 1,1 ${2*ri},0a${ri},${ri} 0 1,1 ${-2*ri},0`:'')
          :ri?`M${P(a0,r)}A${r},${r} 0 ${lg},1 ${P(a1,r)}L${P(a1,ri)}A${ri},${ri} 0 ${lg},0 ${P(a0,ri)}Z`:`M${cx},${cy}L${P(a0,r)}A${r},${r} 0 ${lg},1 ${P(a1,r)}Z`;
        s+=hitG(x,`<path d="${d}" fill="${x.c}" fill-rule="evenodd" stroke="#fff" stroke-width="1.5"/>${x.fk&&isSel(x.fk,x.fv)?`<path d="${d}" fill="none" stroke="#0b152a" stroke-width="3"/>`:''}`);a0=a1;});
      if(ri)s+=`<text x="${cx}" y="${cy-2}" text-anchor="middle" style="font-size:24px;font-weight:700;fill:#1f3a68">${nf(tot)}</text><text x="${cx}" y="${cy+18}" text-anchor="middle" class="vr-tl">vendas</text>`;
      const lx=cx+r+30,lh=Math.min(26,(H-10)/it.length);
      it.forEach((x,i)=>{const yy=10+i*lh;s+=hitG(x,`<rect x="${lx}" y="${yy}" width="${W-lx-6}" height="${lh-2}" fill="transparent"/><rect x="${lx}" y="${yy+4}" width="12" height="12" rx="2" fill="${x.c}"/><text x="${lx+18}" y="${yy+14}" class="vr-tl">${esc(cut(x.lab,Math.max(16,Math.floor((W-lx-130)/6.4))))}</text><text x="${W-8}" y="${yy+14}" text-anchor="end" class="vr-tv">${nf(x.a)} · ${pc(x.a,tot)}</text>`);});
      return s+'</svg>';}
    /* mosaico: divisão binária por soma, alternando o lado mais longo */
    const H=320,rects=[];
    (function sp(a,x,y,w,h){if(!a.length)return;if(a.length===1){rects.push([a[0],x,y,w,h]);return;}
      const S=a.reduce((s,z)=>s+z.a,0);let acc=0,k=0;while(k<a.length-1&&acc+a[k].a<=S/2){acc+=a[k].a;k++;}if(k===0){acc=a[0].a;k=1;}
      const A=a.slice(0,k),B=a.slice(k),f=acc/S;if(w>=h){sp(A,x,y,w*f,h);sp(B,x+w*f,y,w*(1-f),h);}else{sp(A,x,y,w,h*f);sp(B,x,y+h*f,w,h*(1-f));}})(it,0,0,W,H);
    return `<svg viewBox="0 0 ${W} ${H}" class="vr-svg" role="img">`+rects.map(([x,X,Y,w,h])=>hitG(x,`<rect x="${X+1}" y="${Y+1}" width="${Math.max(0,w-2)}" height="${Math.max(0,h-2)}" rx="3" fill="${x.c}"${selS(x)}/>${w>70&&h>34?`<text x="${X+8}" y="${Y+18}" style="fill:#fff;font-weight:600">${esc(cut(x.lab,Math.floor(w/6.8)))}</text><text x="${X+8}" y="${Y+33}" style="fill:#fff">${nf(x.a)} · ${pc(x.a,tot)}</text>`:''}`)).join('')+'</svg>';}
  function chartBox(box,id,items,html){if(!box)return;const t=box.querySelector('table');if(!t)return;
    const def=DEFT[id]||'barh',cur=CT[id]&&CT[id]!=='pad'?CT[id]:'';
    if(cur){const nt=(html.match(/<p class="vr-in2">[\s\S]*<\/p>$/)||[''])[0];html=altChart(cur,items,wOf(box))+nt;}
    html=`<div class="vr-ctb"><label>Tipo de gráfico <select class="vr-ct" data-c="${id}"><option value="pad">Padrão</option>${TYPES.filter(([k])=>k!==def).map(([k,l])=>`<option value="${k}"${cur===k?' selected':''}>${l}</option>`).join('')}</select></label></div>`+html;
    if(!t.parentElement.classList.contains('vr-tw')){const w=document.createElement('div');w.className='vr-tw';t.before(w);w.appendChild(t);}
    const old=box.querySelector('.vr-ch');if(old)old.remove();const d=document.createElement('div');d.className='vr-ch';d.innerHTML=html;box.querySelector('.vr-tw').before(d);}
  const share=(arr,n,N)=>N?arr.slice(0,n).reduce((a,x)=>a+x[1].n,0)/N:0;
  function pareto(rows,N,fk,nm,W){const top=rows.slice(0,12);let acc=0;
    const it=top.map(([k,o])=>{acc+=o.n;return {k,lab:k,a:o.n,txt:`${nf(o.n)} · ${kfmt(o.v)} · acum. ${pc(acc,N)}`,fk,fv:k,tip:`${k}\n${nf(o.n)} vendas · ${brl(o.v)} · ticket ${brl(o.v/o.n)}`};});
    const g=rows.length,t3=share(rows,3,N),t10=share(rows,10,N),half=(()=>{let a=0,i=0;while(i<rows.length&&a<N/2){a+=rows[i][1].n;i++;}return i;})();
    return hbars(it,{rw:220,W})+note(`<b>Concentração:</b> ${nf(g)} ${nm} com venda; os 3 primeiros fazem ${pc(t3*N,N)} e os 10 primeiros ${pc(t10*N,N)} das vendas. Metade das vendas vem de ${nf(half)} ${nm}.`+(g>12?` Mostrando os 12 maiores.`:''));}
  const gi=(rows,fk)=>rows.map(([k,o])=>({lab:k,a:o.n,fk,fv:k,tip:`${k} — ${brl(o.v)}`}));
  function charts(V,R,E,EV){
    const N=V.length,tot=V.reduce((a,r)=>a+val(r),0);
    /* empreendimentos: vendidas + em contrato (pipeline) e conversão */
    const ee=Object.entries(E).filter(([,o])=>o.n||o.k).sort((a,b)=>(b[1].n+b[1].k)-(a[1].n+a[1].k));
    const lead=ee.slice().sort((a,b)=>b[1].n-a[1].n)[0], pipe=ee.slice().sort((a,b)=>b[1].k-a[1].k)[0];
    const bestC=Object.entries(E).filter(([,o])=>o.c>=30&&o.n).sort((a,b)=>b[1].n/b[1].c-a[1].n/a[1].c)[0];
    chartBox($('.vr-emp'),'emp',ee.map(([k,o])=>({lab:k,a:o.n,b:o.k,fk:'produto',fv:k,tip:k})),legend([[C1,'Vendidas ('+CR[2]+')',0,'vendas','Clique para ver a lista das vendas'],[C2,'Em contrato (a finalizar)',0,'contr','Clique para listar os contratos em andamento']])+
      hbars(ee.map(([k,o])=>({k,lab:k,a:o.n,b:o.k,txt:`${nf(o.n)} + ${nf(o.k)} · conv. ${pc(o.n,o.c)}`,fk:'produto',fv:k,tip:`${k}\n${nf(o.c)} cadastros · ${nf(o.n)} vendas (${brl(o.v)}) · ${nf(o.k)} em contrato · conversão ${pc(o.n,o.c)}`})),{rw:200,W:wOf($('.vr-emp'))})+
      note(ee.length?`<b>Estratégico:</b> ${esc(lead[0])} lidera com ${pc(lead[1].n,EV)} das vendas.`+(bestC?` Melhor conversão (≥30 cadastros): ${esc(bestC[0])}, ${pc(bestC[1].n,bestC[1].c)}.`:'')+
        (pipe[1].k?` <b>Tático:</b> ${nf(ee.reduce((a,x)=>a+x[1].k,0))} contratos em andamento; maior fila em ${esc(pipe[0])} (${nf(pipe[1].k)}) — prioridade para virar venda.`:' <b>Tático:</b> com este critério de venda não há contratos aguardando finalização.'):'Sem vendas nem contratos no recorte.'));
    /* mês: colunas (vendas) + linha (valor), ordem cronológica */
    const bx=$('.vr-g').querySelectorAll('.vr-box');
    const ms=grp(V,mv).sort((a,b)=>a[0].localeCompare(b[0]));
    if(ms.length){const W=wOf(bx[0]),H=270,L=12,Rr=12,T=34,B=36,TK=58,cw=(W-L-Rr)/ms.length,mn=Math.max(...ms.map(x=>x[1].n));
      /* faixa superior (TK px): linha do ticket médio; abaixo: colunas de quantidade com rótulo "n · valor" */
      const tk=ms.map(([,o])=>o.v/o.n),t0=Math.min(...tk),t1=Math.max(...tk),yT=v=>8+(TK-22)*(t1===t0?.5:1-(v-t0)/(t1-t0));
      const yN=v=>T+TK+(H-T-TK-B)*(1-v/mn);
      let s=`<svg viewBox="0 0 ${W} ${H}" class="vr-svg" role="img"><line x1="${L}" y1="${H-B}" x2="${W-Rr}" y2="${H-B}" stroke="#cfd5e0"/><line x1="${L}" y1="${TK+4}" x2="${W-Rr}" y2="${TK+4}" stroke="#eceef3" stroke-dasharray="3 3"/>`;
      ms.forEach(([k,o],i)=>{const x=L+i*cw,on=isSel('mv',k);s+=`<g class="vr-hit${HIDE.has('sn')?' vr-hide':''}" data-fk="mv" data-fv="${k}"><title>${mb(k)}: ${nf(o.n)} vendas · ${brl(o.v)} · ticket ${brl(o.v/o.n)}</title><rect x="${x}" y="0" width="${cw}" height="${H-B}" fill="${on?'#eef2fa':'transparent'}"/><rect x="${x+cw*.2}" y="${yN(o.n)}" width="${cw*.6}" height="${H-B-yN(o.n)}" rx="2" fill="${C1}"/><text x="${x+cw/2}" y="${yN(o.n)-17}" text-anchor="middle" class="vr-tv" style="font-weight:600">${nf(o.n)}</text><text x="${x+cw/2}" y="${yN(o.n)-4}" text-anchor="middle" class="vr-tl">${kfmt(o.v)}</text><text x="${x+cw/2}" y="${H-B+15}" text-anchor="middle" class="vr-tl">${mb(k)}</text></g>`;});
      s+=`<g class="${HIDE.has('st')?'vr-hide':''}" style="pointer-events:none"><polyline fill="none" stroke="${C3}" stroke-width="2" points="${ms.map((_,i)=>`${L+i*cw+cw/2},${yT(tk[i])}`).join(' ')}"/>`+ms.map((_,i)=>`<circle cx="${L+i*cw+cw/2}" cy="${yT(tk[i])}" r="3.5" fill="${C3}"/><text x="${L+i*cw+cw/2}" y="${yT(tk[i])+14}" text-anchor="middle" style="fill:${C3};font-size:10.5px">${kfmt(tk[i])}</text>`).join('')+'</g></svg>';
      const last=ms[ms.length-1],prev=ms[ms.length-2],best=ms.slice().sort((a,b)=>b[1].n-a[1].n)[0],l3=ms.slice(-4,-1),avg3=l3.length?l3.reduce((a,x)=>a+x[1].n,0)/l3.length:0;
      const tkU=tk[tk.length-1],tkM=tot/N;
      chartBox(bx[0],'mes',ms.map(([k,o])=>({lab:mb(k),a:o.n,fk:'mv',fv:k,tip:mb(k)})),legend([[C1,'Vendas (qtd.) e valor vendido',0,'sn','Clique para mostrar/ocultar as colunas'],[C3,'Ticket médio do mês',1,'st','Clique para mostrar/ocultar a linha do ticket']])+s+note(`<b>Estratégico:</b> pico em ${mb(best[0])} (${nf(best[1].n)} vendas, ${pc(best[1].n,N)} do total); ticket médio de ${mb(last[0])} ${brl(tkU)}, ${tkU>=tkM?'acima':'abaixo'} da média geral (${brl(tkM)})${l3.length?`; média dos 3 meses anteriores ao atual: ${avg3.toFixed(1).replace('.',',')} vendas/mês`:''}. <b>Tático:</b> ${mb(last[0])} soma ${nf(last[1].n)} venda(s)`+(prev?` vs. ${nf(prev[1].n)} em ${mb(prev[0])}`:'')+(last[0]===mesAtual?' (mês em andamento)':'')+'. Mês = última atualização do cadastro (aproximação).'));}
    else chartBox(bx[0],'mes',[],note('Sem vendas no recorte.'));
    chartBox(bx[1],'equipe',gi(byN(grp(V,r=>r.equipe)),'equipe'),N?pareto(byN(grp(V,r=>r.equipe)),N,'equipe','equipes',wOf(bx[1])):note('Sem vendas no recorte.'));
    chartBox(bx[2],'corretor',gi(byN(grp(V,r=>r.responsavel)),'responsavel'),N?pareto(byN(grp(V,r=>r.responsavel)),N,'responsavel','corretores',wOf(bx[2])):note('Sem vendas no recorte.'));
    /* origem: quantidade e ticket médio */
    const og=byN(grp(V,r=>r.origem));
    chartBox(bx[3],'origem',gi(og,'origem'),N?hbars(og.map(([k,o])=>({k,lab:k,a:o.n,txt:`${nf(o.n)} (${pc(o.n,N)}) · ticket ${kfmt(o.v/o.n)}`,fk:'origem',fv:k,tip:`${k}\n${nf(o.n)} vendas · ${brl(o.v)} · ticket ${brl(o.v/o.n)}`})),{rw:220,W:wOf(bx[3])})+
      note(`<b>Estratégico:</b> ${esc(og[0][0])} é o principal canal (${pc(og[0][1].n,N)} das vendas). <b>Tático:</b> maior ticket médio em ${esc(og.filter(x=>x[1].n>=3).sort((a,b)=>b[1].v/b[1].n-a[1].v/a[1].n)[0]?.[0]||og[0][0])} (canais com ≥3 vendas) — onde vale reforçar investimento.`):note('Sem vendas no recorte.'));
    /* lista: distribuição por faixa de valor */
    const fx=FX.map(([a,b,l])=>{const A=V.filter(r=>val(r)>=a&&val(r)<b);return {k:l,lab:l,a:A.length,fk:'faixa',fv:l,tip:`${l}: ${nf(A.length)} vendas — clique para filtrar`,txt:`${nf(A.length)} (${pc(A.length,N)}) · ${kfmt(A.reduce((s,r)=>s+val(r),0))}`,c:a===0?CG:C1};}).filter(x=>x.a||x.k!=='Sem valor');
    const vs=V.map(val).filter(v=>v>0).sort((a,b)=>a-b),med=vs.length?(vs.length%2?vs[(vs.length-1)/2]:(vs[vs.length/2-1]+vs[vs.length/2])/2):0,modal=fx.slice().sort((a,b)=>b.a-a.a)[0];
    chartBox($('.vr-list'),'faixa',fx,N?hbars(fx,{lw:130,rw:200,W:wOf($('.vr-list'))})+note(`<b>Faixa de valor das vendas.</b> Mediana ${brl(med)}, ticket médio ${brl(N?tot/N:0)}; faixa mais vendida: ${modal.k} (${pc(modal.a,N)}). Use para calibrar tabela de preços e o perfil de cliente a priorizar.`):note('Sem vendas no recorte.'));
  }
  const go=sel=>{const el=$(sel);if(el)el.scrollIntoView({behavior:'smooth',block:'start'});};
  function sortKey(t){const c=cellVal(t);if(c)return c.v;const k=key(t);return k||String(t).toLowerCase();}
  function applySort(){p.querySelectorAll('.vr-box[data-id]').forEach(b=>{const st=SORT[b.dataset.id],t=b.querySelector('table');if(!t)return;
    t.querySelectorAll('th').forEach((th,i)=>{th.classList.toggle('asc',!!st&&st.i===i&&st.d>0);th.classList.toggle('desc',!!st&&st.i===i&&st.d<0);th.title='Clique para ordenar';});
    if(!st)return;const tb=t.tBodies[0],rows=[...tb.rows].filter(r=>r.cells.length>1);
    rows.sort((a,c)=>{const x=sortKey(a.cells[st.i].textContent.trim()),y=sortKey(c.cells[st.i].textContent.trim());return (x>y?1:x<y?-1:0)*st.d;}).forEach(r=>tb.appendChild(r));});}
  function ficha(id){const r=D.find(x=>String(x.lead_id)===String(id));if(!r)return;
    const f=[['Nº',r.numero],['Lead',r.lead_id],['Etapa',r.etapa],['Empreendimento',r.produto],['Corretor',r.responsavel],['Equipe / imobiliária',r.equipe],['Origem',r.origem],['Finalidade',r.finalidade],
      ['Valor de negócio',brl(val(r))],['Renda informada',r.valor_renda?brl(+r.valor_renda):'—'],['Faixa de valor',fxOf(r)],['Cadastro',r.cadastro],['Última atualização',r.ultima_atualizacao],['Dias desde o cadastro',r.dias_cadastro],['Tags',(r.tags_list||[]).join(', ')||'—']];
    const b=[['produto','este empreendimento',r.produto],['responsavel','este corretor',r.responsavel],['equipe','esta equipe',r.equipe],['origem','esta origem',r.origem]];
    const d=document.createElement('div');d.className='vr-fi';
    d.innerHTML=`<div role="dialog" aria-label="Ficha"><div class="vr-hd"><h2 style="font-size:18px">${esc(r.nome)}</h2><button type="button" class="vr-x" data-fc>✕ Fechar</button></div><dl>${f.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v==null||v===''?'—':v)}</dd>`).join('')}</dl>
<div class="vr-fb">${b.filter(x=>x[2]).map(([k,l,v])=>`<button type="button" class="vr-xb" data-ff="${k}" data-fv="${esc(v)}">Filtrar por ${l}</button>`).join('')}</div></div>`;
    d.addEventListener('click',e=>{e.stopPropagation();const ff=e.target.closest('[data-ff]');if(ff){setSel(ff.dataset.ff,ff.dataset.fv);d.remove();render();go('.vr-k');return;}
      if(e.target===d||e.target.closest('[data-fc]'))d.remove();});
    p.appendChild(d);}
  function act(a){
    if(a==='limpar'){if(F.some(([k])=>on(k))||Q||LM!=='vendas'){clr();Q='';LM='vendas';const i=$('.vr-busca');if(i)i.value='';render();}else go('.vr-list');}
    else if(a==='valor'){LM='vendas';SORT.lista={i:6,d:-1};render();go('.vr-list');}
    else if(a==='ticket')go('.vr-list');
    else if(a==='mes'){SEL.mv=SEL.mv.length===1&&SEL.mv[0]===mesAtual?[]:[mesAtual];render();}
    else if(a==='contr'){LM=LM==='contr'?'vendas':'contr';delete SORT.lista;render();if(LM==='contr')go('.vr-list');}
    else if(a==='conv'){SORT.emp={i:4,d:-1};render();go('.vr-emp');}}
  p.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-act],[data-lg]')){e.preventDefault();e.target.click();}});
  p.addEventListener('click',e=>{
    if(e.target.closest('.vr-fi'))return;
    const g=e.target.closest('.vr-hit,tr[data-fk]');if(g){const k=g.dataset.fk,v=g.dataset.fv;tog(k,v);render();return;}
    const tr=e.target.closest('tr[data-lead]');if(tr){ficha(tr.dataset.lead);return;}
    const c=e.target.closest('[data-act]');if(c){act(c.dataset.act);return;}
    const lg=e.target.closest('[data-lg]');if(lg){const a=lg.dataset.lg;if(a==='vendas'||a==='contr'){LM=a;delete SORT.lista;render();go('.vr-list');}else{HIDE.has(a)?HIDE.delete(a):HIDE.add(a);render();}return;}
    const th=e.target.closest('.vr-box[data-id] th');if(th){const id=th.closest('.vr-box').dataset.id,i=th.cellIndex,st=SORT[id];
      SORT[id]=st&&st.i===i?{i,d:-st.d}:{i,d:th.classList.contains('n')?-1:1};applySort();}
  });
  function render(){
    fillSel();
    const q=Q.toLowerCase();
    const R=D.filter(r=>pass(r)&&(!q||[r.nome,r.numero,r.produto,r.responsavel,r.equipe].join(' ').toLowerCase().includes(q)));
    const V=R.filter(isV), tot=V.reduce((a,r)=>a+val(r),0);
    const emc=R.filter(r=>CONTR.includes(r.etapa)&&!isV(r)).length, noMes=V.filter(r=>mv(r)===mesAtual).length;
    const anyF=F.some(([k])=>on(k))||Q||LM!=='vendas';
    $('.vr-k').innerHTML=[['Vendas realizadas',nf(V.length),'limpar',anyF?'Clique para limpar os filtros e ver todas as vendas':'Clique para ir à lista das vendas',false],
      ['Valor total vendido',brl(tot),'valor','Clique para ver as vendas da maior para a menor',false],
      ['Ticket médio',brl(V.length?tot/V.length:0),'ticket','Clique para ver a distribuição por faixa de valor',false],
      ['Vendas em '+mb(mesAtual),nf(noMes),'mes','Clique para filtrar só o mês atual (de novo para tirar)',SEL.mv.length===1&&SEL.mv[0]===mesAtual],
      ['Em contrato (a finalizar)',nf(emc),'contr','Clique para listar os contratos em andamento (de novo para voltar às vendas)',LM==='contr'],
      ['Conversão (vendas / cadastros)',pc(V.length,R.length),'conv','Clique para ver a conversão por empreendimento',false]]
      .map(([l,v,a,t,on])=>`<div data-act="${a}" class="${on?'on':''}" title="${t}" role="button" tabindex="0"><span>${l}</span><b>${v}</b></div>`).join('');
    /* todos os empreendimentos do painel, mesmo sem venda (ignora o filtro de empreendimento para listar todos) */
    const RE=D.filter(r=>pass(r,'produto')&&(!q||[r.nome,r.numero,r.produto,r.responsavel,r.equipe].join(' ').toLowerCase().includes(q)));
    const E={}; opts(r=>r.produto).forEach(k=>E[k]={c:0,n:0,v:0,k:0});
    RE.forEach(r=>{const o=E[r.produto||NI]; o.c++; if(isV(r)){o.n++;o.v+=val(r);} else if(CONTR.includes(r.etapa)) o.k++;});
    const EV=Object.values(E).reduce((a,o)=>a+o.n,0);
    $('.vr-emp').innerHTML=`<h3>Todos os empreendimentos (${Object.keys(E).length}) — clique para filtrar${exBtns}</h3><table><thead><tr><th>Empreendimento</th><th class="n">Cadastros</th><th class="n">Vendas</th><th class="n">% das vendas</th><th class="n">Conversão</th><th class="n">Em contrato</th><th class="n">Valor vendido</th><th class="n">Ticket médio</th></tr></thead><tbody>`+
      Object.entries(E).sort((a,b)=>b[1].n-a[1].n||b[1].c-a[1].c).map(([k,o])=>`<tr class="pick${o.n?'':' z'}${isSel('produto',k)?' sel':''}" data-fk="produto" data-fv="${esc(k)}" title="Clique para filtrar a aba por ${esc(k)}"><td>${esc(k)}</td><td class="n">${nf(o.c)}</td><td class="n">${nf(o.n)}</td><td class="n">${pc(o.n,EV)}</td><td class="n">${pc(o.n,o.c)}</td><td class="n">${nf(o.k)}</td><td class="n">${brl(o.v)}</td><td class="n">${brl(o.n?o.v/o.n:0)}</td></tr>`).join('')+'</tbody></table>';
    $('.vr-emp').dataset.id='emp';
    const meses=grp(V,mv).sort((a,b)=>b[0].localeCompare(a[0]));
    $('.vr-g').innerHTML=tbl('Por mês da venda',meses,'Mês',V.length,'mv')+tbl('Por equipe / imobiliária',byN(grp(V,r=>r.equipe)),'Equipe',V.length,'equipe')+
      tbl('Por corretor',byN(grp(V,r=>r.responsavel)),'Corretor',V.length,'responsavel')+tbl('Por origem',byN(grp(V,r=>r.origem)),'Origem',V.length,'origem');
    const LC=LM==='contr', L=(LC?R.filter(r=>CONTR.includes(r.etapa)&&!isV(r)):V).slice().sort((a,b)=>key(b.ultima_atualizacao).localeCompare(key(a.ultima_atualizacao)));
    $('.vr-list').dataset.id='lista';
    $('.vr-list').innerHTML=`<h3>${LC?'Contratos em andamento':'Lista das vendas'} (${nf(L.length)})${LC?' <button type="button" class="vr-xb" data-act="contr">← Voltar às vendas</button>':''}${exBtns}</h3><table><thead><tr><th>Nº</th><th>Cliente</th>${LC||SALE.size>1?'<th>Etapa</th>':''}<th>Empreendimento</th><th>Corretor</th><th>Equipe</th><th>Origem</th><th class="n">Valor</th><th>Cadastro</th><th>Última atualização</th></tr></thead><tbody>`+
      (L.map(r=>`<tr class="pick" data-lead="${esc(r.lead_id)}" title="Clique para abrir a ficha"><td>${esc(r.numero)}</td><td>${esc(r.nome)}</td>${LC||SALE.size>1?`<td>${esc(r.etapa)}</td>`:''}<td>${esc(r.produto)}</td><td>${esc(r.responsavel)}</td><td>${esc(r.equipe)}</td><td>${esc(r.origem)}</td><td class="n">${brl(val(r))}</td><td>${esc(r.cadastro)}</td><td>${esc(r.ultima_atualizacao)}</td></tr>`).join('')||`<tr><td colspan="${LC||SALE.size>1?10:9}">Nenhum cadastro no recorte.</td></tr>`)+'</tbody></table>';
    charts(V,R,E,EV);
    $('.vr-pad').hidden=!Object.values(CT).some(v=>v&&v!=='pad');
    applySort();
  }
  /* ===== busca dentro das combobox (14/11/2026) ===== */
  const nrm=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function filtMs(ms){const q=nrm(ms.querySelector('.vr-q').value);let n=0;
    ms.querySelectorAll('.vr-mol label').forEach(l=>{const ok=!q||nrm(l.querySelector('span').textContent).includes(q);l.style.display=ok?'':'none';if(!ok)l.classList.remove('hi');if(ok)n++;});
    const z=ms.querySelector('.vr-none');if(z)z.style.display=n?'none':'block';}
  p.querySelector('.vr-f').addEventListener('input',e=>{const t=e.target;if(t.matches('.vr-q'))filtMs(t.closest('.vr-ms'));});
  /* abre/fecha no próprio clique (síncrono) para o cursor já estar na pesquisa quando a pessoa começar a digitar */
  p.querySelector('.vr-f').addEventListener('click',e=>{const sm=e.target.closest('.vr-ms>summary');if(!sm)return;e.preventDefault();
    const d=sm.parentElement,op=!d.open;p.querySelectorAll('.vr-ms[open]').forEach(x=>{if(x!==d)x.open=false;});d.open=op;
    if(op){const mo=d.querySelector('.vr-mo');mo.classList.remove('vr-r');if(mo.getBoundingClientRect().right>innerWidth-8)mo.classList.add('vr-r');const q=d.querySelector('.vr-q');q.value='';filtMs(d);q.focus();}});
  p.querySelector('.vr-f').addEventListener('keydown',e=>{const t=e.target;if(!t.matches('.vr-q'))return;const d=t.closest('.vr-ms');
    if(e.key==='Escape'){e.stopPropagation();e.preventDefault();d.open=false;d.querySelector('summary').focus();return;}
    const vis=[...d.querySelectorAll('.vr-mol label')].filter(l=>l.style.display!=='none');let i=vis.findIndex(l=>l.classList.contains('hi'));
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!vis.length)return;if(i>=0)vis[i].classList.remove('hi');
      i=e.key==='ArrowDown'?Math.min(vis.length-1,i+1):Math.max(0,i-1);vis[i].classList.add('hi');vis[i].scrollIntoView({block:'nearest'});}
    else if(e.key==='Enter'){e.preventDefault();const l=vis[i>=0?i:0];if(l){l.classList.add('hi');tog(d.dataset.k,l.querySelector('input').value);render();}}});
  p.querySelector('.vr-f').addEventListener('change',e=>{const t=e.target;
    if(t.matches('[data-crit]')){CR=CRITS.find(x=>x[0]===t.value)||CRITS[0];SALE=new Set(CR[3]);try{localStorage.setItem('vrCrit',CR[0]);}catch(_){}render();return;}
    if(t.matches('.vr-ms input[type=checkbox]')){tog(t.closest('.vr-ms').dataset.k,t.value);render();}});
  p.querySelector('.vr-f').addEventListener('click',e=>{const b=e.target.closest('[data-ms]');if(!b)return;e.preventDefault();const ms=b.closest('.vr-ms'),k=ms.dataset.k;if(b.dataset.ms==='all'){const vis=[...ms.querySelectorAll('.vr-mol label')].filter(l=>l.style.display!=='none').map(l=>l.querySelector('input').value);SEL[k]=[...new Set(SEL[k].concat(vis))];}else SEL[k]=[];render();});
  document.addEventListener('click',e=>{p.querySelectorAll('.vr-ms[open]').forEach(m=>{if(!m.contains(e.target))m.open=false;});});
  try{const c=CRITS.find(x=>x[0]===localStorage.getItem('vrCrit'));if(c){CR=c;SALE=new Set(c[3]);}}catch(_){}
  $('.vr-busca').oninput=e=>{Q=e.target.value;render();};
  $('.vr-cl').onclick=()=>{clr();Q='';$('.vr-busca').value='';render();};
  p.addEventListener('change',e=>{const t=e.target;if(t.matches('.vr-ct')){CT[t.dataset.c]=t.value;render();}});
  $('.vr-pad').onclick=()=>{Object.keys(CT).forEach(k=>delete CT[k]);render();};
  render();
  const filtTxt=()=>{const a=['Venda = '+CR[2]].concat(F.filter(([k])=>on(k)).map(([k,l])=>l+': '+SEL[k].map(v=>/^\d{4}-\d\d$/.test(v)?mb(v):v).join(', ')));if(Q)a.push('Busca: '+Q);return a.length?a.join(' · '):'nenhum';};
  /* lê uma tabela da tela: título, cabeçalho, linhas, colunas numéricas */
  function grab(box){const t=box.querySelector('table'),h3=box.querySelector('h3');
    const ttl=(h3?h3.firstChild.textContent:'Tabela').replace(/ — clique para filtrar/,'').trim();
    const ths=[...t.querySelectorAll('thead th')], hd=ths.map(x=>x.textContent.trim()), num=ths.map(x=>x.classList.contains('n'));
    const rows=[...t.querySelectorAll('tbody tr')].filter(tr=>tr.cells.length===hd.length).map(tr=>[...tr.cells].map(c=>c.textContent.trim()));
    return {ttl,hd,num,rows};}
  function allTables(){const k=[...p.querySelectorAll('.vr-k div')].map(d=>[d.querySelector('span').textContent,d.querySelector('b').textContent]);
    return [{ttl:'Resumo',hd:['Indicador','Valor'],num:[false,true],rows:k}].concat([...p.querySelectorAll('.vr-box')].filter(b=>b.querySelector('table')).map(grab));}
  /* "R$ 1.234,56" / "12,3%" / "1.234" -> número + formato */
  function cellVal(s){s=String(s).replace(/ /g,' ').trim();let m;
    if((m=/^(-?)R\$ ?([\d.]+,\d{2})$/.exec(s)))return {v:+(m[1]+m[2].replace(/\./g,'').replace(',','.')),f:1};
    if((m=/^(-?[\d.]*\d(?:,\d+)?)%$/.exec(s)))return {v:+m[1].replace(/\./g,'').replace(',','.')/100,f:2};
    if(/^-?\d{1,3}(\.\d{3})*$/.test(s)||/^-?\d+$/.test(s))return {v:+s.replace(/\./g,''),f:0};
    return null;}
  const fname=(t,ext)=>'vendas_realizadas_'+t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')+'_'+EXTR.slice(0,10).split('/').reverse().join('-')+'.'+ext;
  function save(bytes,name,mime){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:mime}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);}
  /* --- ZIP (sem compressão) --- */
  const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
  const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
  function zip(files){const enc=new TextEncoder(),parts=[],cd=[];let off=0;
    const h16=(a,v)=>a.push(v&255,(v>>>8)&255),h32=(a,v)=>a.push(v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255);
    files.forEach(([n,s])=>{const nm=enc.encode(n),d=enc.encode(s),c=crc32(d),L=[];
      h32(L,0x04034b50);h16(L,20);h16(L,0x0800);h16(L,0);h16(L,0);h16(L,0x21);h32(L,c);h32(L,d.length);h32(L,d.length);h16(L,nm.length);h16(L,0);
      const C=[];h32(C,0x02014b50);h16(C,20);h16(C,20);h16(C,0x0800);h16(C,0);h16(C,0);h16(C,0x21);h32(C,c);h32(C,d.length);h32(C,d.length);h16(C,nm.length);h16(C,0);h16(C,0);h16(C,0);h16(C,0);h32(C,0);h32(C,off);
      parts.push(new Uint8Array(L),nm,d);cd.push(new Uint8Array(C),nm);off+=L.length+nm.length+d.length;});
    const cs=cd.reduce((a,u)=>a+u.length,0),E=[];h32(E,0x06054b50);h16(E,0);h16(E,0);h16(E,files.length);h16(E,files.length);h32(E,cs);h32(E,off);h16(E,0);
    const all=parts.concat(cd,[new Uint8Array(E)]),out=new Uint8Array(all.reduce((a,u)=>a+u.length,0));let o=0;all.forEach(u=>{out.set(u,o);o+=u.length;});return out;}
  /* --- XLSX --- */
  const xe=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
  const col=i=>{let s='';i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=(i-m-1)/26;}return s;};
  function sheetXml(T){let r=0;const row=cells=>{r++;return `<row r="${r}">`+cells.map((c,i)=>c==null?'':c.n!=null?`<c r="${col(i)}${r}" s="${c.s}"><v>${c.n}</v></c>`:`<c r="${col(i)}${r}" t="inlineStr" s="${c.s||0}"><is><t xml:space="preserve">${xe(c.t)}</t></is></c>`).join('')+'</row>';};
    let x=row([{t:T.ttl+' — Vendas Realizadas',s:5}])+row([{t:'Dados do Imobmeet até '+EXTR+' · Filtros: '+filtTxt(),s:0}])+row([]);
    x+=row(T.hd.map(h=>({t:h,s:4})));
    T.rows.forEach(rw=>{x+=row(rw.map((v,i)=>{const c=T.num[i]?cellVal(v):null;return c?{n:c.v,s:c.f===1?1:c.f===2?2:3}:{t:v,s:0};}));});
    const w=T.hd.map((h,i)=>Math.min(60,Math.max(h.length,...T.rows.map(rw=>String(rw[i]).length))+2));
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${w.map((v,i)=>`<col min="${i+1}" max="${i+1}" width="${v}" customWidth="1"/>`).join('')}</cols><sheetData>${x}</sheetData></worksheet>`;}
  function xlsx(TS,name){const used=new Set();const nm=TS.map(T=>{let s=T.ttl.replace(/[\[\]:*?\/\\]/g,' ').replace(/\s*\(\d[\d.]*\)\s*$/,'').slice(0,31).trim()||'Tabela',b=s,i=2;while(used.has(s.toLowerCase()))s=b.slice(0,28)+' '+i++;used.add(s.toLowerCase());return s;});
    const H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const ct=H+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${TS.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`;
    const rels=H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    const wb=H+`<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${nm.map((n,i)=>`<sheet name="${xe(n)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`;
    const wr=H+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${TS.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${TS.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
    const st=H+'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;R$&quot;\\ #,##0.00"/><numFmt numFmtId="165" formatCode="0.0%"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF1F3A68"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F3A68"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6"><xf/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf numFmtId="3" applyNumberFormat="1"/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf fontId="2" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    save(zip([['[Content_Types].xml',ct],['_rels/.rels',rels],['xl/workbook.xml',wb],['xl/_rels/workbook.xml.rels',wr],['xl/styles.xml',st]].concat(TS.map((T,i)=>['xl/worksheets/sheet'+(i+1)+'.xml',sheetXml(T)]))),name,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');}
  /* --- PDF (A4 paisagem, Helvetica WinAnsi) --- */
  const W1252={0x20AC:128,0x201A:130,0x0192:131,0x201E:132,0x2026:133,0x2020:134,0x2021:135,0x02C6:136,0x2030:137,0x0160:138,0x2039:139,0x0152:140,0x017D:142,0x2018:145,0x2019:146,0x201C:147,0x201D:148,0x2022:149,0x2013:150,0x2014:151,0x02DC:152,0x2122:153,0x0161:154,0x203A:155,0x0153:156,0x017E:158,0x0178:159};
  const pdfStr=s=>[...String(s).replace(/ /g,' ')].map(ch=>{let c=ch.charCodeAt(0);c=c<256?c:(W1252[c]||63);const b=String.fromCharCode(c);return b==='('||b===')'||b==='\\'?'\\'+b:b;}).join('');
  const cw=ch=>(ch===' '?.278:/[il.,:;'|!]/.test(ch)?.278:/[ftrj()\[\]\/-]/.test(ch)?.333:/[mM]/.test(ch)?.833:/[wW]/.test(ch)?.9:/[A-ZÀ-Ý]/.test(ch)?.722:.556)*1.04;
  const tw=(s,sz)=>[...String(s)].reduce((a,c)=>a+cw(c),0)*sz;
  const fit=(s,w,sz)=>{s=String(s).replace(/ /g,' ');if(tw(s,sz)<=w)return s;while(s.length>1&&tw(s+'…',sz)>w)s=s.slice(0,-1);return s+'…';};
  function pdf(TS,name){const PW=842,PH=595,M=30,FS=8,RH=13,pages=[];
    const sub='Dados do Imobmeet até '+EXTR+'  ·  Filtros: '+filtTxt();
    TS.forEach(T=>{const nat=T.hd.map((h,i)=>Math.max(tw(h,FS)+10,...T.rows.slice(0,400).map(r=>tw(r[i],FS)+10)));
      const tot=nat.reduce((a,b)=>a+b,0),avail=PW-2*M;let w=nat.slice();
      if(tot>avail){const cap=avail/T.hd.length,small=nat.filter(x=>x<=cap).reduce((a,b)=>a+b,0),big=nat.filter(x=>x>cap).reduce((a,b)=>a+b,0);w=nat.map(x=>x<=cap?x:x*(avail-small)/big);}
      let i=0,first=true;
      do{let o='',y=PH-M;
        o+=`BT /F2 13 Tf 0.122 0.227 0.408 rg ${M} ${y-10} Td (${pdfStr(T.ttl+(first?'':' (continuação)'))}) Tj ET\n`;y-=24;
        o+=`BT /F1 8 Tf 0.36 0.39 0.46 rg ${M} ${y} Td (${pdfStr(fit(sub,PW-2*M,8))}) Tj ET\n`;y-=14;
        o+=`0.122 0.227 0.408 rg ${M} ${y-RH+3} ${PW-2*M} ${RH} re f\n`;let x=M;
        T.hd.forEach((h,j)=>{const s=fit(h,w[j]-8,FS),tx=T.num[j]?x+w[j]-4-tw(s,FS):x+4;o+=`BT /F2 ${FS} Tf 1 1 1 rg ${tx.toFixed(1)} ${y-RH+7} Td (${pdfStr(s)}) Tj ET\n`;x+=w[j];});y-=RH;
        if(!T.rows.length)o+=`BT /F1 ${FS} Tf 0 0 0 rg ${M+4} ${y-RH+7} Td (${pdfStr('Nenhuma venda no recorte.')}) Tj ET\n`;
        let n=0;
        while(i<T.rows.length&&y-RH>M+14){const r=T.rows[i];if(n%2)o+=`0.965 0.969 0.98 rg ${M} ${y-RH+3} ${PW-2*M} ${RH} re f\n`;
          x=M;r.forEach((v,j)=>{const s=fit(v,w[j]-8,FS),tx=T.num[j]?x+w[j]-4-tw(s,FS):x+4;o+=`BT /F1 ${FS} Tf 0.11 0.137 0.2 rg ${tx.toFixed(1)} ${y-RH+7} Td (${pdfStr(s)}) Tj ET\n`;x+=w[j];});
          y-=RH;i++;n++;}
        pages.push(o);first=false;}while(i<T.rows.length);});
    const objs=[],add=s=>{objs.push(s);return objs.length;};
    const f1=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),f2=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const pagesId=add('');const kids=[];
    pages.forEach((o,k)=>{o+=`BT /F1 7 Tf 0.5 0.5 0.5 rg ${M} 16 Td (${pdfStr('Nexo Gestão Imobiliária · Funil de Venda · Vendas Realizadas')}) Tj ET\nBT /F1 7 Tf 0.5 0.5 0.5 rg ${PW-M-60} 16 Td (${pdfStr('Página '+(k+1)+' de '+pages.length)}) Tj ET\n`;
      const c=add(`<< /Length ${o.length} >>\nstream\n${o}endstream`);kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`));});
    objs[pagesId-1]=`<< /Type /Pages /Kids [${kids.map(k=>k+' 0 R').join(' ')}] /Count ${kids.length} >>`;
    const cat=add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`),info=add(`<< /Title (${pdfStr('Vendas Realizadas')}) /Producer (Nexo) >>`);
    let s='%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';const off=[];objs.forEach((o,k)=>{off.push(s.length);s+=`${k+1} 0 obj\n${o}\nendobj\n`;});
    const xr=s.length;s+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+off.map(v=>String(v).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${objs.length+1} /Root ${cat} 0 R /Info ${info} 0 R >>\nstartxref\n${xr}\n%%EOF`;
    const u=new Uint8Array(s.length);for(let k=0;k<s.length;k++)u[k]=s.charCodeAt(k)&255;save(u,name,'application/pdf');}
  p.addEventListener('click',e=>{const b=e.target.closest('[data-x]');if(!b)return;e.stopPropagation();
    const box=b.closest('.vr-box');const TS=box?[grab(box)]:allTables();const t=box?TS[0].ttl:'todas_as_tabelas';
    (b.dataset.x==='pdf'?pdf:xlsx)(TS,fname(t,b.dataset.x));});

  /* 13/11/2026: a aba abre no lugar do conteúdo das outras abas, abaixo do cabeçalho do painel (que continua visível).
     _4: no lugar de #sheet (logo abaixo da barra de abas); funilvendas/_2: no lugar de #panels; _3: no lugar das seções do <main>. */
  const sheet=document.getElementById('sheet'), panels=document.getElementById('panels'), main=document.querySelector('main');
  let HOST=null, HID=[];
  if(sheet){HOST=sheet;HID=[sheet];}
  else if(panels){HOST=panels;HID=[panels];const fb=document.getElementById('fbar');if(fb&&getComputedStyle(fb).position!=='fixed')HID.push(fb);}
  else if(main&&main.firstElementChild){HOST=main.firstElementChild;HID=[...main.children];}
  if(HOST){HOST.parentNode.insertBefore(p,HOST);p.classList.add('vr-inflow');}
  let btn=null, prevSel=[];
  const close=()=>{if(!p.classList.contains('on'))return;p.classList.remove('on');HID.forEach(e=>e.style.display='');document.documentElement.style.overflow='';
    if(btn)btn.setAttribute('aria-selected','false');prevSel.forEach(b=>{if(document.contains(b))b.setAttribute('aria-selected','true');});prevSel=[];};
  const open=()=>{const was=p.classList.contains('on');p.classList.add('on');
    if(HOST){HID.forEach(e=>e.style.display='none');}else document.documentElement.style.overflow='hidden';
    render();
    if(!was&&btn){const n=btn.parentElement;prevSel=[...n.querySelectorAll('[aria-selected="true"]')].filter(b=>b!==btn);prevSel.forEach(b=>b.setAttribute('aria-selected','false'));btn.setAttribute('aria-selected','true');}
    if(sheet){const t=document.getElementById('tabs'),hd=document.querySelector('header');const y=t.getBoundingClientRect().top+scrollY-(hd?hd.offsetHeight:0);if(scrollY>y)window.scrollTo(0,y);}
    else window.scrollTo(0,0);};
  $('.vr-x').onclick=close;
  let rz;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(p.classList.contains('on'))render();},200);});
  document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const dd=p.querySelector('.vr-ms[open]');if(dd){dd.open=false;return;}const fi=p.querySelector('.vr-fi');if(fi)fi.remove();else close();});
  const nav=document.getElementById('tabsIn')||document.getElementById('tabs')||document.querySelector('nav');
  if(!nav) return;
  const mount=()=>{
    if(nav.querySelector('[data-vr]')) return;
    const ref=nav.firstElementChild, a=ref&&ref.tagName==='A';
    btn=document.createElement(a?'a':'button');
    if(a) btn.href='#vendas-realizadas'; else btn.type='button';
    if(ref&&ref.className) btn.className=ref.className;
    btn.setAttribute('role','tab'); btn.setAttribute('aria-selected',String(p.classList.contains('on'))); btn.dataset.vr='1';
    /* se as outras abas têm ícone + rótulo (menu lateral do _2), repete a mesma estrutura */
    const ic=ref&&ref.querySelector('svg'), tl=ref&&ref.querySelector('.tl');
    if(ic&&tl){btn.title='Vendas Realizadas';btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16"/><path d="M6 16v-4"/><path d="M11 16V8"/><path d="M16 16v-6"/><path d="M5 9l5-4 4 3 5-4"/></svg><span class="tl">Vendas Realizadas</span>';}
    else btn.textContent='Vendas Realizadas';
    btn.onclick=e=>{e.preventDefault();e.stopPropagation();open();};
    nav.appendChild(btn);
  };
  nav.addEventListener('click',e=>{if(!e.target.closest('[data-vr]'))close();});
  mount(); new MutationObserver(mount).observe(nav,{childList:true});
  /* tema "Vendas Realizadas": no funilvendas/_2 entra no seletor de tema existente; no _3/_4 ganha um seletor no cabeçalho */
  (function tema(){
    const KEY='nexoVendaTema', root=document.documentElement;
    const sel=document.getElementById('fTema');
    if(sel&&typeof THEMES!=='undefined'){
      if(!THEMES.some(t=>t.id==='vendas'))THEMES.push({id:'vendas',label:'Vendas Realizadas'});
      if(!sel.querySelector('option[value="vendas"]')){const o=document.createElement('option');o.value='vendas';o.textContent='Vendas Realizadas';sel.appendChild(o);}
      let saved='';try{saved=localStorage.getItem(KEY)||'';}catch(_){}
      if(saved==='vendas'){sel.value='vendas';if(typeof applyTheme==='function')applyTheme('vendas');}
      return;}
    /* _3: as cores das fases ficam fixas no JS (FASES) — no tema Vendas troca para a paleta da aba e redesenha */
    if(root.dataset.theme==='vendas'&&typeof FASES!=='undefined'&&typeof FASE_COR!=='undefined'&&typeof window.render==='function'&&!document.getElementById('sheet')){
      const PV={Entrada:'#a8b3c7',Atendimento:'#e0a030',Negociação:'#3d6fb0',Contrato:'#7a8aa6',Vendido:'#1f3a68',Perdido:'#e4572e'};
      FASES.forEach(x=>{if(PV[x.f]){x.c=PV[x.f];FASE_COR[x.f]=PV[x.f];}});try{window.render();}catch(_){}}
    const hdr=document.querySelector('header .fbar')||document.querySelector('header.top');if(!hdr)return;
    const w=document.createElement('label');w.className='vr-tema';
    w.innerHTML='Tema <select aria-label="Tema do painel"><option value="">Padrão</option><option value="vendas">Vendas Realizadas</option></select>';
    const s=w.querySelector('select');s.value=root.dataset.theme==='vendas'?'vendas':'';
    s.onchange=()=>{try{s.value?localStorage.setItem(KEY,'vendas'):localStorage.removeItem(KEY);}catch(_){}
      /* _3/_4 leem as cores na montagem: recarrega para redesenhar tudo (filtros do _4 ficam na URL) */
      location.reload();};
    const q=hdr.querySelector('input#q'), hint=hdr.querySelector('.hint');
    if(q)hdr.insertBefore(w,q.previousElementSibling&&q.previousElementSibling.tagName==='LABEL'?q.previousElementSibling:q);
    else if(hint)hdr.insertBefore(w,hint);else hdr.appendChild(w);
  })();
  if(location.hash==='#vendas-realizadas') open();
})();
