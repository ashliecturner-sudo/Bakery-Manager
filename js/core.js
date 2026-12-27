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

  if (!modal) {
    console.warn('Could not find addFlavourModal wrapper');
    return;
  }

  modal.classList.remove('hidden');
  if (!modal.classList.contains('flex')) {
    modal.classList.add('flex');
  }

  const recipeSelect = document.getElementById('recipeSelect');
  const selectedRecipeName =
    (recipeSelect && recipeSelect.value) ||
    document.querySelector('#tab-recipes h2, #tab-recipes h1')?.textContent?.trim() ||
    '';

  const candidates = [
    window.currentRecipe,
    window.activeRecipe,
    window.selectedRecipe,
    window.bakeryMasterData && window.bakeryMasterData.activeRecipe,
    Array.isArray(window.recipes)
      ? window.recipes.find(function (r) {
          return r && (r.name === selectedRecipeName || r.id === selectedRecipeName);
        })
      : null
  ].filter(Boolean);

  const base = candidates[0] || null;
  const firstTin =
    (base && Array.isArray(base.tins) && base.tins[0]) ||
    (base && base.defaultTin) ||
    null;

  function fillIfEmpty(selectors, value) {
    if (value === undefined || value === null || value === '') return;
    for (let i = 0; i < selectors.length; i++) {
      const el = modal.querySelector(selectors[i]) || document.getElementById(selectors[i].replace(/^#/, ''));
      if (el && !String(el.value || '').trim()) {
        el.value = String(value);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return;
      }
    }
  }

  // Leave #newFlavNameInput blank for the new flavour name, pre-fill base details if blank
  fillIfEmpty(['#newFlavTinNameInput', '#flavTinNameInput', '[name*="tin" i]'], firstTin && (firstTin.name || firstTin.tinName));
  fillIfEmpty(['#newFlavYieldInput', '#flavYieldInput', '[name*="yield" i]', '[name*="slice" i]'], (firstTin && firstTin.slices) || base?.slices);
  fillIfEmpty(['#newFlavRateInput', '[name*="rate" i]'], base?.costing?.ratePerHour ?? base?.ratePerHour);
  fillIfEmpty(['#newFlavHoursInput', '[name*="hour" i]'], base?.costing?.hours ?? base?.hours);
  fillIfEmpty(['#newFlavOverheadsInput', '[name*="overhead" i]'], base?.costing?.overheads ?? base?.overheads);
  fillIfEmpty(['#newFlavProfitInput', '[name*="profit" i]'], base?.costing?.profit ?? base?.profit);

  if (!base && typeof window.populateAddFlavourFromBase === 'function') {
    window.populateAddFlavourFromBase(selectedRecipeName);
  }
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
