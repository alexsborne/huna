"""Gera ../index.html (landing page em glassmorphism). Uso: cd src && python build_index.py"""
svg = open('logo_nexo.svg', encoding='utf-8').read()
vb = svg.split('viewBox="')[1].split('"')[0]
inner = svg.split('-->', 1)[1].strip()
LOGO = '<svg class="logo" viewBox="%s" role="img" aria-label="Nexo Gestão Imobiliária">%s</svg>' % (vb, inner)
ic = lambda p: '<svg viewBox="0 0 24 24" aria-hidden="true">%s</svg>' % p
I1 = ic('<path d="M4 4h16v4H4zM6 8v12h12V8"/><path d="M10 13h4"/>')
I2 = ic('<path d="M3 20V9l5 4V9l5 4V6l8 5v9z"/><path d="M8 20v-4M13 20v-4"/>')
I3 = ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>')
I4 = ic('<path d="M3 4h18l-7 8v6l-4 2v-8z"/>')

T = r'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#141c47">
<meta name="robots" content="noindex,nofollow,noarchive,noimageindex">
<meta name="googlebot" content="noindex,nofollow">
<title>Nexo Gestão Imobiliária</title>
<style>
:root{--ink:#f4f6ff;--ink-2:#c5cdf3;--ink-3:#8f99cf}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;color:var(--ink);overflow-x:hidden;
  font-family:"Inter","Segoe UI Variable","Segoe UI",Roboto,-apple-system,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;
  background:radial-gradient(120% 90% at 15% 0%,#2a3fae 0%,#141c5a 70%) fixed;  /* fundo só em 2 tons de azul: #2a3fae e #141c5a */
  display:flex;flex-direction:column;align-items:center;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.orb{position:fixed;border-radius:50%;filter:blur(70px);opacity:.62;pointer-events:none;z-index:0;will-change:transform;animation:float 22s ease-in-out infinite}
.o1{width:46vmax;height:46vmax;left:-14vmax;top:-16vmax;background:#2a3fae}
.o2{width:38vmax;height:38vmax;right:-12vmax;top:8vh;background:#2a3fae;opacity:.42;animation-delay:-7s}
.o3{width:44vmax;height:44vmax;left:22vw;bottom:-26vmax;background:#141c5a;opacity:.55;animation-delay:-13s}
.o4{width:26vmax;height:26vmax;right:14vw;bottom:6vh;background:#2a3fae;opacity:.32;animation-delay:-3s}
@keyframes float{0%,100%{transform:translate(0,0) scale(1)}33%{transform:translate(4vw,3vh) scale(1.08)}66%{transform:translate(-3vw,5vh) scale(.94)}}
body::after{content:"";position:fixed;top:0;right:0;bottom:0;left:0;z-index:0;pointer-events:none;opacity:.06;mix-blend-mode:overlay;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
.glass{position:relative;isolation:isolate;overflow:hidden;
  background:linear-gradient(135deg,rgba(255,255,255,.20),rgba(255,255,255,.06));
  -webkit-backdrop-filter:blur(22px) saturate(1.8);backdrop-filter:blur(22px) saturate(1.8);
  border:1px solid rgba(255,255,255,.26);
  box-shadow:0 20px 50px -18px rgba(3,6,30,.65),inset 0 1px 0 rgba(255,255,255,.55),inset 0 -1px 0 rgba(255,255,255,.08)}
.glass::before{content:"";position:absolute;top:0;right:0;bottom:0;left:0;z-index:-1;pointer-events:none;
  background:linear-gradient(160deg,rgba(255,255,255,.30) 0%,rgba(255,255,255,.08) 28%,rgba(255,255,255,0) 52%)}
.glass::after{content:"";position:absolute;left:10%;right:10%;top:0;height:1px;pointer-events:none;background:linear-gradient(90deg,transparent,rgba(255,255,255,.9),transparent)}
.wrap{position:relative;z-index:1;width:100%;max-width:1040px;padding:clamp(20px,5vw,56px) clamp(14px,4vw,28px) 24px;display:flex;flex-direction:column;align-items:center;flex:1}
header.hero{width:100%;max-width:448px;text-align:center;border-radius:20px;padding:clamp(17px,2.8vw,28px) clamp(13px,2.8vw,25px);animation:rise .7s cubic-bezier(.2,.8,.2,1) both}
.logo{display:block;width:clamp(105px,20vw,147px);height:auto;margin:0 auto 10px;overflow:visible;filter:drop-shadow(0 4px 14px rgba(8,12,50,.55))}
header h1{margin:0;font-size:clamp(14px,2.4vw,19px);font-weight:760;letter-spacing:-.4px}
header p{margin:6px 0 0;font-size:clamp(9.5px,1.4vw,10.5px);color:var(--ink-2)}
.pill{display:inline-flex;align-items:center;gap:6px;margin-top:11px;padding:4px 10px;border-radius:999px;font-size:8.5px;color:var(--ink-2);
  background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22);box-shadow:inset 0 1px 0 rgba(255,255,255,.3)}
.pill i{width:5px;height:5px;border-radius:50%;background:#3ddc97;box-shadow:0 0 0 4px rgba(61,220,151,.22),0 0 12px #3ddc97}
main{width:100%;max-width:832px;margin-top:clamp(18px,3vw,30px);display:grid;gap:clamp(11px,2vw,18px);grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}
a.card{--x:50%;--y:0%;display:flex;flex-direction:column;gap:8px;border-radius:19px;padding:21px 19px 18px;text-decoration:none;color:var(--ink);
  transition:transform .25s cubic-bezier(.2,.8,.2,1),box-shadow .25s,border-color .25s;animation:rise .7s cubic-bezier(.2,.8,.2,1) both;-webkit-tap-highlight-color:transparent}
a.card:nth-child(1){animation-delay:.10s}a.card:nth-child(2){animation-delay:.20s}a.card:nth-child(3){animation-delay:.30s}a.card:nth-child(4){animation-delay:.40s}
a.card .sheen{position:absolute;top:0;right:0;bottom:0;left:0;z-index:-1;pointer-events:none;opacity:0;transition:opacity .25s;
  background:radial-gradient(260px circle at var(--x) var(--y),rgba(255,255,255,.30),transparent 62%)}
a.card:hover,a.card:focus-visible{transform:translateY(-6px);border-color:rgba(255,255,255,.5);outline:none;
  box-shadow:0 30px 60px -20px rgba(3,6,30,.8),0 0 0 1px rgba(255,255,255,.12),inset 0 1px 0 rgba(255,255,255,.7)}
a.card:hover .sheen,a.card:focus-visible .sheen{opacity:1}
a.card:active{transform:translateY(-2px)}
.ico{width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;margin-bottom:6px;
  background:linear-gradient(145deg,rgba(255,255,255,.38),rgba(255,255,255,.08));border:1px solid rgba(255,255,255,.35);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 8px 18px -8px rgba(0,0,0,.5)}
.ico svg{width:19px;height:19px;stroke:#fff;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
a.card:nth-child(1) .ico{box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 8px 22px -6px rgba(79,107,237,.9)}
a.card:nth-child(2) .ico{box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 8px 22px -6px rgba(242,114,75,.9)}
a.card:nth-child(3) .ico{box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 8px 22px -6px rgba(20,184,166,.9)}
a.card:nth-child(4) .ico{box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 8px 22px -6px rgba(168,85,247,.9)}
a.card .tt{font-size:14px;font-weight:740;letter-spacing:-.2px;line-height:1.25}
a.card .sb{font-size:11px;color:var(--ink-2);line-height:1.5}
a.card .go{margin-top:auto;padding-top:8px;font-size:10.5px;font-weight:700;color:#fff;display:inline-flex;align-items:center;gap:6px}
a.card .go b{display:inline-flex;width:21px;height:21px;border-radius:50%;align-items:center;justify-content:center;background:rgba(255,255,255,.18);
  border:1px solid rgba(255,255,255,.3);transition:transform .25s,background .25s}
a.card:hover .go b{transform:translateX(5px);background:rgba(255,255,255,.32)}
main{max-width:448px;grid-template-columns:1fr}
.outros{display:flex;flex-direction:column;gap:8px;border-radius:19px;padding:16px 19px 18px;animation:rise .7s cubic-bezier(.2,.8,.2,1) .2s both}
.outros label{font-size:11px;font-weight:700;color:var(--ink-2);letter-spacing:.2px}
.outros select{width:100%;font:inherit;font-size:12px;color:#fff;padding:10px 34px 10px 12px;border-radius:12px;cursor:pointer;
  -webkit-appearance:none;appearance:none;border:1px solid rgba(255,255,255,.3);
  background:rgba(255,255,255,.12) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23fff' stroke-width='1.8'/%3E%3C/svg%3E") no-repeat right 12px center;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.3);transition:border-color .25s,background-color .25s}
.outros select:hover,.outros select:focus-visible{border-color:rgba(255,255,255,.55);background-color:rgba(255,255,255,.2);outline:none}
.outros option{color:#141c47;background:#fff}
footer{position:relative;z-index:1;padding:22px 16px 26px;font-size:12px;color:var(--ink-3);text-align:center}
@keyframes rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
@media(max-width:600px){main{width:80%}}
@media(max-width:480px){a.card{padding:18px 16px 15px;border-radius:16px}.orb{filter:blur(50px)}}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.glass{background:rgba(30,42,110,.85)}}
</style>
</head>
<body>
<i class="orb o1"></i><i class="orb o2"></i><i class="orb o3"></i><i class="orb o4"></i>
<div class="wrap">
<header class="hero glass">
  @LOGO@
  <h1>Nexo Gestão Imobiliária</h1>
  <p>Painéis analíticos</p>
  <span class="pill"><i></i>CRM Imobmeet · atualizado diariamente</span>
</header>
<main>
  <a class="card glass" href="funilvendas.html#t=visao">
    <span class="sheen"></span><span class="ico">@I4@</span>
    <span class="tt">Funil de Vendas</span>
    <span class="sb">Painel clássico, todos os produtos: etapas, tempo por etapa, tags, perfil, equipes e pontos de atenção. Dados de 02/12/2026.</span>
    <span class="go">Abrir painel <b>→</b></span>
  </a>
  <div class="outros glass">
    <label for="outros">Outros painéis · abrem em nova aba</label>
    <select id="outros">
      <option value="" selected>Selecione um painel…</option>
      <option value="funilvendas_2.html">Funil de Vendas — todos os produtos</option>
      <option value="funilvendas_3.html">Funil de Vendas — página única (sem contatos)</option>
      <option value="funilvendas_4.html">Espelho do Funil de Vendas — análise completa</option>
      <option value="funilvendas_5.html">Funil de Vendas — visual executivo</option>
    </select>
  </div>
</main>
</div>
<footer>CRM Imobmeet — TAJ Empreendimentos e Participações S/A</footer>
<script>
document.querySelectorAll('a.card').forEach(function(c){
  c.addEventListener('pointermove',function(e){var r=c.getBoundingClientRect();c.style.setProperty('--x',(e.clientX-r.left)+'px');c.style.setProperty('--y',(e.clientY-r.top)+'px');});
});
var sel=document.getElementById('outros');
sel.addEventListener('change',function(){
  var u=sel.value;if(!u)return;
  var w=window.open(u,'_blank');if(w)w.opener=null;else location.href=u;
  sel.value='';
});
</script>
</body>
</html>
'''
html = T.replace('@LOGO@', LOGO).replace('@I1@', I1).replace('@I2@', I2).replace('@I3@', I3).replace('@I4@', I4)
open('../index.html', 'w', encoding='utf-8').write(html)
print('index.html', len(html) // 1024, 'KB')
