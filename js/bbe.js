// Self-contained Per-Recipe BBE Shelf Life manager (no changes to existing index.html logic)
(function () {
  var STORAGE_KEY = 'ashlie_bbe_shelf_life_days_v1';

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
    // Tries common recipe dropdowns / headings on the Recipes screen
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

  function calcBBEDateString(days) {
    var n = parseInt(days, 10);
    if (isNaN(n) || n < 0) return '';
    var d = new Date();
    d.setDate(d.getDate() + n);
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function findAutoGenerateButton() {
    var btns = document.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      if (/auto\s*generate\s*label/i.test(btns[i].textContent || '')) {
        return btns[i];
      }
    }
    return null;
  }

  function ensureShelfLifeControl() {
    var btn = findAutoGenerateButton();
    if (!btn || document.getElementById('bbeShelfLifeWrap')) return;

    var wrap = document.createElement('div');
    wrap.id = 'bbeShelfLifeWrap';
    wrap.style.cssText =
      'margin: 12px 0; padding: 10px 12px; border: 1px solid #d6d3d1; border-radius: 10px; background: #fafaf9; display: flex; flex-wrap: wrap; align-items: center; gap: 10px; font-size: 13px;';

    var label = document.createElement('label');
    label.setAttribute('for', 'bbeShelfLifeInput');
    label.textContent = 'BBE Shelf Life (days for this recipe):';
    label.style.cssText = 'font-weight: 700; color: #292524;';

    var input = document.createElement('input');
    input.id = 'bbeShelfLifeInput';
    input.type = 'number';
    input.min = '0';
    input.max = '365';
    input.placeholder = 'e.g. 7';
    input.style.cssText =
      'width: 80px; padding: 5px 8px; border: 1px solid #a8a29e; border-radius: 6px; background: #fff;';

    var preview = document.createElement('span');
    preview.id = 'bbeShelfLifePreview';
    preview.style.cssText = 'color: #57534e; font-weight: 600;';

    function syncPreview() {
      var recipe = getSelectedRecipeName();
      var days = input.value.trim();
      if (days !== '') {
        var bbe = calcBBEDateString(days);
        preview.textContent = bbe ? '→ BBE: ' + bbe : '';
      } else {
        preview.textContent = recipe ? '(No shelf life set for ' + recipe + ')' : '';
      }
    }

    input.addEventListener('input', function () {
      var recipe = getSelectedRecipeName();
      if (!recipe) return;
      var map = loadShelfLives();
      if (input.value.trim() === '') {
        delete map[recipe];
      } else {
        map[recipe] = parseInt(input.value, 10);
      }
      saveShelfLives(map);
      syncPreview();
    });

    wrap.appendChild(label);
    wrap.appendChild(input);
    wrap.appendChild(preview);

    btn.parentNode.insertBefore(wrap, btn);
    refreshInputForCurrentRecipe();
  }

  function refreshInputForCurrentRecipe() {
    var input = document.getElementById('bbeShelfLifeInput');
    var preview = document.getElementById('bbeShelfLifePreview');
    if (!input || !preview) return;
    var recipe = getSelectedRecipeName();
    var map = loadShelfLives();
    if (recipe && map[recipe] !== undefined) {
      input.value = map[recipe];
      preview.textContent = '→ BBE: ' + calcBBEDateString(map[recipe]);
    } else {
      input.value = '';
      preview.textContent = recipe ? '(No shelf life set for ' + recipe + ')' : '';
    }
  }

  function injectBBEIntoLabelPreview() {
    var recipe = getSelectedRecipeName();
    var map = loadShelfLives();
    var days = recipe ? map[recipe] : undefined;
    if (days === undefined) return;

    var bbeText = 'BBE: ' + calcBBEDateString(days);
    // Avoid duplicates
    var existing = document.getElementById('autoBbeLabelLine');
    if (existing) {
      existing.textContent = bbeText;
      return;
    }

    // Look for common label modal / container IDs or classes
    var labelBox =
      document.querySelector('#ppdsLabelPreview') ||
      document.querySelector('#labelPreview') ||
      document.querySelector('.ppds-label') ||
      document.querySelector('[id*="label" i][id*="preview" i]');

    if (!labelBox) return;

    var line = document.createElement('div');
    line.id = 'autoBbeLabelLine';
    line.textContent = bbeText;
    line.style.cssText = 'font-weight: 800; font-size: 11pt; margin-top: 4px; color: #000;';
    labelBox.appendChild(line);
  }

  document.addEventListener('change', function () {
    setTimeout(refreshInputForCurrentRecipe, 50);
  });

  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('button') : null;
    if (btn && /auto\s*generate\s*label/i.test(btn.textContent || '')) {
      setTimeout(injectBBEIntoLabelPreview, 150);
    } else {
      setTimeout(ensureShelfLifeControl, 150);
    }
  });

  // Initial check after load
  setTimeout(ensureShelfLifeControl, 600);
})();
  setTimeout(ensureShelfLifeControl, 600);
})();
