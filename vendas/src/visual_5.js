// funilvendas_5 — gráficos e tabelas "inteligentes" (só apresentação; nenhum valor é recalculado aqui)
(function () {
  var ex = function () { return document.documentElement.dataset.theme === 'exec'; };
  // tabelas: alinha números à direita, barra proporcional por coluna e destaque do maior valor
  var num = function (s) {
    s = (s || '').replace(/R\$|\s|%/g, ''); if (!/^-?[\d.]+(,\d+)?$/.test(s)) return NaN;
    return parseFloat(s.replace(/\./g, '').replace(',', '.'));
  };
  function tables() {
    if (!ex()) return;
    document.querySelectorAll('table').forEach(function (t) {
      var rows = t.tBodies[0] ? t.tBodies[0].rows : [];
      if (rows.length < 2 || rows.length > 2000) return; // shortcut: tabelas enormes (Base de Cadastros, ~6.700 linhas) ficam sem barras, por desempenho
      var cols = {};
      for (var r = 0; r < rows.length; r++) for (var c = 0; c < rows[r].cells.length; c++) {
        var td = rows[r].cells[c], v = num(td.textContent);
        (cols[c] = cols[c] || []).push([td, v]);
      }
      Object.keys(cols).forEach(function (c) {
        var a = cols[c], ok = a.filter(function (x) { return isFinite(x[1]); });
        if (c == 0 || ok.length < a.length * .8) return;
        var mx = Math.max.apply(null, ok.map(function (x) { return Math.abs(x[1]); }));
        ok.forEach(function (x) {
          x[0].classList.add('x5n', 'x5b');
          x[0].style.setProperty('--p', (mx ? Math.abs(x[1]) / mx * 100 : 0).toFixed(1) + '%');
          x[0].classList.toggle('x5top', mx > 0 && Math.abs(x[1]) === mx);
        });
      });
    });
  }
  var tm; new MutationObserver(function () { clearTimeout(tm); tm = setTimeout(tables, 150); })
    .observe(document.body, { childList: true, subtree: true });
  tables();
})();
