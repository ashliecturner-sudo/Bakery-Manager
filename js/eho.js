// EHO Compliance tab helpers (safe guards alongside index.html)
(function () {
  var EHO_SUBTABS = ['diary', 'temps', 'cleaning', 'matrix'];

  if (typeof window.setEhoSubtab !== 'function') {
    window.setEhoSubtab = function (subtab) {
      var active = EHO_SUBTABS.indexOf(subtab) !== -1 ? subtab : 'diary';
      EHO_SUBTABS.forEach(function (key) {
        var view = document.getElementById('ehoView-' + key);
        var btn = document.getElementById('ehoSubBtn-' + key);
        if (view) view.classList.toggle('hidden', key !== active);
        if (btn) {
          btn.classList.toggle('active', key === active);
          btn.classList.toggle('text-stone-700', key !== active);
        }
      });
      var bar = document.getElementById('ehoTaxMonthBar');
      if (bar) bar.classList.toggle('hidden', active === 'matrix');
    };
  }

  if (typeof window.selectAllMatrixRecipes !== 'function') {
    window.selectAllMatrixRecipes = function (checked) {
      var boxes = document.querySelectorAll('#ehoView-matrix input[type="checkbox"]');
      boxes.forEach(function (cb) {
        cb.checked = Boolean(checked);
      });
    };
  }
})();
