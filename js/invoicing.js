// Invoicing tab helpers (safe guards alongside index.html)
(function () {
  var SUBTABS = ['create', 'outstanding', 'paid', 'preorders', 'customers'];

  if (typeof window.setInvoicingSubtab !== 'function') {
    window.setInvoicingSubtab = function (subtab) {
      var active = SUBTABS.indexOf(subtab) !== -1 ? subtab : 'create';
      window.activeInvoicingSubtab = active;
      SUBTABS.forEach(function (key) {
        var view = document.getElementById('invView-' + key);
        var btn = document.getElementById('invSubBtn-' + key);
        if (view) view.classList.toggle('hidden', key !== active);
        if (btn) {
          btn.classList.toggle('active', key === active);
          btn.classList.toggle('text-stone-700', key !== active);
        }
      });
      if (active === 'preorders' && typeof window.renderPreorderForecast === 'function') {
        window.renderPreorderForecast();
      }
    };
  }

  if (typeof window.toggleQuickAddCustomerBox !== 'function') {
    window.toggleQuickAddCustomerBox = function () {
      var box = document.getElementById('invQuickAddCustomerBox');
      if (box) box.classList.toggle('hidden');
    };
  }
})();
