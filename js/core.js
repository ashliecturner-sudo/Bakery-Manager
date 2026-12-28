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

(() => {
  const SELECT_ID = 'rawStockSupplierFilterSelect';
  const EMPTY_ROW_ID = 'rawStockSupplierEmptyRow';
  let activeSupplier = '';
  let lastSignature = '';
  let observerAttached = false;
  let applyingFilter = false;
  let obs = null;

  let nameToSuppliers = new Map();
  let idToSuppliers = new Map();
  let inventoryLoaded = false;

  function norm(v) {
    return String(v || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function addMap(map, key, supplier) {
    const k = norm(key);
    const s = norm(supplier);
    if (!k || !s) return;
    if (!map.has(k)) map.set(k, new Set());
    map.get(k).add(s);
  }

  function rebuildMapsFromInventory(invObj) {
    const suppliers = new Set();
    const nextNameMap = new Map();
    const nextIdMap = new Map();

    const entries = Array.isArray(invObj)
      ? invObj.map((v, i) => [String(i), v])
      : Object.entries(invObj || {});

    for (const [key, item] of entries) {
      if (!item || typeof item !== 'object') continue;
      const supRaw = typeof item.supplier === 'string' ? item.supplier.trim() : '';
      if (!supRaw || /^all suppliers$/i.test(supRaw)) continue;

      suppliers.add(supRaw);
      addMap(nextNameMap, item.name, supRaw);
      addMap(nextIdMap, item.id || key, supRaw);
    }

    nameToSuppliers = nextNameMap;
    idToSuppliers = nextIdMap;
    inventoryLoaded = true;
    renderSelect(suppliers);
  }

  function getInventoryTbody() {
    return document.querySelector('#tab-inventory tbody') || document.querySelector('tbody');
  }

  function setEmptyRow(tbody, show, supplierLabel) {
    if (!tbody) return;
    let row = document.getElementById(EMPTY_ROW_ID);
    if (!show) {
      if (row) row.remove();
      return;
    }
    if (!row) {
      const cols = Math.max(1, tbody.closest('table')?.querySelectorAll('thead th').length || 7);
      row = document.createElement('tr');
      row.id = EMPTY_ROW_ID;
      const td = document.createElement('td');
      td.colSpan = cols;
      td.className = 'p-6 text-center text-stone-500';
      row.appendChild(td);
      tbody.appendChild(row);
    }
    row.firstChild.textContent = `No ingredients mapped to "${supplierLabel}" in raw stock data.`;
    row.style.removeProperty('display');
  }

  function rowMatchesSupplier(row, targetNorm) {
  const idAttr = norm(
    row.dataset.id ||
      row.dataset.ingredientId ||
      row.getAttribute('data-id') ||
      row.getAttribute('data-ingredient-id') ||
      ''
  );
  if (idAttr && idToSuppliers.get(idAttr)?.has(targetNorm)) return true;

  const firstCell = row.querySelector('td');
  const firstLine = norm((firstCell?.innerText || firstCell?.textContent || '').split('\n')[0]);
  if (firstLine && nameToSuppliers.get(firstLine)?.has(targetNorm)) return true;

  return false;
}

  function applySupplierFilter() {
  if (applyingFilter) return;
  applyingFilter = true;
  if (obs) obs.disconnect();
  try {
    const select = document.getElementById(SELECT_ID);
    const tbody = getInventoryTbody();
    if (!select || !tbody) return;

    activeSupplier = (select.value || activeSupplier || '').trim();
    const targetNorm = norm(activeSupplier);
    const realRows = [...tbody.querySelectorAll('tr')].filter((r) => r.id !== EMPTY_ROW_ID);
    if (!realRows.length) return;

    if (!targetNorm) {
      realRows.forEach((r) => r.style.removeProperty('display'));
      setEmptyRow(tbody, false, '');
      return;
    }

    if (!inventoryLoaded || (nameToSuppliers.size === 0 && idToSuppliers.size === 0)) {
      realRows.forEach((r) => r.style.removeProperty('display'));
      setEmptyRow(tbody, false, '');
      return;
    }

    let matched = 0;
    for (const row of realRows) {
      if (rowMatchesSupplier(row, targetNorm)) {
        matched++;
        row.style.removeProperty('display');
      } else {
        row.style.setProperty('display', 'none', 'important');
      }
    }
    setEmptyRow(tbody, matched === 0, activeSupplier);
  } finally {
    applyingFilter = false;
    if (obs) {
      const tbody = getInventoryTbody();
      if (tbody) obs.observe(tbody, { childList: true });
    }
  }
}

  function renderSelect(suppliers) {
    const select = document.getElementById(SELECT_ID);
    if (!select) return;

    const sorted = [...suppliers].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    const sig = sorted.join('|');
    if (sig === lastSignature && select.options.length === sorted.length + 1) {
      applySupplierFilter();
      return;
    }

    const prev = activeSupplier || select.value;
    select.innerHTML = '';

    const allOpt = document.createElement('option');
    allOpt.value = '';
    allOpt.textContent = 'All Suppliers';
    select.appendChild(allOpt);

    for (const s of sorted) {
      const opt = document.createElement('option');
      opt.value = s;
      opt.textContent = s;
      select.appendChild(opt);
    }

    if (prev && [...select.options].some((o) => o.value === prev)) {
      select.value = prev;
    }

    lastSignature = sig;
    applySupplierFilter();
  }

  function attachObserver() {
    if (observerAttached) return;
    const tbody = getInventoryTbody();
    if (!tbody || typeof MutationObserver === 'undefined') return;
    obs = new MutationObserver(() => {
      if (!applyingFilter && activeSupplier) {
        requestAnimationFrame(applySupplierFilter);
      }
    });
    obs.observe(tbody, { childList: true });
    observerAttached = true;
  }

  let fbRef = null;
  let fbBoundUid = null;

  function bindFirebase() {
    if (typeof firebase === 'undefined' || !firebase.database) return false;
    if (typeof firebase.auth === 'function') {
      firebase.auth().onAuthStateChanged((user) => {
        if (!user) {
          if (fbRef) {
            fbRef.off();
            fbRef = null;
          }
          fbBoundUid = null;
          return;
        }
        if (fbBoundUid === user.uid) return;
        fbBoundUid = user.uid;
        if (fbRef) fbRef.off();
        fbRef = firebase.database().ref('/bakeryMasterData/inventory');
        fbRef.on(
          'value',
          (snap) => {
            const val = snap.val();
            if (val) rebuildMapsFromInventory(val);
          },
          (err) => {
            if (err && err.code === 'PERMISSION_DENIED') return;
            console.error(err);
          }
        );
      });
      return true;
    }
    return false;
  }

  window.setRawStockSupplierFilter = function (val) {
    activeSupplier = (val || '').trim();
    const select = document.getElementById(SELECT_ID);
    if (select && select.value !== activeSupplier) select.value = activeSupplier;
    applySupplierFilter();
  };

  window.syncRawStockSuppliers = function () {
    bindFirebase();
    applySupplierFilter();
  };

  function init() {
    const select = document.getElementById(SELECT_ID);
    if (select) {
    select.addEventListener('change', (e) => {
      activeSupplier = (e.target.value || '').trim();
      if (typeof window.renderInventory === 'function') {
        window.renderInventory();
      }
      applySupplierFilter();
    });
    }
    if (!bindFirebase()) setTimeout(bindFirebase, 1200);
    attachObserver();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
