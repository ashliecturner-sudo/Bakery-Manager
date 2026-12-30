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
  if (typeof window.renderEhoAllergenMatrix !== 'function') return;

  const selectedFlavoursByRecipe = new Map();
  const origRenderMatrix = window.renderEhoAllergenMatrix;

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

  function getAllergenCellsHtml(allergens, rec, flavour) {
    const fn =
      window.getRecipeAllergens ||
      window.computeAllergensForRecipe ||
      window.getAllergensForItem;
    const hitSet = new Set();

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

    const esc = typeof window.escHtml === 'function' ? window.escHtml : (s) => String(s);
    return allergens
      .map((a) => {
        const active = hitSet.has(String(a).toLowerCase());
        return `<td class="p-2 text-center ${
          active ? 'font-bold text-amber-900 bg-amber-50' : 'text-stone-400'
        }">${active ? esc(a) : '–'}</td>`;
      })
      .join('');
  }

  window.toggleMatrixFlavourRow = function (recipeId, flavourName) {
    const key = String(recipeId);
    if (!selectedFlavoursByRecipe.has(key)) selectedFlavoursByRecipe.set(key, new Set());
    const set = selectedFlavoursByRecipe.get(key);
    if (!flavourName) return;
    if (set.has(flavourName)) set.delete(flavourName);
    else set.add(flavourName);
    window.renderEhoAllergenMatrix();
  };

  window.removeMatrixFlavourRow = function (recipeId, flavourName) {
    const set = selectedFlavoursByRecipe.get(String(recipeId));
    if (set) set.delete(flavourName);
    window.renderEhoAllergenMatrix();
  };

  window.renderEhoAllergenMatrix = function () {
    origRenderMatrix.apply(this, arguments);

    const body = document.getElementById('ehoAllergenMatrixBody');
    const headRow = document.querySelector('#ehoAllergenMatrixHead tr');
    const list = typeof window.recipes !== 'undefined' && Array.isArray(window.recipes) ? window.recipes : [];
    if (!body || !headRow || !list.length) return;

    const allergens = Array.from(headRow.children)
      .slice(2)
      .map((th) => th.textContent.trim());
    const esc = typeof window.escHtml === 'function' ? window.escHtml : (s) => String(s);

    const rows = body.querySelectorAll('tr');
    rows.forEach((tr, idx) => {
      const rec = list[idx];
      if (!rec) return;

      const recId = rec.id ?? rec.name ?? idx;
      const flavours = getRecipeFlavours(rec);
      const nameCell = tr.children[1];

      if (nameCell && flavours.length) {
        const activeSet = selectedFlavoursByRecipe.get(String(recId)) || new Set();
        const opts = flavours
          .map((f) => {
            const fname = f.name || f.label || f.title;
            const mark = activeSet.has(fname) ? '✓ ' : '+ ';
            return `<option value="${esc(fname)}">${mark}${esc(fname)}</option>`;
          })
          .join('');

        const picker = document.createElement('div');
        picker.className = 'mt-1';
        picker.innerHTML = `<select aria-label="Add flavour for ${esc(rec.name || '')}" onchange="if(this.value){toggleMatrixFlavourRow('${esc(recId)}', this.value); this.value='';}" class="border border-stone-300 rounded px-1.5 py-0.5 text-[10px] bg-white text-stone-700"><option value="">+ Add flavour to sheet…</option>${opts}</select>`;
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
            <button type="button" onclick="removeMatrixFlavourRow('${esc(recId)}', '${esc(fname)}')" class="text-[10px] text-stone-500 hover:text-red-700 px-1" title="Remove flavour row">×</button>
          </td>
          ${getAllergenCellsHtml(allergens, rec, flObj)}
        `;
        tr.after(subTr);
      });
    });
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
          .map((td) => `<td style="text-align:center">${td.textContent.trim()}</td>`)
          .join('');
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
})();