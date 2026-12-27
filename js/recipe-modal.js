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
})();
