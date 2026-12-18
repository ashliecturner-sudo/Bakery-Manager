// Baked Stock tab helpers (safe overrides/additions alongside index.html)
(function () {
  if (typeof window.setBakedFilter !== 'function') {
    window.setBakedFilter = function (mode) {
      window.bakedFilter = mode || 'all';
      ['all', 'fresh', 'frozen'].forEach(function (key) {
        var btn = document.getElementById('bakedFilter-' + key);
        if (!btn) return;
        btn.classList.toggle('active', key === window.bakedFilter);
        btn.classList.toggle('text-stone-700', key !== window.bakedFilter);
      });
      if (typeof window.renderBakedStock === 'function') {
        window.renderBakedStock();
      }
    };
  }

  if (typeof window.closeBakedStockManageModal !== 'function') {
    window.closeBakedStockManageModal = function () {
      var modal = document.getElementById('bakedStockManageModal');
      if (modal) modal.classList.add('hidden');
    };
  }
})();
