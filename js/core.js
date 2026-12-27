// Shared core helpers & tab-switching guards (safe alongside index.html)
(function () {
  var MAIN_TABS = ['recipes', 'baking', 'inventory', 'baked', 'accounts', 'invoicing', 'eho'];

  if (typeof window.switchTab !== 'function') {
    window.switchTab = function (tab) {
      var active = MAIN_TABS.indexOf(tab) !== -1 ? tab : 'recipes';
      MAIN_TABS.forEach(function (key) {
        var sec = document.getElementById('tab-' + key);
        var btn = document.getElementById('tabBtn-' + key);
        if (sec) sec.classList.toggle('hidden', key !== active);
        if (btn) {
          btn.classList.toggle('active', key === active);
          btn.classList.toggle('text-stone-300', key !== active);
        }
      });
      if (active === 'baked' && typeof window.renderBakedStock === 'function') {
        window.renderBakedStock();
      }
      if (active === 'accounts' && typeof window.renderAccounts === 'function') {
        window.renderAccounts();
      }
      if (active === 'invoicing' && typeof window.renderInvoicing === 'function') {
        window.renderInvoicing();
      }
      if (active === 'eho' && typeof window.renderEhoCompliance === 'function') {
        window.renderEhoCompliance();
      }
    };
  }
if (typeof window.populateBakeSelectors !== 'function') {
    window.populateBakeSelectors = function () {
      if (typeof window.renderBakeSelectors === 'function') {
        window.renderBakeSelectors();
      } else if (typeof window.populateRecipeSelectors === 'function') {
        window.populateRecipeSelectors();
      }
    };
  }
  window.BAKERY_MAIN_TABS = MAIN_TABS;
})();

window.addNewFlavourPrompt = function addNewFlavourPrompt() {
  const modal =
    document.getElementById('addFlavourModal') ||
    document.getElementById('addFlavourModalTitle')?.closest('.fixed, [id*="Modal"]');

  if (modal) {
    modal.classList.remove('hidden');
    if (!modal.classList.contains('flex')) {
      modal.classList.add('flex');
    }
    return;
  }

  console.warn('Could not find addFlavourModal wrapper');
};

window.closeAddFlavourModal = function closeAddFlavourModal() {
  const modal =
    document.getElementById('addFlavourModal') ||
    document.getElementById('addFlavourModalTitle')?.closest('.fixed, [id*="Modal"]');

  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
};
