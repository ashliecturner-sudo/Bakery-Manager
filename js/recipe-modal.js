(() => {
  function getIngredientLines(tin) {
    if (!tin) return [];
    const raw =
      tin.ingredients ??
      tin.baseIngredients ??
      tin.tinIngredients ??
      tin.items ??
      [];
    if (typeof raw === 'string') {
      return raw.split('\n').map((s) => s.trim()).filter(Boolean);
    }
    if (Array.isArray(raw)) {
      return raw
        .map((item) => {
          if (typeof item === 'string') return item.trim();
          if (!item || typeof item !== 'object') return '';
          const name = item.name ?? item.ingredient ?? '';
          const qty = item.qty ?? item.quantity ?? item.amount ?? '';
          const unit = item.unit ?? '';
          return `${name}${qty !== '' ? `: ${qty}` : ''}${unit ? ` ${unit}` : ''}`.trim();
        })
        .filter(Boolean);
    }
    return [];
  }

  function getMethodLines(recipe) {
    if (!recipe || typeof recipe !== 'object') return [];
    const raw =
      recipe.methodSteps ??
      recipe.method ??
      recipe.steps ??
      recipe.instructions ??
      recipe.directions ??
      recipe.bakingMethod ??
      '';
    if (Array.isArray(raw)) {
      return raw
        .map((step) => {
          if (typeof step === 'string') return step.trim();
          if (!step || typeof step !== 'object') return '';
          return String(step.text ?? step.step ?? step.description ?? '').trim();
        })
        .filter(Boolean);
    }
    if (typeof raw === 'string') {
      return raw.split('\n').map((s) => s.trim()).filter(Boolean);
    }
    return [];
  }

  function getActiveRecipe() {
    if (typeof window.getActiveRecipeObj === 'function') {
      try {
        const r = window.getActiveRecipeObj();
        if (r) return r;
      } catch (_) {}
    }
    return (
      window.currentRecipe ||
      window.activeRecipe ||
      (Array.isArray(window.recipes) ? window.recipes[0] : null)
    );
  }

  function findRecipeModalRoot(start) {
    const candidates = [
      start,
      document.querySelector('[role="dialog"]'),
      ...[...document.querySelectorAll('div, section, form')].filter((el) =>
        /method steps \(one per line\)/i.test(el.textContent || '') &&
        el.querySelector('textarea')
      ),
    ].filter(Boolean);
    return candidates[0] || document;
  }

  function relabelEditModal(root) {
    const headings = root.querySelectorAll('h1, h2, h3, [data-modal-title]');
    headings.forEach((h) => {
      if (/create new recipe/i.test((h.textContent || '').trim())) {
        h.textContent = 'Edit Recipe';
      }
    });

    const buttons = root.querySelectorAll('button, [role="button"]');
    buttons.forEach((btn) => {
      if (/save new recipe/i.test((btn.textContent || '').trim())) {
        btn.textContent = 'Save Changes';
      }
    });
  }

  function syncMethodTextarea(root, recipe) {
    const textareas = [...root.querySelectorAll('textarea')];
    const methodTa = textareas.find((ta) => {
      const labelText = [
        ta.getAttribute('aria-label') || '',
        ta.getAttribute('placeholder') || '',
        ta.id || '',
        ta.name || '',
        ta.closest('div')?.textContent || '',
      ].join(' ');
      return /method steps/i.test(labelText);
    });

    if (!methodTa || methodTa.value.trim()) return;
    const lines = getMethodLines(recipe);
    if (!lines.length) return;

    methodTa.value = lines.join('\n');
    methodTa.dispatchEvent(new Event('input', { bubbles: true }));
    methodTa.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function syncEditRecipeTinTextareas(modal) {
    const root = findRecipeModalRoot(modal);
    const recipe = getActiveRecipe();
    relabelEditModal(root);

    const textareas = [...root.querySelectorAll('textarea')].filter((ta) =>
      /456g butter|546ml double cream/i.test(ta.placeholder || '')
    );
    const tins = recipe?.tins || recipe?.tinSizes || [];

    textareas.forEach((ta, idx) => {
      const lines = getIngredientLines(tins[idx] || tins[0]);
      if (lines.length && !ta.value.trim()) {
        ta.value = lines.join('\n');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ta.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    syncMethodTextarea(root, recipe);
  }

  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest('button, [role="button"]');
    if (!btn) return;
    const label = (btn.textContent || '').trim();
    if (/edit recipe/i.test(label)) {
      setTimeout(() => syncEditRecipeTinTextareas(), 120);
      setTimeout(() => syncEditRecipeTinTextareas(), 350);
    }
  });

  window.BakeryRecipeModal = { syncEditRecipeTinTextareas };
  // --- Custom "+ Tin" Picker (replaces browser prompt without editing index.html) ---
 function getAllKnownTinSizes() {
    const seen = new Set();
    const list = [];

    const addName = (raw) => {
      if (!raw) return;
      const name = (typeof raw === 'string'
        ? raw
        : (raw.name || raw.label || raw.size || raw.tinName || raw.title || '')
      ).trim();
      const key = name.toLowerCase();
      if (name && !seen.has(key)) {
        seen.add(key);
        list.push(name);
      }
    };

    const scanTinCollection = (col) => {
      if (!col) return;
      if (Array.isArray(col)) {
        col.forEach((item) => {
          if (typeof item === 'string') addName(item);
          else if (item && typeof item === 'object') {
            addName(item.name || item.label || item.size || item.tinName || item.title);
          }
        });
      } else if (typeof col === 'object') {
        Object.entries(col).forEach(([key, val]) => {
          if (val && typeof val === 'object') {
            addName(val.name || val.label || val.size || val.tinName || key);
          } else {
            addName(key);
          }
        });
      }
    };

    const scanRecipe = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      scanTinCollection(obj.tinSizes);
      scanTinCollection(obj.tins);
      scanTinCollection(obj.sizes);
      scanTinCollection(obj.batches);

      const flavours = obj.flavours;
      if (Array.isArray(flavours)) {
        flavours.forEach(scanRecipe);
      } else if (flavours && typeof flavours === 'object') {
        Object.values(flavours).forEach(scanRecipe);
      }
    };

    let recipeList = [];
    try {
      if (typeof recipes !== 'undefined' && Array.isArray(recipes)) {
        recipeList = recipes;
      } else if (Array.isArray(window.recipes)) {
        recipeList = window.recipes;
      } else if (recipes && typeof recipes === 'object') {
        recipeList = Object.values(recipes);
      }
    } catch (_) {}

    recipeList.forEach(scanRecipe);

    return list.sort((a, b) => a.localeCompare(b));
  }
  function triggerNativeAddTin(btn, chosenName) {
    const originalPrompt = window.prompt;
    window.__bypassTinPicker = true;
    window.prompt = () => chosenName;
    try {
      btn.click();
    } finally {
      window.prompt = originalPrompt;
      window.__bypassTinPicker = false;
    }
  }

  function openTinPicker(btn) {
    const existing = document.getElementById('bakeryTinPickerOverlay');
    if (existing) existing.remove();

    const sizes = getAllKnownTinSizes();
    const overlay = document.createElement('div');
    overlay.id = 'bakeryTinPickerOverlay';
    overlay.className = 'fixed inset-0 z-[9999] bg-stone-900/70 flex items-center justify-center p-4';

    const optionsHtml = sizes.length
      ? sizes
          .map(
            (s) =>
              `<button type="button" data-tin-choice="${s.replace(/"/g, '&quot;')}" class="w-full text-left px-3 py-2 rounded-lg border border-stone-200 hover:bg-amber-50 hover:border-amber-400 text-sm text-stone-800 transition">${s}</button>`
          )
          .join('')
      : '<p class="text-xs text-stone-400 italic">No existing tin sizes found yet.</p>';

    overlay.innerHTML = `
      <div class="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-stone-200 space-y-4">
        <div>
          <h3 class="text-lg font-bold text-stone-900">Add Tin Size</h3>
          <p class="text-xs text-stone-500 mt-0.5">Choose an existing tin from your build or enter a new one.</p>
        </div>

        <div class="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          ${optionsHtml}
        </div>

        <div class="border-t border-stone-200 pt-3 space-y-2">
          <label class="block text-xs font-semibold text-stone-600">Or enter a new tin size:</label>
          <input id="bakeryCustomTinInput" type="text" placeholder="e.g. 8-inch Round" class="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
        </div>

        <div class="flex justify-end gap-2 pt-1">
          <button type="button" id="bakeryTinCancelBtn" class="px-3 py-1.5 rounded-lg border border-stone-300 text-sm text-stone-700 hover:bg-stone-50">Cancel</button>
          <button type="button" id="bakeryTinAddBtn" class="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold">Add Tin</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const close = () => overlay.remove();
    overlay.querySelector('#bakeryTinCancelBtn').addEventListener('click', close);
    overlay.addEventListener('click', (ev) => {
      if (ev.target === overlay) close();
    });

    overlay.querySelectorAll('[data-tin-choice]').forEach((choiceBtn) => {
      choiceBtn.addEventListener('click', () => {
        const chosen = choiceBtn.getAttribute('data-tin-choice');
        close();
        if (chosen) triggerNativeAddTin(btn, chosen);
      });
    });

    const customInput = overlay.querySelector('#bakeryCustomTinInput');
    const submitCustom = () => {
      const val = (customInput.value || '').trim();
      if (!val) {
        customInput.focus();
        return;
      }
      close();
      triggerNativeAddTin(btn, val);
    };

    overlay.querySelector('#bakeryTinAddBtn').addEventListener('click', submitCustom);
    customInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') submitCustom();
    });
  }

  document.addEventListener(
    'click',
    (e) => {
      if (window.__bypassTinPicker) return;
      const btn = e.target && e.target.closest('button, [role="button"]');
      if (!btn) return;
      const label = (btn.textContent || '').replace(/\s+/g, ' ').trim();
      if (/^\+\s*tin$/i.test(label)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        openTinPicker(btn);
      }
    },
    true
  );
})();
