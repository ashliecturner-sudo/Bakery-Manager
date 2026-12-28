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
  let lastSignature = '';
  let activeSupplier = '';
  let knownSuppliers = new Set();
  let supplierByName = new Map();
  let supplierById = new Map();
  let observerAttached = false;
  let applyingFilter = false;

  function normKey(val) {
    return String(val || '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function isInvalidSupplier(val) {
    return (
      !val ||
      /^all suppliers$/i.test(val) ||
      /^https?:\/\//i.test(val) ||
      /\b(inch|in|cm|mm|tin|tray|round|square|loaf|standard batch)\b/i.test(val)
    );
  }

  function recordMatch(map, key, supplierLower) {
    const clean = normKey(key);
    if (!clean) return;
    if (!map.has(clean)) map.set(clean, new Set());
    map.get(clean).add(supplierLower);
  }

  function scanNode(node, supplierSet, nameMap, idMap, parentKey = '', depth = 0) {
    if (!node || typeof node !== 'object' || depth > 12) return;

    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        scanNode(node[i], supplierSet, nameMap, idMap, String(i), depth + 1);
      }
      return;
    }

    const rawName =
      typeof node.name === 'string' ? node.name :
      typeof node.ingredientName === 'string' ? node.ingredientName :
      typeof node.title === 'string' ? node.title : '';

    const rawId =
      typeof node.id === 'string' ? node.id :
      typeof node.ingredientId === 'string' ? node.ingredientId :
      parentKey;

    const rawSupplier =
      typeof node.supplier === 'string' ? node.supplier.trim() :
      typeof node.supplierName === 'string' ? node.supplierName.trim() : '';

    if (rawSupplier && !isInvalidSupplier(rawSupplier)) {
      const supLower = normKey(rawSupplier);
      supplierSet.add(rawSupplier);
      recordMatch(nameMap, rawName, supLower);
      recordMatch(nameMap, parentKey, supLower);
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
    const section =
      document.getElementById('tab-inventory') ||
      select.closest('section, main, [id*="rawStock"], [id*="RawStock"]') ||
      document;
    return section.querySelector('tbody') || section.querySelector('table') || section;
  }

  function rowMatchesSupplier(row, targetLower) {
    if (row.id === EMPTY_ROW_ID) return true;

    const directSup = normKey(row.dataset.supplier || row.getAttribute('data-supplier') || '');
    if (directSup && directSup === targetLower) return true;

    const datasetId = normKey(row.dataset.id || row.dataset.ingredientId || '');
    if (datasetId && supplierById.get(datasetId)?.has(targetLower)) return true;

    const attrId = normKey(row.getAttribute('data-id') || row.getAttribute('data-ing-id') || '');
    if (attrId && supplierById.get(attrId)?.has(targetLower)) return true;

    const firstCell = row.querySelector('td, [data-label]');
    const cellText = firstCell ? (firstCell.innerText || firstCell.textContent || '') : (row.innerText || '');
    const lines = cellText
      .split('\n')
      .map((s) => normKey(s))
      .filter(Boolean);

    for (const line of lines) {
      if (supplierByName.get(line)?.has(targetLower)) return true;
    }

    const rowLower = normKey(row.innerText || '');
    for (const [ingName, sups] of supplierByName.entries()) {
      if (ingName.length > 2 && rowLower.includes(ingName) && sups.has(targetLower)) {
        return true;
      }
    }

    return false;
  }

  function setEmptyRow(tbody, visible, supplierLabel) {
    if (!tbody || tbody.tagName !== 'TBODY') return;
    let emptyRow = document.getElementById(EMPTY_ROW_ID);
    if (!visible) {
      if (emptyRow) emptyRow.remove();
      return;
    }
    if (!emptyRow) {
      const colCount = Math.max(1, tbody.closest('table')?.querySelectorAll('thead th').length || 7);
      emptyRow = document.createElement('tr');
      emptyRow.id = EMPTY_ROW_ID;
      const td = document.createElement('td');
      td.colSpan = colCount;
      td.className = 'p-6 text-center text-stone-500';
      emptyRow.appendChild(td);
      tbody.appendChild(emptyRow);
    }
    emptyRow.firstChild.textContent = `No ingredients mapped to "${supplierLabel}" in raw stock data.`;
    emptyRow.style.removeProperty('display');
  }

  function applySupplierFilter() {
    if (applyingFilter) return;
    applyingFilter = true;

    try {
      const select = document.getElementById(SELECT_ID);
      if (!select) return;

      activeSupplier = (select.value || activeSupplier || '').trim();
      const target = normKey(activeSupplier);

      const container = getRawStockContainer();
      const tbody = container && container.tagName === 'TBODY' ? container : document.querySelector('#tab-inventory tbody, tbody');
      const rows = [...document.querySelectorAll('#tab-inventory tbody tr, tbody tr')].filter(
        (r) => r.id !== EMPTY_ROW_ID
      );
      if (!rows.length) return;

      if (!target) {
        rows.forEach((row) => row.style.removeProperty('display'));
        setEmptyRow(tbody, false, '');
        return;
      }

      if (knownSuppliers.size === 0) {
        rows.forEach((row) => row.style.removeProperty('display'));
        setEmptyRow(tbody, false, '');
        return;
      }

      let matchedCount = 0;
      rows.forEach((row) => {
        const matches = rowMatchesSupplier(row, target);
        if (matches) {
          matchedCount++;
          row.style.removeProperty('display');
        } else {
          row.style.setProperty('display', 'none', 'important');
        }
      });

      setEmptyRow(tbody, matchedCount === 0, activeSupplier);
    } finally {
      applyingFilter = false;
    }
  }

  function attachObserver() {
    if (observerAttached) return;
    const container = getRawStockContainer();
    if (!container || typeof MutationObserver === 'undefined') return;

    const observer = new MutationObserver(() => {
      if (!applyingFilter && activeSupplier) {
        applySupplierFilter();
      }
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
    if (activeSupplier || select.value) applySupplierFilter();
  }

  function processData(data) {
    if (!data || typeof data !== 'object') return;
    const suppliers = new Set();
    const nameMap = new Map();
    const idMap = new Map();
    scanNode(data, suppliers, nameMap, idMap);
    if (suppliers.size > 0) {
      knownSuppliers = suppliers;
      supplierByName = nameMap;
      supplierById = idMap;
    }
    renderSelect(suppliers);
  }

  function bindFirebase() {
    if (typeof firebase === 'undefined' || !firebase.database) return false;

    const attach = (path, unwrapInventory) => {
      const ref = firebase.database().ref(path);
      ref.on(
        'value',
        (snap) => {
          const val = snap.val();
          if (!val) return;
          processData(unwrapInventory ? { inventory: val } : val);
        },
        (err) => {
          if (err && err.code === 'PERMISSION_DENIED') return;
          console.error(err);
        }
      );
    };

    attach('/bakeryMasterData', false);
    attach('/bakeryMasterData/inventory', true);
    return true;
  }

  window.setRawStockSupplierFilter = function setRawStockSupplierFilter(val) {
    activeSupplier = (val || '').trim();
    const select = document.getElementById(SELECT_ID);
    if (select && select.value !== activeSupplier) {
      select.value = activeSupplier;
    }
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
    const inventoryTab = document.getElementById('tab-inventory') || document;
    inventoryTab.addEventListener('input', (e) => {
      if (e.target && e.target.matches('input, select') && e.target.id !== SELECT_ID && activeSupplier) {
        setTimeout(applySupplierFilter, 0);
      }
    });
    inventoryTab.addEventListener('change', (e) => {
      if (e.target && e.target.matches('select') && e.target.id !== SELECT_ID && activeSupplier) {
        setTimeout(applySupplierFilter, 0);
      }
    });
    if (!bindFirebase()) {
      setTimeout(bindFirebase, 1200);
    }
    attachObserver();
  });
})();
