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
(function () {
  const selectedFlavoursByRecipe = new Map();
  let wrapped = false;

  function getAllRecipes() {
    if (Array.isArray(window.recipes)) return window.recipes;
    try {
      if (typeof recipes !== 'undefined' && Array.isArray(recipes)) return recipes;
    } catch (_) {}
    return [];
  }

  function getRecipeFlavours(rec) {
    if (!rec || typeof rec !== 'object') return [];
    const raw = rec.flavours || rec.flavourVariations || rec.variations || rec.subFlavours || [];
    if (Array.isArray(raw)) {
      return raw
        .map((f) => (typeof f === 'string' ? { name: f } : f))
        .filter((f) => f && (f.name || f.label || f.title));
    }
    if (raw && typeof raw === 'object') {
      return Object.entries(raw).map(([name, val]) =>
        Object.assign({ name }, typeof val === 'object' ? val : {})
      );
    }
    return [];
  }

function getIngredientItems() {
    for (const key of ['inventory', 'ingredients', 'rawStock', 'stockItems', 'masterIngredients']) {
      if (Array.isArray(window[key])) return window[key];
    }
    try {
      if (typeof inventory !== 'undefined' && Array.isArray(inventory)) return inventory;
      if (typeof ingredients !== 'undefined' && Array.isArray(ingredients)) return ingredients;
    } catch (_) {}
    return [];
  }

  function detectAllergensFromText(text) {
    const t = String(text || '').toLowerCase();
    const hits = new Set();
    if (/\b(milk|butter|cream|whey|casein|lactose|yoghurt|yogurt|cheese|milk powder|milk callet|white callet|dark callet)\b/.test(t)) {
      hits.add('milk');
    }
    if (/\b(soya|soy|lecithin|tofu|edamame|miso)\b/.test(t)) {
      hits.add('soya');
      hits.add('soybeans');
    }
const noGfText = t.replace(/\bgluten[- ]?free\b/g, '').replace(/\bfree from gluten\b/g, '');
    if (/\b(wheat|barley|rye|spelt|semolina|gluten)\b/.test(noGfText)) {
      hits.add('cereals containing gluten');
      hits.add('gluten');
    }
    if (/\b(peanut|peanuts|groundnut)\b/.test(t)) hits.add('peanuts');
    if (/\b(almond|walnut|hazelnut|pecan|cashew|pistachio|macadamia|brazil nut|tree nut)\b/.test(t)) {
      hits.add('tree nuts');
    }
    if (/\b(sesame|tahini)\b/.test(t)) hits.add('sesame');
    if (/\b(mustard)\b/.test(t)) hits.add('mustard');
    if (/\b(celery|celeriac)\b/.test(t)) hits.add('celery');
    if (/\b(sulphite|sulfite|sulphur dioxide|sulfur dioxide|metabisulphite)\b/.test(t)) {
      hits.add('sulphur dioxide');
      hits.add('sulphites');
    }
    if (/\b(lupin)\b/.test(t)) hits.add('lupin');
    if (/\b(crustacean|prawn|shrimp|crab|lobster)\b/.test(t)) hits.add('crustaceans');
    if (/\b(mollusc|mussel|oyster|squid|scallop)\b/.test(t)) hits.add('molluscs');
    if (/\b(fish|anchovy|salmon|tuna)\b/.test(t)) hits.add('fish');
    return hits;
  }

  function collectAllergens(rec, flavour) {
    const hitSet = new Set();

    const fn =
      window.getRecipeAllergens ||
      window.computeAllergensForRecipe ||
      window.getAllergensForItem;
    if (typeof fn === 'function') {
      try {
        const res = fn(rec, flavour || null);
        if (Array.isArray(res)) res.forEach((a) => hitSet.add(String(a).toLowerCase()));
        else if (res && typeof res === 'object') {
          Object.entries(res).forEach(([k, v]) => {
            if (v) hitSet.add(String(k).toLowerCase());
          });
        }
      } catch (_) {}
    }

    const ingMaster = getIngredientItems();
    const scanObj = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      if (Array.isArray(obj.allergens)) {
        obj.allergens.forEach((a) => hitSet.add(String(a).toLowerCase()));
      } else if (obj.allergens && typeof obj.allergens === 'object') {
        Object.entries(obj.allergens).forEach(([k, v]) => {
          if (v) hitSet.add(String(k).toLowerCase());
        });
      }

      const rawText = JSON.stringify({
        name: obj.name || obj.label || obj.title || '',
        ingredients: obj.ingredients || obj.baseIngredients || obj.inclusions || obj.extras || obj.items || '',
        tins: obj.tins || obj.tinSizes || '',
        notes: obj.notes || ''
      });
      detectAllergensFromText(rawText).forEach((h) => hitSet.add(h));

      const lowerText = rawText.toLowerCase();
      ingMaster.forEach((ing) => {

        if (!ing || typeof ing !== 'object') return;
        const iname = String(ing.name || ing.label || '').trim().toLowerCase();
        if (!iname || !lowerText.includes(iname)) return;

        // 1. Scan explicit allergens tag if present
        if (Array.isArray(ing.allergens)) {
          ing.allergens.forEach((a) => hitSet.add(String(a).toLowerCase()));
        } else if (typeof ing.allergens === 'string') {
          detectAllergensFromText(ing.allergens).forEach((h) => hitSet.add(h));
        }

        // 2. Scan "Full Packaging Ingredients Declaration" text
        const decl =
        ing.packDeclaration ||
          ing.ingredientsDeclaration ||
          ing.fullIngredientsDeclaration ||
          ing.packagingIngredients ||
          ing.fullPackagingIngredients ||
          ing.declaration ||
          ing.labelIngredients ||
          ing.ingredientsList ||
          '';
        if (decl) {
          detectAllergensFromText(decl).forEach((h) => hitSet.add(h));
        }
      });
      };
    scanObj(rec);
    if (flavour) scanObj(flavour);
    return hitSet;
  }
const PRIORITY_ALLERGEN_ORDER = [
    'cereals containing gluten',
    'milk',
    'eggs',
    'soya',
    'tree nuts',
    'sulphur dioxide / sulphites',
  ];

  function orderAllergensPriority(list) {
    const arr = Array.isArray(list) ? list.slice() : [];
    const rank = (label) => {
      const n = String(label || '').trim().toLowerCase();
      if (n === 'gluten' || n.includes('gluten')) return 0;
      if (n === 'milk') return 1;
      if (n === 'eggs' || n === 'egg') return 2;
      if (n === 'soya' || n === 'soybeans') return 3;
      if (n === 'tree nuts' || n === 'nuts') return 4;
      if (n.includes('sulph')) return 5;
      return 100;
    };
    return arr
      .map((item, idx) => ({ item, idx, r: rank(item) }))
      .sort((a, b) => (a.r !== b.r ? a.r - b.r : a.idx - b.idx))
      .map((x) => x.item);
  }

  function getAllergenCellsHtml(allergens, rec, flavour) {
    const hitSet = collectAllergens(rec, flavour);
    const saved = Object.assign(
      {},
      (rec && rec.allergens) || {},
      (flavour && flavour.allergens) || {}
    );
    const isExplicitlyNone = (norm) => {
      const matchKey = Object.keys(saved).find((k) => {
        const lk = String(k).toLowerCase();
        return lk === norm || (norm.includes('gluten') && lk.includes('gluten'));
      });
      if (!matchKey) return false;
      const val = saved[matchKey];
      return val === 'none' || val === 'no' || val === false || val === 'free';
    };
    const getStatus = (norm) => {
      if (isExplicitlyNone(norm)) return 'none';
      const matchKey = Object.keys(saved).find((k) => {
        const lk = String(k).toLowerCase();
        return lk === norm || (norm.includes('gluten') && lk.includes('gluten'));
      });
      const savedVal = matchKey ? String(saved[matchKey]).toLowerCase() : '';
      if (savedVal.includes('may')) return 'may';
      const hasHit =
        hitSet.has(norm) ||
        (norm === 'soya' && hitSet.has('soybeans')) ||
        (norm === 'soybeans' && hitSet.has('soya')) ||
        (norm.includes('gluten') && hitSet.has('gluten')) ||
        (norm.includes('sulph') && (hitSet.has('sulphites') || hitSet.has('sulphur dioxide')));
      if (hasHit || savedVal === 'yes' || savedVal === 'true') return 'yes';
      return 'none';
    };
    return orderAllergensPriority(allergens)
      .map((a) => {
        const norm = String(a).toLowerCase();
        const status = getStatus(norm);
        const cls =
          status === 'yes'
            ? 'bg-red-100 text-red-900 border border-red-300 font-bold'
            : status === 'may'
              ? 'bg-sky-100 text-sky-900 border border-sky-300 font-semibold'
              : 'text-stone-400';
        const mark = status === 'none' ? '-' : '✓';
        return `<td class="p-2 text-center ${cls}" style="-webkit-print-color-adjust:exact;print-color-adjust:exact;">${mark}</td>`;
      })
      .join('');
  }

  function enhanceMatrixDom() {
    const body = document.getElementById('ehoAllergenMatrixBody');
    const headRow = document.querySelector('#ehoAllergenMatrixHead tr');
    const list = getAllRecipes();
    if (!body || !headRow || !list.length) return;

    const allergens = orderAllergensPriority(
      Array.from(headRow.children)
        .slice(2)
        .map((th) => th.textContent.trim())
    );
    Array.from(headRow.children).slice(2).forEach((th) => th.remove());
    allergens.forEach((label) => {
      const th = document.createElement('th');
      th.className = 'p-2 text-center';
      th.textContent = label;
      headRow.appendChild(th);
    });
    const esc = typeof window.escHtml === 'function' ? window.escHtml : (s) => String(s);

    // Clear previously injected sub-rows and pickers
    body.querySelectorAll('tr[data-matrix-flavour="1"]').forEach((el) => el.remove());
    body.querySelectorAll('.matrix-flavour-picker').forEach((el) => el.remove());

    const rows = Array.from(body.querySelectorAll('tr'));
    rows.forEach((tr) => {
      const nameCell = tr.children[1];
      if (!nameCell) return;
      const rowName = nameCell.textContent.trim().toLowerCase();
      const rec = list.find((r) => String(r.name || '').trim().toLowerCase() === rowName);
      if (!rec) return;

      const recId = rec.id ?? rec.name;
      const flavours = getRecipeFlavours(rec);

      const baseHitsHtml = getAllergenCellsHtml(allergens, rec, null);
      while (tr.children.length > 2) tr.removeChild(tr.lastChild);
      tr.insertAdjacentHTML('beforeend', baseHitsHtml);
      if (flavours.length) {
        const activeSet = selectedFlavoursByRecipe.get(String(recId)) || new Set();
        const opts = flavours
          .map((f) => {
            const fname = f.name || f.label || f.title;
            const mark = activeSet.has(fname) ? '✓ ' : '+ ';
            return `<option value="${esc(fname)}">${mark}${esc(fname)}</option>`;
          })
          .join('');

        const picker = document.createElement('div');
        picker.className = 'matrix-flavour-picker mt-1';
        picker.innerHTML = `<select aria-label="Add flavour for ${esc(rec.name || '')}" onchange="if(this.value){window.toggleMatrixFlavourRow('${esc(recId)}', this.value); this.value='';}" class="border border-stone-300 rounded px-1.5 py-0.5 text-[10px] bg-white text-stone-700"><option value="">+ Add flavour to sheet…</option>${opts}</select>`;
        nameCell.appendChild(picker);
      }

      const activeFlavours = Array.from(selectedFlavoursByRecipe.get(String(recId)) || []);
      activeFlavours.forEach((fname) => {
        const flObj = flavours.find((f) => (f.name || f.label || f.title) === fname) || { name: fname };
        const subTr = document.createElement('tr');
        subTr.className = 'bg-amber-50/40 text-stone-800';
        subTr.dataset.matrixFlavour = '1';
        subTr.innerHTML = `
          <td class="p-2 text-center"><input type="checkbox" checked></td>
          <td class="p-2 pl-6 text-stone-700 flex items-center justify-between gap-2">
            <span>↳ <strong>${esc(fname)}</strong></span>
            <button type="button" onclick="window.removeMatrixFlavourRow('${esc(recId)}', '${esc(fname)}')" class="text-[10px] text-stone-500 hover:text-red-700 px-1" title="Remove flavour row">×</button>
          </td>
          ${getAllergenCellsHtml(allergens, rec, flObj)}
        `;
        tr.after(subTr);
      });
    });
  }

  window.toggleMatrixFlavourRow = function (recipeId, flavourName) {
    const key = String(recipeId);
    if (!selectedFlavoursByRecipe.has(key)) selectedFlavoursByRecipe.set(key, new Set());
    const set = selectedFlavoursByRecipe.get(key);
    if (!flavourName) return;
    if (set.has(flavourName)) set.delete(flavourName);
    else set.add(flavourName);
    enhanceMatrixDom();
  };

  window.removeMatrixFlavourRow = function (recipeId, flavourName) {
    const set = selectedFlavoursByRecipe.get(String(recipeId));
    if (set) set.delete(flavourName);
    enhanceMatrixDom();
  };

  window.printSelectedMarketAllergenSheet = function () {
    const rows = Array.from(document.querySelectorAll('#ehoAllergenMatrixBody tr')).filter((tr) => {
      const cb = tr.querySelector('input[type="checkbox"]');
      return cb && cb.checked;
    });
    if (!rows.length) return;

    const headCells = Array.from(document.querySelectorAll('#ehoAllergenMatrixHead th'))
      .slice(1)
      .map((th) => `<th>${th.textContent.trim()}</th>`)
      .join('');

    const bodyRows = rows
      .map((tr) => {
        const cells = Array.from(tr.children).slice(1);
        const nameHtml = cells[0] ? cells[0].querySelector('strong')?.textContent || cells[0].firstChild?.textContent || '' : '';
        const isSub = tr.dataset.matrixFlavour === '1';
        const rest = cells
          .slice(1)
.map((td) => {
            const cls = td.className || '';
            const style = cls.includes('bg-red-100')
              ? 'background:#fee2e2;color:#7f1d1d;font-weight:bold;border:1px solid #fca5a5;-webkit-print-color-adjust:exact;print-color-adjust:exact;'
              : cls.includes('bg-sky-100')
                ? 'background:#e0f2fe;color:#0c4a6e;font-weight:600;border:1px solid #7dd3fc;-webkit-print-color-adjust:exact;print-color-adjust:exact;'
                : 'color:#a8a29e;';
            return `<td style="text-align:center;${style}">${td.textContent.trim()}</td>`;
          })          .join('');
        return `<tr><td>${isSub ? '↳ ' : ''}${nameHtml}</td>${rest}</tr>`;
      })
      .join('');

    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(
      `<html><head><title>Market Allergen Sheet</title><style>table{width:100%;border-collapse:collapse;font:12px sans-serif}th,td{border:1px solid #ccc;padding:6px}</style></head><body><table><thead><tr>${headCells}</tr></thead><tbody>${bodyRows}</tbody></table></body></html>`
    );
    win.document.close();
    win.print();
  };

  function installHook() {
    if (!wrapped && typeof window.renderEhoAllergenMatrix === 'function') {
      const orig = window.renderEhoAllergenMatrix;
      window.renderEhoAllergenMatrix = function () {
        orig.apply(this, arguments);
        enhanceMatrixDom();
      };
      wrapped = true;
    }
    enhanceMatrixDom();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(installHook, 200));
  } else {
    setTimeout(installHook, 200);
  }
  setTimeout(installHook, 1200);
})();