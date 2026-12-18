// Accounts & Tax tab helpers (safe guards alongside index.html)
(function () {
  var TAX_MONTHS = [
    'April', 'May', 'June', 'July', 'August', 'September',
    'October', 'November', 'December', 'January', 'February', 'March'
  ];

  if (typeof window.setAccountsSubview !== 'function') {
    window.setAccountsSubview = function (view) {
      var isAnnual = view === 'annual';
      var monthlyEl = document.getElementById('accounts-monthly-view');
      var annualEl = document.getElementById('accounts-annual-view');
      var btnMonthly = document.getElementById('accSubview-monthly');
      var btnAnnual = document.getElementById('accSubview-annual');
      if (monthlyEl) monthlyEl.classList.toggle('hidden', isAnnual);
      if (annualEl) annualEl.classList.toggle('hidden', !isAnnual);
      if (btnMonthly) {
        btnMonthly.className = !isAnnual
          ? 'px-3.5 py-1.5 rounded-lg bg-amber-700 text-white transition'
          : 'px-3.5 py-1.5 rounded-lg text-stone-700 hover:bg-stone-100 transition';
      }
      if (btnAnnual) {
        btnAnnual.className = isAnnual
          ? 'px-3.5 py-1.5 rounded-lg bg-amber-700 text-white transition'
          : 'px-3.5 py-1.5 rounded-lg text-stone-700 hover:bg-stone-100 transition';
      }
    };
  }

  if (typeof window.setMonthCatFilter !== 'function') {
    window.setMonthCatFilter = function (filter) {
      var mode = filter || 'all';
      ['all', 'income', 'expenses'].forEach(function (key) {
        var btn = document.getElementById('catFilter-' + key);
        if (btn) btn.classList.toggle('active', key === mode);
      });
      var incWrap = document.getElementById('incomeSectionWrap');
      var expWrap = document.getElementById('expenseSectionWrap');
      if (incWrap) incWrap.classList.toggle('hidden', mode === 'expenses');
      if (expWrap) expWrap.classList.toggle('hidden', mode === 'income');
    };
  }

  if (typeof window.closeAccountsModal !== 'function') {
    window.closeAccountsModal = function () {
      var modal = document.getElementById('accountsEntryModal');
      if (modal) modal.classList.add('hidden');
    };
  }
window.BAKERY_TAX_MONTHS = TAX_MONTHS;
})();
 
