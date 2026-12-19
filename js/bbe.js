// Per-Recipe BBE Shelf Life (locked on recipe screen; auto-fills PPDS label)
(function () {
  var STORAGE_KEY = 'ashlie_bbe_shelf_life_days_v1';
  var isEditingShelfLife = false;

  function loadShelfLives() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch (e) {
      return {};
    }
  }

  function saveShelfLives(map) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function getSelectedRecipeName() {
    var sel =
      document.querySelector('#recipeSelect') ||
      document.querySelector('select[onchange*="Recipe"]') ||
      document.querySelector('select');
    if (sel && sel.options && sel.selectedIndex >= 0) {
      return (sel.options[sel.selectedIndex].text || sel.value || '').trim();
    }
    var h = document.querySelector('#tab-recipes h2, #tab-recipes h3');
    return h ? h.textContent.trim() : '';
  }

  function calcBBEDateSlash(days) {
    var n = parseInt(days, 10);
    if (isNaN(n) || n < 0) return '';
    var d = new Date();
    d.setDate(d.getDate() + n);
    var dd = String(d.getDate()).padStart(2, '0');
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var yyyy = d.getFullYear();
    return dd + '/' + mm + '/' + yyyy;
  }

  function findBestBeforeInput() {
    var inputs = document.querySelectorAll('input[type="text"], input:not([type])');
    for (var i = 0; i < inputs.length; i++) {
      var ph = (inputs[i].getAttribute('placeholder') || '').toLowerCase();
      var aria = (inputs[i].getAttribute('aria-label') || '').toLowerCase();
      var id = (inputs[i].id || '').toLowerCase();
      if (ph.indexOf('best before') !== -1 || aria.indexOf('best before') !== -1 || id.indexOf('bestbefore') !== -1 || id.indexOf('bbe') !== -1) {
        return inputs[i];
      }
    }
    var labels = document.querySelectorAll('label');
    for (var j = 0; j < labels.length; j++) {
      if (/best\s*before/i.test(labels[j].textContent || '')) {
        var parent = labels[j].parentElement;
        var inp = parent ? parent.querySelector('input') : null;
        if (inp) return inp;
      }
    }
    return null;
  }

  function findLabelTextarea() {
    var areas = document.querySelectorAll('textarea');
    for (var i = 0; i < areas.length; i++) {
      var ph = (areas[i].getAttribute('placeholder') || '').toLowerCase();
      var id = (areas[i].id || '').toLowerCase();
      if (ph.indexOf('ppds') !== -1 || ph.indexOf('label') !== -1 || id.indexOf('label') !== -1 || id.indexOf('ppds') !== -1) {
        return areas[i];
      }
    }
    return areas[0] || null;
  }

  function setNativeValue(el, value) {
    if (!el) return;
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function findRecipeHeaderAnchor() {
    // Anchors right next to the Manage Recipes / Delete / Bake This Now row
    var btns = document.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      if (/manage\s*recipes/i.test(btns[i].textContent || '')) {
        return btns[i].parentElement;
      }
    }
    return null;
  }

  function renderRecipeShelfLifeBadge() {
    var anchor = findRecipeHeaderAnchor();
    if (!anchor) return;

    var existing = document.getElementById('recipeBbeLockBar');
    if (existing) existing.remove();

    var recipe = getSelectedRecipeName();
    var map = loadShelfLives();
    var savedDays = recipe && map[recipe] !== undefined && !isNaN(map[recipe]) ? map[recipe] : '';
    var bbePreview = savedDays !== '' ? calcBBEDateSlash(savedDays) : '';

    var bar = document.createElement('div');
    bar.id = 'recipeBbeLockBar';
    bar.style.cssText =
      'margin-top: 10px; padding: 8px 12px; border: 1px solid #d6d3d1; border-radius: 10px; background: #fafaf9; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 13px; color: #292524;';

    if (!isEditingShelfLife) {
      var text = document.createElement('span');
      text.innerHTML =
        savedDays !== ''
          ? '🔒 <strong>BBE Shelf Life:</strong> ' + savedDays + ' days (→ ' + bbePreview + ')'
          : '🔒 <strong>BBE Shelf Life:</strong> Not set for this recipe';
      bar.appendChild(text);

      var editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.textContent = savedDays !== '' ? 'Edit Shelf Life' : 'Set Shelf Life';
      editBtn.style.cssText =
        'margin-left: auto; padding: 4px 10px; border: 1px solid #a8a29e; border-radius: 6px; background: #fff; font-weight: 600; font-size: 12px; cursor: pointer;';
      editBtn.addEventListener('click', function () {
        isEditingShelfLife = true;
        renderRecipeShelfLifeBadge();
      });
      bar.appendChild(editBtn);
    } else {
      var lbl = document.createElement('span');
      lbl.innerHTML = '<strong>BBE Shelf Life (days):</strong>';
      bar.appendChild(lbl);

      var inp = document.createElement('input');
      inp.type = 'number';
      inp.min = '0';
      inp.max = '365';
      inp.value = savedDays;
      inp.placeholder = 'e.g. 14';
      inp.style.cssText =
        'width: 80px; padding: 4px 8px; border: 1px solid #78716c; border-radius: 6px; background: #fff;';
      bar.appendChild(inp);

      var saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.textContent = 'Save & Lock';
      saveBtn.style.cssText =
        'padding: 4px 10px; border: none; border-radius: 6px; background: #b45309; color: #fff; font-weight: 600; font-size: 12px; cursor: pointer;';
      saveBtn.addEventListener('click', function () {
        var r = getSelectedRecipeName();
        if (r) {
          var m = loadShelfLives();
          var raw = inp.value.trim();
          if (raw === '') {
            delete m[r];
          } else {
            m[r] = parseInt(raw, 10);
          }
          saveShelfLives(m);
        }
        isEditingShelfLife = false;
        renderRecipeShelfLifeBadge();
        applyBBEFields();
      });
      bar.appendChild(saveBtn);

      var cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.style.cssText =
        'padding: 4px 10px; border: 1px solid #d6d3d1; border-radius: 6px; background: #fff; font-size: 12px; cursor: pointer;';
      cancelBtn.addEventListener('click', function () {
        isEditingShelfLife = false;
        renderRecipeShelfLifeBadge();
      });
      bar.appendChild(cancelBtn);
    }

    anchor.parentNode.insertBefore(bar, anchor.nextSibling);
  }

  function applyBBEFields() {
    var recipe = getSelectedRecipeName();
    var map = loadShelfLives();
    var days = recipe ? map[recipe] : undefined;
    if (days === undefined || isNaN(days)) return;

    var bbeDate = calcBBEDateSlash(days);
    if (!bbeDate) return;

    var bbInput = findBestBeforeInput();
    if (bbInput) {
      var current = (bbInput.value || '').trim();
      var batchPart = '';
      var match = current.match(/•\s*Batch\s*#?\S*/i);
      if (match) batchPart = ' ' + match[0];
      var nextVal = 'Best Before: ' + bbeDate + batchPart;
      if (current !== nextVal) {
        setNativeValue(bbInput, nextVal);
      }
    }

    var area = findLabelTextarea();
    if (area && area.value && !/best\s*before|bbe\s*:/i.test(area.value)) {
      setNativeValue(area, area.value.trim() + '\nBest Before: ' + bbeDate);
    }

    var nodes = document.querySelectorAll('div, p, span');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.children.length === 0 && /Best Before\s*\/\s*Batch:\s*—/i.test(el.textContent || '')) {
        el.textContent = 'Best Before / Batch: ' + bbeDate;
      }
    }
  }

  document.addEventListener('change', function (e) {
  if (e.target && e.target.tagName === 'SELECT') {
    isEditingShelfLife = false;
    setTimeout(function () {
      renderRecipeShelfLifeBadge();
    }, 80);
  }
});

  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!btn) return;
    if (/auto[\s-]*generate/i.test(btn.textContent || '')) {
      setTimeout(applyBBEFields, 180);
    } else if (/recipes/i.test(btn.textContent || '')) {
      setTimeout(renderRecipeShelfLifeBadge, 150);
    }
  });

  setTimeout(function () {
    renderRecipeShelfLifeBadge();
  }, 600);
})();
