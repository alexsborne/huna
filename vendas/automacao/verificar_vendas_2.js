// Conferência do funilvendas_2.html (base multi-produto, dados/rows_vendas_2.json).
// Uso: node automacao/verificar_vendas_2.js <BASE>   — sai com 1 se achar [FALHA].
const fs = require('fs'), path = require('path');
const BASE = process.argv[2] || '.';
const rows = JSON.parse(fs.readFileSync(path.join(BASE, 'dados/rows_vendas_2.json'), 'utf8'));
const ESPERADOS = ['85 VILLAGIO SIENA', '97 VILLAGIO SIENA ( LOTES BRDU )', '90 VILLAGIO VENETO', '108 FAZENDA VILLAGIO TEXAS',
  '94 RESERVA DO PARQUE II', '93 RESERVA DO PARQUE I', '25 VERONA II', '26 VERONA II', '27 VERONA I'];
let falhas = 0;
const ok = m => console.log('[ok]    ' + m), bad = m => { falhas++; console.log('[FALHA] ' + m); };
const N = rows.length;
console.log('Total de cadastros (dados/rows_vendas_2.json): ' + N);

// 1) total coletado == total anunciado pelo Imobmeet na última extração multi
const log = fs.readFileSync(path.join(BASE, 'automacao/log_vendas_2.txt'), 'utf8').split('\n');
const anun = log.filter(l => l.includes('total anunciado:')).pop();
const nAnun = anun ? +anun.match(/total anunciado: (\d+)/)[1] : NaN;
nAnun === N ? ok(`total coletado = anunciado pelo Imobmeet (${N})`) : bad(`coletado ${N} x anunciado ${nAnun}`);

// 2) lead_id único
const ids = new Set(rows.map(r => r.lead_id));
ids.size === N ? ok('nenhum lead_id duplicado') : bad(`${N - ids.size} lead_id duplicado(s)`);

// 3) produtos: desde 05/10/2026 a base é o Funil de Venda inteiro (sem filtro de produto);
// os 9 produtos de antes só viram aviso se sumirem
const porProd = {};
rows.forEach(r => { const p = r.produto || '(vazio)'; porProd[p] = (porProd[p] || 0) + 1; });
const PRODS = Object.keys(porProd).sort((a, b) => porProd[b] - porProd[a]);
ok(`${PRODS.length} produto(s) distintos na base`);
ESPERADOS.filter(p => !porProd[p]).forEach(p => console.log('[aviso] produto sem cadastro no Funil de Venda: ' + p));

// 4) soma por dimensão == total
for (const k of ['produto', 'etapa', 'responsavel', 'equipe']) {
  const c = {}; rows.forEach(r => { const v = r[k] || '(vazio)'; c[v] = (c[v] || 0) + 1; });
  const s = Object.values(c).reduce((a, b) => a + b, 0);
  s === N ? ok(`soma por "${k}" = ${s} (bate com o total)`) : bad(`soma por "${k}" = ${s} ≠ ${N}`);
}

// 5) tags e valores
const tagBad = rows.filter(r => r.n_tags !== r.tags_list.length).length;
tagBad ? bad(`${tagBad} linha(s) com n_tags ≠ tags_list`) : ok(`n_tags bate com tags_list (soma = ${rows.reduce((a, r) => a + r.tags_list.length, 0)})`);
const vBad = rows.filter(r => !(typeof r.valor_negocio === 'number' && isFinite(r.valor_negocio) && r.valor_negocio >= 0)
                            || !(typeof r.valor_renda === 'number' && isFinite(r.valor_renda) && r.valor_renda >= 0)).length;
vBad ? bad(`${vBad} linha(s) com valor_negocio/valor_renda inválido`) : ok('valor_negocio e valor_renda numéricos e ≥ 0 em todas as linhas');
const soma = rs => Math.round(rs.reduce((a, r) => a + r.valor_negocio, 0) * 100) / 100;
const tot = soma(rows), somaProd = Math.round(PRODS.reduce((a, p) => a + soma(rows.filter(r => (r.produto || '(vazio)') === p)), 0) * 100) / 100;
tot === somaProd ? ok(`valor de negócio: soma por produto = total (R$ ${tot.toLocaleString('pt-BR')})`) : bad(`valor: por produto ${somaProd} ≠ total ${tot}`);

// 6) HTML final: DATA embutido == json, sintaxe dos <script>
const html = fs.readFileSync(path.join(BASE, 'funilvendas_2.html'), 'utf8');
const m = html.match(/const DATA = (\[.*?\]);\s*\r?\n\s*const CATMAP/s);
if (!m) bad('const DATA não encontrado no HTML');
else {
  const D = JSON.parse(m[1]);
  D.length === N && soma(D) === tot ? ok(`HTML: DATA embutido = ${D.length} cadastros, mesmo valor total`) : bad(`HTML: ${D.length} cadastros / R$ ${soma(D)}`);
}
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
let sErr = 0; scripts.forEach((s, i) => { try { new Function(s[1]); } catch (e) { sErr++; bad(`script ${i}: ${e.message}`); } });
if (!sErr) ok(`sintaxe ok nos ${scripts.length} blocos <script>`);

// informativo: quadro por produto e Siena x funilvendas.html
console.log('\nPor produto (cadastros · valor de negócio):');
PRODS.forEach(p => console.log(`  ${p}: ${porProd[p] || 0} · R$ ${soma(rows.filter(r => (r.produto || '(vazio)') === p)).toLocaleString('pt-BR')}`));
try {
  const siena = JSON.parse(fs.readFileSync(path.join(BASE, 'dados/rows_vendas.json'), 'utf8')).length;
  const s2 = (porProd[ESPERADOS[0]] || 0) + (porProd[ESPERADOS[1]] || 0);
  console.log(`Siena (85+97) aqui: ${s2} · em rows_vendas.json (funilvendas.html): ${siena}` + (s2 === siena ? '' : ' (diferença = movimento no CRM entre as duas extrações)'));
} catch (e) {}
console.log(falhas ? `\nRESULTADO: ${falhas} falha(s).` : '\nRESULTADO: tudo bateu.');
process.exit(falhas ? 1 : 0);
