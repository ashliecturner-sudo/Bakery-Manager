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

  function syncEditRecipeTinTextareas(modal) {
    const root = modal || document;
    const textareas = [...root.querySelectorAll('textarea')].filter((ta) =>
      /456g butter|546ml double cream/i.test(ta.placeholder || '')
    );
    if (!textareas.length) return;

    const recipe = getActiveRecipe();
    const tins = recipe?.tins || recipe?.tinSizes || [];

    textareas.forEach((ta, idx) => {
      const lines = getIngredientLines(tins[idx] || tins[0]);
      if (lines.length && !ta.value.trim()) {
        ta.value = lines.join('\n');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ta.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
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
