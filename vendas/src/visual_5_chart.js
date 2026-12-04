/* visual5: padrões dos gráficos */
  if (typeof Chart !== 'undefined') {
    var D = Chart.defaults;
    D.font.family = '"Inter","Segoe UI Variable","Segoe UI",Roboto,system-ui,sans-serif';
    D.elements.bar.borderRadius = 6; D.elements.bar.borderSkipped = false;
    D.elements.line.tension = .35; D.elements.line.borderWidth = 2.5;
    D.elements.point.radius = 3; D.elements.point.hoverRadius = 6;
    D.elements.arc.borderWidth = 2; D.elements.arc.borderColor = '#fff';
    D.plugins.legend.labels.usePointStyle = true; D.plugins.legend.labels.pointStyle = 'circle';
    D.plugins.tooltip.cornerRadius = 10; D.plugins.tooltip.padding = 12; D.plugins.tooltip.boxPadding = 4;
    D.plugins.tooltip.titleFont = { weight: '600' };
    D.animation.duration = 500;
    D.scale.grid.color = 'rgba(148,163,184,.18)'; D.scale.border = { display: false };
    // tooltip com participação no total (barras/rosca)
    D.plugins.tooltip.callbacks.footer = function (it) {
      var c = it[0]; if (!c || !c.dataset || !Array.isArray(c.dataset.data)) return '';
      var v = +c.raw, t = c.dataset.data.reduce(function (a, b) { return a + (+b || 0); }, 0);
      return (t > 0 && isFinite(v) && c.dataset.data.length > 1) ? (v / t * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '% do total' : '';
    };
  }
