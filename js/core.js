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
(() => {
  const SELECT_ID = 'rawStockSupplierFilterSelect';
  let lastSignature = '';
  let activeSupplier = '';
  let supplierByName = new Map();
  let supplierById = new Map();
  let observerAttached = false;

  function isInvalidSupplier(val) {
    return (
      !val ||
      /^all suppliers$/i.test(val) ||
      /^https?:\/\//i.test(val) ||
      /\b(inch|in|cm|mm|tin|tray|round|square|loaf|standard batch)\b/i.test(val)
    );
  }

  function recordMatch(map, key, supplierLower) {
    if (!key) return;
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(supplierLower);
  }

  function scanNode(node, supplierSet, nameMap, idMap, parentKey = '', depth = 0) {
    if (!node || typeof node !== 'object' || depth > 6) return;

    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        scanNode(node[i], supplierSet, nameMap, idMap, String(i), depth + 1);
      }
      return;
    }

    const rawName = typeof node.name === 'string' ? node.name.trim().toLowerCase() : '';
    const rawId =
      typeof node.id === 'string' ? node.id.trim().toLowerCase() :
      typeof node.ingredientId === 'string' ? node.ingredientId.trim().toLowerCase() :
      parentKey.toLowerCase();

    const rawSupplier =
      typeof node.supplier === 'string' ? node.supplier.trim() :
      typeof node.supplierName === 'string' ? node.supplierName.trim() : '';

    if (rawSupplier && !isInvalidSupplier(rawSupplier)) {
      const supLower = rawSupplier.toLowerCase();
      supplierSet.add(rawSupplier);
      recordMatch(nameMap, rawName, supLower);
      recordMatch(idMap, rawId, supLower);
    }

    for (const [k, v] of Object.entries(node)) {
      if (k === 'recipes' || k === 'tins' || k === 'sizes') continue;
      if (v && typeof v === 'object') {
        scanNode(v, supplierSet, nameMap, idMap, k, depth + 1);
      }
    }
  }

  function getRawStockContainer() {
    const select = document.getElementById(SELECT_ID);
    if (!select) return null;
    const section = select.closest('section, main, [id*="rawStock"], [id*="RawStock"]') || document;
    return section.querySelector('tbody') || section.querySelector('table') || section;
  }

 function rowMatchesSupplier(row, targetLower) {
  const directSup = (
    row.dataset.supplier ||
    row.getAttribute('data-supplier') ||
    ''
  ).trim().toLowerCase();
  if (directSup && directSup === targetLower) return true;

  const datasetId = (row.dataset.id || row.dataset.ingredientId || '').trim().toLowerCase();
  if (datasetId && supplierById.get(datasetId)?.has(targetLower)) return true;

  const attrId = (row.getAttribute('data-id') || row.getAttribute('data-ing-id') || '').trim().toLowerCase();
  if (attrId && supplierById.get(attrId)?.has(targetLower)) return true;

  const firstCell = row.querySelector('td, [data-label]');
  const cellText = firstCell ? (firstCell.innerText || firstCell.textContent || '') : (row.innerText || '');
  const lines = cellText
    .split('\n')
    .map((s) => s.replace(/\s+/g, ' ').trim().toLowerCase())
    .filter(Boolean);

  for (const line of lines) {
    if (supplierByName.get(line)?.has(targetLower)) return true;
  }

  const rowLower = (row.innerText || '').replace(/\s+/g, ' ').toLowerCase();
  for (const [ingName, sups] of supplierByName.entries()) {
    const cleanName = String(ingName || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (cleanName.length > 2 && rowLower.includes(cleanName) && sups.has(targetLower)) {
      return true;
    }
  }

  return false;
}

  function applySupplierFilter() {
  const select = document.getElementById(SELECT_ID);
  if (!select) return;

  activeSupplier = (select.value || activeSupplier || '').trim();
  const target = activeSupplier.toLowerCase();

  const rows = document.querySelectorAll('#tab-inventory tbody tr, tbody tr');
  if (!rows.length) return;

  if (!target) {
    rows.forEach((row) => row.style.removeProperty('display'));
    return;
  }

  if (supplierByName.size === 0 && supplierById.size === 0) {
    rows.forEach((row) => row.style.removeProperty('display'));
    return;
  }

  let matchedAny = false;
  const results = Array.from(rows).map((row) => {
    const matches = rowMatchesSupplier(row, target);
    if (matches) matchedAny = true;
    return { row, matches };
  });

  if (!matchedAny) {
    rows.forEach((row) => row.style.removeProperty('display'));
    return;
  }

  results.forEach(({ row, matches }) => {
    if (matches) {
      row.style.removeProperty('display');
    } else {
      row.style.setProperty('display', 'none', 'important');
    }
  });
}

  function attachObserver() {
    if (observerAttached) return;
    const container = getRawStockContainer();
    if (!container || typeof MutationObserver === 'undefined') return;

    const observer = new MutationObserver(() => {
      if (activeSupplier) applySupplierFilter();
    });
    observer.observe(container, { childList: true, subtree: true });
    observerAttached = true;
  }

  function renderSelect(suppliers) {
    const select = document.getElementById(SELECT_ID);
    if (!select) return;

    const sorted = [...suppliers].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    const signature = sorted.join('|');
    if (signature === lastSignature && select.options.length === sorted.length + 1) {
      attachObserver();
      return;
    }

    const previousValue = activeSupplier || select.value;
    select.innerHTML = '';

    const allOpt = document.createElement('option');
    allOpt.value = '';
    allOpt.textContent = 'All Suppliers';
    select.appendChild(allOpt);

    for (const name of sorted) {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      select.appendChild(opt);
    }

    if (previousValue && [...select.options].some((o) => o.value === previousValue)) {
      select.value = previousValue;
    }

    lastSignature = signature;
    attachObserver();
    if (activeSupplier) applySupplierFilter();
  }

  function processData(data) {
  if (!data || typeof data !== 'object') return;
  const suppliers = new Set();
  const nameMap = new Map();
  const idMap = new Map();
  scanNode(data, suppliers, nameMap, idMap);
  if (suppliers.size > 0) {
    supplierByName = nameMap;
    supplierById = idMap;
  }
  renderSelect(suppliers);
}

  function bindFirebase() {
    if (typeof firebase === 'undefined' || !firebase.database) return false;
    const ref = firebase.database().ref('/bakeryMasterData');
    ref.on('value', (snap) => {
      const val = snap.val();
      if (val) processData(val);
    });
    return true;
  }

  window.setRawStockSupplierFilter = function setRawStockSupplierFilter(val) {
    activeSupplier = (val || '').trim();
    applySupplierFilter();
  };

  window.syncRawStockSuppliers = function syncRawStockSuppliers() {
    bindFirebase();
    applySupplierFilter();
  };

  document.addEventListener('DOMContentLoaded', () => {
    const select = document.getElementById(SELECT_ID);
    if (select) {
      select.addEventListener('change', (e) => {
        activeSupplier = (e.target.value || '').trim();
        applySupplierFilter();
      });
    }
    if (!bindFirebase()) {
      setTimeout(bindFirebase, 1200);
    }
    attachObserver();
  });
})();
