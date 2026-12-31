(function () {
  let wakeLockSentinel = null;
  let recognition = null;
  let listening = false;

  function setButtonState(id, activeText, idleText, active) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = active ? activeText : idleText;
    el.classList.toggle('ring-2', active);
    el.classList.toggle('ring-amber-400', active);
  }

  window.toggleWakeLock = async function toggleWakeLock() {
    try {
      if (wakeLockSentinel) {
        await wakeLockSentinel.release();
        wakeLockSentinel = null;
        setButtonState('wakeLockBtn', 'Screen Awake', 'Screen Normal', false);
        return;
      }
      if ('wakeLock' in navigator && navigator.wakeLock.request) {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        wakeLockSentinel.addEventListener('release', () => {
          wakeLockSentinel = null;
          setButtonState('wakeLockBtn', 'Screen Awake', 'Screen Normal', false);
        });
        setButtonState('wakeLockBtn', 'Screen Awake', 'Screen Normal', true);
      } else {
        alert('Screen Wake Lock is not supported in this browser.');
      }
    } catch (err) {
      console.warn('Wake Lock error:', err);
      alert('Could not toggle Screen Wake Lock: ' + (err && err.message ? err.message : err));
    }
  };

  window.toggleVoiceListening = function toggleVoiceListening() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice commands are not supported in this browser.');
      return;
    }
    if (listening && recognition) {
      recognition.stop();
      return;
    }
    recognition = new SpeechRecognition();
    recognition.lang = 'en-GB';
    recognition.interimResults = false;
    recognition.onstart = () => {
      listening = true;
      setButtonState('voiceListenBtn', 'Voice On', 'Voice Off', true);
    };
    recognition.onend = () => {
      listening = false;
      setButtonState('voiceListenBtn', 'Voice On', 'Voice Off', false);
    };
    recognition.onerror = (e) => {
      listening = false;
      setButtonState('voiceListenBtn', 'Voice On', 'Voice Off', false);
      console.warn('Speech error:', e);
    };
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      console.log('Voice command:', transcript);
    };
    recognition.start();
  };

  function callFirstExisting(names, args) {
    const safeArgs = (args && args[0]) ? args : [{ preventDefault() {} }];
    for (const name of names) {
      if (typeof window[name] === 'function') {
return window[name].apply(window, safeArgs);      }
    }
    return false;
  }

  function submitModalFormOrFallback(handlerNames, fallbackMessage, event) {
    if (callFirstExisting(handlerNames, [event]) !== false) {
      return;
    }
    const btn = document.activeElement;
    const container = btn && btn.closest('[id*="modal" i], [id*="Modal" i], .fixed.inset-0');
    const form = container && container.querySelector('form');
    if (form) {
      form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      return;
    }
    alert(fallbackMessage);
  }

  window.submitNewIngredient = function submitNewIngredient(event) {
    submitModalFormOrFallback(
      ['saveNewIngredientFromModal', 'saveNewIngredient', 'addNewIngredient'],
      'Ingredient modal handler needs to be linked to your save function.',
      event
    );
  };

  window.submitNewBakedItem = function submitNewBakedItem(event) {
    submitModalFormOrFallback(
      ['saveNewBakedItem', 'addBakedItem', 'saveBakedStockItem'],
      'Baked item modal handler needs to be linked to your save function.',
      event
    );
  };

  window.submitNewFlavourModal = function submitNewFlavourModal(event) {
    submitModalFormOrFallback(
      ['saveNewFlavour', 'addNewFlavourPrompt', 'saveFlavourFromModal'],
      'Flavour modal handler needs to be linked to your save function.',
      event
    );
  };

  window.openCustomExportMenu = function openCustomExportMenu() {
    if (callFirstExisting(['toggleCustomExportMenu', 'openExportMenu', 'showExportModal']) !== false) {
      return;
    }
    const menu =
      document.getElementById('customExportModal') ||
      document.getElementById('customExportMenu') ||
      document.getElementById('exportMenuModal') ||
      document.querySelector('[data-export-menu]');
    if (menu) {
      menu.classList.toggle('hidden');
      return;
    }
    if (typeof window.printSelectedMarketAllergenSheet === 'function') {
      window.printSelectedMarketAllergenSheet();
    } else {
      alert('Export menu is not connected yet.');
    }
  };
 function escPdf(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function detectActiveEhoTab() {
    const buttons = Array.from(document.querySelectorAll('#tab-eho button'));
    const active = buttons.find((btn) => {
      const txt = (btn.textContent || '').toLowerCase();
      const isSubtab =
        txt.includes('sfbb') ||
        txt.includes('fridge') ||
        txt.includes('cleaning') ||
        txt.includes('allergen');
      if (!isSubtab) return false;
      const cls = btn.className || '';
      return (
        btn.getAttribute('aria-selected') === 'true' ||
        btn.getAttribute('aria-pressed') === 'true' ||
        /bg-stone-800|bg-amber-900|bg-stone-900|border-stone-900|ring-/.test(cls)
      );
    });

    const label = (active?.textContent || '').toLowerCase();
    if (label.includes('clean')) return 'cleaning';
    if (label.includes('diary') || label.includes('sfbb')) return 'diary';
    if (label.includes('allergen')) return 'allergen';
    return 'temps';
  }

  function getEhoStore() {
    if (typeof ehoData !== 'undefined' && ehoData) return ehoData;
    return window.ehoData || null;
  }

  function renderSectionHtml(sectionKey, scope, store) {
    const taxYear = store?.currentTaxYear || '';
    const month = String(store?.currentMonth || '');
    const matchPeriod = (r) => {
      if (!r) return false;
      if (taxYear && r.taxYear && r.taxYear !== taxYear) return false;
      if (scope === 'year') return true;
      return String(r.month || '').toLowerCase() === month.toLowerCase();
    };

    if (sectionKey === 'temps') {
      const rows = (Array.isArray(store?.temps) ? store.temps : []).filter(matchPeriod);
      const body = rows.length
        ? rows
            .map(
              (r) => `<tr>
                <td>${escPdf(r.date)}</td>
                <td>${escPdf(r.month)}</td>
                <td>${escPdf(r.fridgeAM ?? '')}</td>
                <td>${escPdf(r.fridgePM ?? '')}</td>
                <td>${escPdf(r.freezerAM ?? '')}</td>
                <td>${escPdf(r.freezerPM ?? '')}</td>
                <td>${escPdf(r.checkedBy || '')}</td>
              </tr>`
            )
            .join('')
        : '<tr><td colspan="7">No temperature logs for this selection.</td></tr>';

      return `<h2>Fridge &amp; Freezer Temperature Logs</h2>
        <table>
          <thead><tr><th>Date</th><th>Month</th><th>Fridge AM (°C)</th><th>Fridge PM (°C)</th><th>Freezer AM (°C)</th><th>Freezer PM (°C)</th><th>Checked By</th></tr></thead>
          <tbody>${body}</tbody>
        </table>`;
    }

    if (sectionKey === 'cleaning') {
      const rows = (Array.isArray(store?.cleaning) ? store.cleaning : []).filter(matchPeriod);
      const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
      const body = rows.length
        ? rows
            .map(
              (r) => `<tr>
                <td>${escPdf(r.area || r.item || '')}</td>
                <td>${escPdf(r.frequency || '')}</td>
                ${days.map((d) => `<td>${r[d] ? '✓' : ''}</td>`).join('')}
                <td>${escPdf(r.checkedBy || '')}</td>
              </tr>`
            )
            .join('')
        : '<tr><td colspan="10">No cleaning logs for this selection.</td></tr>';

      return `<h2>Kitchen Cleaning Schedule &amp; Logs</h2>
        <table>
          <thead><tr><th>Area / Item</th><th>Frequency</th><th>Mon</th><th>Tue</th><th>Wed</th><th>Thu</th><th>Fri</th><th>Sat</th><th>Sun</th><th>Checked By</th></tr></thead>
          <tbody>${body}</tbody>
        </table>`;
    }

    if (sectionKey === 'diary') {
      const rawDiary = store?.diary;
      const rows = Array.isArray(rawDiary)
        ? rawDiary.filter(matchPeriod)
        : Object.values(rawDiary || {}).flat().filter(matchPeriod);

      const body = rows.length
        ? rows
            .map(
              (r) => `<tr>
                <td>${escPdf(r.weekCommencing || r.date || '')}</td>
                <td>${escPdf(r.month || '')}</td>
                <td>${escPdf(r.checkedBy || 'AT')}</td>
                <td>${escPdf(r.notes || 'Safe methods checked - no issues observed.')}</td>
              </tr>`
            )
            .join('')
        : '<tr><td colspan="4">No SFBB diary entries for this selection.</td></tr>';

      return `<h2>SFBB Weekly Diary &amp; 4-Weekly Review</h2>
        <table>
          <thead><tr><th>Week Commencing</th><th>Month</th><th>Checked By</th><th>Notes</th></tr></thead>
          <tbody>${body}</tbody>
        </table>`;
    }

    const table = document.querySelector('#tab-eho table');
    return `<h2>EHO Compliance Summary</h2>${table ? table.outerHTML : '<p>No summary table available on this tab.</p>'}`;
  }

  function openCombinedEhoPdf(selectedSections, scope) {
    const store = getEhoStore();
    const taxYear = store?.currentTaxYear || 'Current Year';
    const month = store?.currentMonth || 'Current Month';
    const periodLabel = scope === 'year' ? `Tax Year ${taxYear} (Full Year)` : `${month} • ${taxYear}`;

    const sectionsHtml = selectedSections
      .map((key, idx) => `<section class="${idx > 0 ? 'page-break' : ''}">${renderSectionHtml(key, scope, store)}</section>`)
      .join('');

    const win = window.open('', '_blank', 'width=960,height=720');
    if (!win) {
      alert('Pop-up blocked. Allow pop-ups for this site to download the PDF.');
      return;
    }

    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>EHO Compliance Pack - ${escPdf(periodLabel)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #1c1917; margin: 24px; font-size: 12px; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .meta { color: #57534e; margin-bottom: 18px; }
    h2 { font-size: 15px; margin: 18px 0 8px; border-bottom: 1px solid #d6d3d1; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th, td { border: 1px solid #d6d3d1; padding: 6px 8px; text-align: left; }
    th { background: #f5f5f4; font-weight: 700; }
    .page-break { page-break-before: always; }
    @media print { .no-print { display: none; } body { margin: 12mm; } }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:12px;">
    <button onclick="window.print()" style="padding:8px 14px;font-weight:700;cursor:pointer;">Save / Print as PDF</button>
  </div>
  <h1>Ashlie Bakes Cakes — EHO Compliance Pack</h1>
  <div class="meta">${escPdf(periodLabel)} • Generated ${escPdf(new Date().toLocaleString('en-GB'))}</div>
  ${sectionsHtml}
</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  }

  function openEhoExportPicker(defaultScope) {
    const existing = document.getElementById('ehoPdfPickerModal');
    if (existing) existing.remove();

    const activeTab = detectActiveEhoTab();
    const modal = document.createElement('div');
    modal.id = 'ehoPdfPickerModal';
    modal.style.cssText =
      'position:fixed;inset:0;z-index:9999;background:rgba(28,25,23,0.65);display:flex;align-items:center;justify-content:center;padding:16px;';

    modal.innerHTML = `
      <div style="background:#fff;color:#1c1917;max-width:440px;width:100%;border-radius:16px;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,0.3);font-family:inherit;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h3 style="margin:0;font-size:18px;font-weight:800;">Export EHO Pack (Single PDF)</h3>
          <button type="button" id="ehoPdfCloseBtn" style="border:none;background:none;font-size:20px;cursor:pointer;">✕</button>
        </div>
        <p style="margin:0 0 14px;font-size:13px;color:#57534e;">
          Active tab detected: <strong>${escPdf(activeTab)}</strong>. Tick everything you want combined into one PDF.
        </p>
        <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;font-size:14px;">
          <label><input type="checkbox" name="ehoPdfSec" value="diary" ${activeTab === 'diary' ? 'checked' : ''}> SFBB Weekly Diary</label>
          <label><input type="checkbox" name="ehoPdfSec" value="temps" ${activeTab === 'temps' ? 'checked' : ''}> Fridge &amp; Freezer Temps</label>
          <label><input type="checkbox" name="ehoPdfSec" value="cleaning" ${activeTab === 'cleaning' ? 'checked' : ''}> Cleaning Logs</label>
        </div>
        <div style="margin-bottom:16px;font-size:13px;">
          <label style="margin-right:14px;"><input type="radio" name="ehoPdfScope" value="month" ${defaultScope === 'month' ? 'checked' : ''}> Current Month</label>
          <label><input type="radio" name="ehoPdfScope" value="year" ${defaultScope === 'year' ? 'checked' : ''}> Full Tax Year</label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" id="ehoPdfCancelBtn" style="padding:8px 14px;border-radius:8px;border:1px solid #d6d3d1;background:#fff;cursor:pointer;">Cancel</button>
          <button type="button" id="ehoPdfGenerateBtn" style="padding:8px 14px;border-radius:8px;border:none;background:#1c1917;color:#fff;font-weight:700;cursor:pointer;">Generate Combined PDF</button>
        </div>
      </div>`;

    document.body.appendChild(modal);

    const close = () => modal.remove();
    modal.querySelector('#ehoPdfCloseBtn').onclick = close;
    modal.querySelector('#ehoPdfCancelBtn').onclick = close;
    modal.querySelector('#ehoPdfGenerateBtn').onclick = () => {
      const chosen = Array.from(modal.querySelectorAll('input[name="ehoPdfSec"]:checked')).map((el) => el.value);
      const scope = modal.querySelector('input[name="ehoPdfScope"]:checked')?.value || defaultScope;
      if (!chosen.length) {
        alert('Tick at least one EHO section to include in the PDF.');
        return;
      }
      close();
      openCombinedEhoPdf(chosen, scope);
    };
  }

  window.exportEhoMonthCSV = function exportEhoMonthCSV() {
    openEhoExportPicker('month');
  };

  window.exportEhoYearCSV = function exportEhoYearCSV() {
    openEhoExportPicker('year');
  };
})();