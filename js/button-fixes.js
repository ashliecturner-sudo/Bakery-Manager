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

    const table = document.querySelector('#tab-eho table');
    return `<h2>EHO Compliance Summary</h2>${table ? table.outerHTML : '<p>No summary table available on this tab.</p>'}`;
  }
function renderCleaningPdfByWeeks(rows, years, months, scope) {
    const targetYears = scope === 'year' ? years : [years[0]].filter(Boolean);
    const targetMonths =
      scope === 'year'
        ? UK_TAX_MONTHS
        : months.length
          ? months
          : [UK_TAX_MONTHS[8]];

    const dayKeys = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
    const blocks = [];

    targetYears.forEach((yr) => {
      targetMonths.forEach((mo) => {
        const { weeks } = buildMonthWeeks(yr, mo);
        const monthRows = rows.filter((r) => {
          const yrOk = !r.taxYear || r.taxYear === yr;
          const moOk = !r.month || String(r.month).toLowerCase() === mo.toLowerCase();
          return yrOk && moOk;
        });

        if (!monthRows.length) return;

        const weekCount = Math.min(weeks.length || 4, 5);
        const chunkSize = Math.max(1, Math.ceil(monthRows.length / weekCount));
        let html = `<h3>${escPdf(mo)} • ${escPdf(yr)}</h3>`;

        weeks.forEach((wk, idx) => {
          const slice = monthRows.slice(idx * chunkSize, (idx + 1) * chunkSize);
          if (!slice.length) return;

          const body = slice
            .map((r) => {
              const cells = wk.days
                .map((d, dIdx) => {
                  if (!d) return '<td style="background:#f5f5f4;color:#a8a29e;text-align:center;">—</td>';
                  return `<td style="text-align:center;">${r[dayKeys[dIdx]] ? '✓' : ''}</td>`;
                })
                .join('');
              return `<tr>
                <td>${escPdf(r.area || r.item || '')}</td>
                <td>${escPdf(r.frequency || '')}</td>
                ${cells}
                <td>${escPdf(r.checkedBy || '')}</td>
              </tr>`;
            })
            .join('');

          html += `<div style="margin-bottom:10px;">
            <div style="font-weight:700;font-size:12px;margin:6px 0 4px;">Week ${wk.weekNum} • ${escPdf(wk.rangeLabel)}</div>
            <table>
              <thead><tr><th>Area / Item</th><th>Frequency</th><th>Mon</th><th>Tue</th><th>Wed</th><th>Thu</th><th>Fri</th><th>Sat</th><th>Sun</th><th>Checked By</th></tr></thead>
              <tbody>${body}</tbody>
            </table>
          </div>`;
        });

        blocks.push(html);
      });
    });

    const content = blocks.length
      ? blocks.join('')
      : '<table><tbody><tr><td>No cleaning logs for this selection.</td></tr></tbody></table>';

    return `<h2>Kitchen Cleaning Schedule &amp; Logs</h2>${content}`;
  }

  function normalizeDiaryEntryMap(store) {
    const raw = [];
    if (Array.isArray(store?.diary)) raw.push(...store.diary);
    else if (store?.diary && typeof store.diary === 'object') raw.push(...Object.values(store.diary).flat());
    if (Array.isArray(store?.diaryWeeks)) raw.push(...store.diaryWeeks);
    else if (store?.diaryWeeks && typeof store.diaryWeeks === 'object') raw.push(...Object.values(store.diaryWeeks).flat());

    const byDate = new Map();
    raw.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      const daysObj = item.days && typeof item.days === 'object' ? item.days : null;
      if (daysObj) {
        Object.entries(daysObj).forEach(([dayName, entry]) => {
          const d = entry && typeof entry === 'object' ? entry : {};
          const key = d.date || d.iso || item.weekCommencing || item.date;
          if (key) byDate.set(String(key), { ...d, _dayName: dayName });
        });
      }
      const key = item.date || item.weekCommencing;
      if (key && !byDate.has(String(key))) byDate.set(String(key), item);
    });
    return byDate;
  }

  function renderDiaryDayBox(dayInfo, savedEntry, isLeft) {
    const active = Boolean(dayInfo);
    const label = active ? `${dayInfo.dayName} (${dayInfo.label})` : `${isLeft ? 'Out of month' : 'Out of month'} —`;
    const notes = active ? escPdf(savedEntry?.notes || '') : '';
    const openingChecked = active && (savedEntry?.opening === true || savedEntry?.opening === 'Yes') ? 'checked' : '';
    const closingChecked = active && (savedEntry?.closing === true || savedEntry?.closing === 'Yes') ? 'checked' : '';
    const nameVal = active ? escPdf(savedEntry?.name || '') : '';
    const signedVal = active ? escPdf(savedEntry?.signed || '') : '';

    return `
      <div style="border:1.5px solid ${active ? '#0f766e' : '#d6d3d1'};border-radius:4px;margin-bottom:7px;background:${active ? '#fff' : '#f5f5f4'};opacity:${active ? '1' : '0.6'};break-inside:avoid;">
        <div style="padding:4px 8px;font-weight:700;font-size:11px;border-bottom:1px solid #e7e5e4;color:${active ? '#0f766e' : '#78716c'};">
          ${escPdf(label)}
        </div>
        <div style="padding:5px 8px;font-size:10px;color:#57534e;">
          Any problems or changes - what did you do?
          <textarea ${active ? '' : 'disabled'} rows="2" style="width:100%;margin-top:3px;border:1px solid #d6d3d1;border-radius:3px;padding:3px 5px;font-size:10.5px;font-family:inherit;resize:vertical;">${notes}</textarea>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #d6d3d1;font-size:10px;">
          <label style="padding:4px 8px;border-right:1px solid #d6d3d1;display:flex;align-items:center;gap:5px;">
            <input type="checkbox" ${active ? '' : 'disabled'} ${openingChecked}> Opening checks
          </label>
          <label style="padding:4px 8px;display:flex;align-items:center;gap:5px;">
            <input type="checkbox" ${active ? '' : 'disabled'} ${closingChecked}> Closing checks
          </label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #d6d3d1;font-size:10px;">
          <div style="padding:3px 8px;border-right:1px solid #d6d3d1;display:flex;align-items:center;gap:4px;">
            <strong>Name:</strong> <input type="text" ${active ? '' : 'disabled'} value="${nameVal}" style="width:100%;border:0;border-bottom:1px dashed #a8a29e;font-size:10px;background:transparent;">
          </div>
          <div style="padding:3px 8px;display:flex;align-items:center;gap:4px;">
            <strong>Signed:</strong> <input type="text" ${active ? '' : 'disabled'} value="${signedVal}" style="width:100%;border:0;border-bottom:1px dashed #a8a29e;font-size:10px;background:transparent;">
          </div>
        </div>
        <div style="padding:3px 8px;border-top:1px solid #e7e5e4;background:#fafaf9;font-size:9px;color:#57534e;">
          Our safe methods were followed and effectively supervised today.
        </div>
      </div>`;
  }

  function renderFourWeeklyReviewSheet(cycleNum, rangeLabel) {
    const checklist = [
      'Have you reviewed your safe methods?',
      'Has allergen information been updated to reflect any menu or ingredient changes?',
      'Have you changed any equipment or processes which change your safe methods?',
      'Have any new suppliers been recorded with contact information?',
      'Does the cleaning schedule require updating?',
      'Have new staff (if applicable) been trained in all safe methods?',
      'Do any existing staff require safe method refresher training?',
      'Are any extra opening or closing checks required?',
      'If any food complaints have been received, have they been investigated and safe methods reviewed?',
      'Have probes been calibrated in the last 4 weeks and results recorded?',
      'Have extra checks been completed and recorded weekly?',
      'Are prove it checks being completed regularly and recorded?',
    ];

    return `
      <div class="page-break" style="border:2px solid #b91c1c;border-radius:4px;padding:12px;margin-top:10px;background:#fff;">
        <div style="background:#fee2e2;color:#991b1b;font-weight:800;font-size:13px;padding:6px 10px;margin:-12px -12px 10px;border-bottom:1.5px solid #b91c1c;">
          4-WEEKLY REVIEW • CYCLE ${cycleNum} (${escPdf(rangeLabel)})
        </div>
        <p style="font-size:10.5px;color:#44403c;margin:0 0 8px;">
          Take some time to walk around the kitchen and observe whether safe methods are being followed. Complete even if no problems were found.
        </p>
        <div style="font-size:11px;margin-bottom:8px;">
          <strong>Did you observe any problems or did the same issue occur three times or more?</strong>
          <label style="margin-left:10px;"><input type="checkbox"> Yes</label>
          <label style="margin-left:10px;"><input type="checkbox"> No</label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
          <div>
            <div style="font-size:10px;font-weight:700;margin-bottom:3px;">DETAILS</div>
            <textarea rows="3" style="width:100%;border:1px solid #d6d3d1;border-radius:3px;padding:4px;font-size:10.5px;"></textarea>
          </div>
          <div>
            <div style="font-size:10px;font-weight:700;margin-bottom:3px;">WHAT DID YOU DO ABOUT IT?</div>
            <textarea rows="3" style="width:100%;border:1px solid #d6d3d1;border-radius:3px;padding:4px;font-size:10.5px;"></textarea>
          </div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:10.5px;margin-bottom:10px;">
          <thead><tr><th>SAFE METHOD CHECK LIST</th><th style="width:60px;text-align:center;">Yes</th><th style="width:60px;text-align:center;">No</th></tr></thead>
          <tbody>
            ${checklist.map((q) => `
              <tr>
                <td>${escPdf(q)}</td>
                <td style="text-align:center;"><input type="checkbox"></td>
                <td style="text-align:center;"><input type="checkbox"></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div style="font-size:10px;font-weight:700;margin-bottom:3px;">ADDITIONAL DETAILS</div>
        <textarea rows="2" style="width:100%;border:1px solid #d6d3d1;border-radius:3px;padding:4px;font-size:10.5px;margin-bottom:8px;"></textarea>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:11px;">
          <div><strong>NAME:</strong> <input type="text" style="width:75%;border:0;border-bottom:1px solid #78716c;"></div>
          <div><strong>SIGNED:</strong> <input type="text" style="width:75%;border:0;border-bottom:1px solid #78716c;"></div>
        </div>
        <div style="margin-top:8px;font-size:9.5px;color:#57534e;border-top:1px solid #d6d3d1;padding-top:4px;">
          Food Standards Agency | food.gov.uk/sfbb
        </div>
      </div>`;
  }

  function renderDiaryPdfByTemplate(store, years, months, scope) {
    const targetYears = scope === 'year' ? years : [years[0]].filter(Boolean);
    const targetMonths = scope === 'year' ? UK_TAX_MONTHS : (months.length ? months : [UK_TAX_MONTHS[8]]);
    const entryMap = normalizeDiaryEntryMap(store);
    const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const htmlBlocks = [];

    targetYears.forEach((yr) => {
      const taxStartMatch = String(yr || '').match(/^(\d{4})\s*\/\s*(\d{2,4})$/);
      const taxStartYear = taxStartMatch ? Number(taxStartMatch[1]) : 2026;
      const taxYearStartDate = new Date(taxStartYear, 3, 6); // 6 April UK tax year anchor
      let rotaDayCount = 0;
      let cycleNum = 1;
      let cycleStartLabel = '';

      targetMonths.forEach((mo) => {
        const { cal, weeks } = buildMonthWeeks(yr, mo);
        htmlBlocks.push(`<h2>SFBB Weekly Diary — ${escPdf(mo)} • ${escPdf(yr)}</h2>`);

        weeks.forEach((wk, wkIdx) => {
          const weekDays = dayNames.map((dn, idx) => {
            const d = wk.days[idx];
            if (!d) return null;
            return { ...d, dayName: dn };
          });

          const firstActive = weekDays.find(Boolean);
          const lastActive = [...weekDays].reverse().find(Boolean);
          if (!cycleStartLabel && firstActive) cycleStartLabel = firstActive.label;

          const leftHtml = [0, 1, 2, 3].map((i) => {
            const info = weekDays[i];
            const saved = info ? (entryMap.get(info.iso) || entryMap.get(info.label)) : null;
            return renderDiaryDayBox(info, saved, true);
          }).join('');

          const rightDaysHtml = [4, 5, 6].map((i) => {
            const info = weekDays[i];
            const saved = info ? (entryMap.get(info.iso) || entryMap.get(info.label)) : null;
            return renderDiaryDayBox(info, saved, false);
          }).join('');

          const extraChecksHtml = `
            <div style="border:1.5px solid #be123c;border-radius:4px;overflow:hidden;break-inside:avoid;">
              <div style="background:#ffe4e6;color:#9f1239;font-weight:800;font-size:11px;padding:4px 8px;">EXTRA CHECKS</div>
              <div style="padding:5px 8px;font-size:10px;">
                We have performed the following extra checks this week:
                <textarea rows="2" style="width:100%;margin-top:3px;border:1px solid #d6d3d1;border-radius:3px;padding:3px 5px;font-size:10.5px;"></textarea>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #d6d3d1;font-size:10px;">
                <div style="padding:3px 8px;border-right:1px solid #d6d3d1;"><strong>Name:</strong> <input type="text" style="width:70%;border:0;border-bottom:1px dashed #a8a29e;font-size:10px;"></div>
                <div style="padding:3px 8px;"><strong>Signed:</strong> <input type="text" style="width:70%;border:0;border-bottom:1px dashed #a8a29e;font-size:10px;"></div>
              </div>
              <div style="padding:3px 8px;border-top:1px solid #e7e5e4;background:#fafaf9;font-size:9px;color:#57534e;">
                Our safe methods were followed and effectively supervised today.
              </div>
            </div>`;

          htmlBlocks.push(`
            <div class="${wkIdx > 0 ? 'page-break' : ''}" style="margin-bottom:12px;">
              <div style="font-weight:700;font-size:11.5px;margin-bottom:6px;">
                Week commencing: <input type="text" value="${escPdf(wk.rangeLabel)}" style="width:210px;border:0;border-bottom:1px solid #78716c;font-weight:700;">
                <span style="float:right;color:#57534e;font-size:10px;">${escPdf(mo)} • ${escPdf(yr)} (Tax wk ${Math.min(52, Math.max(1, Math.floor((new Date(cal.year, cal.monthIndex, firstActive?.day || 1) - taxYearStartDate) / (7 * 86400000)) + 1))})</span>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start;">
                <div>${leftHtml}</div>
                <div>${rightDaysHtml}${extraChecksHtml}</div>
              </div>
            </div>`);

          const activeCountInWeek = weekDays.filter(Boolean).length;
          rotaDayCount += activeCountInWeek;

          if (rotaDayCount >= 28) {
            htmlBlocks.push(renderFourWeeklyReviewSheet(cycleNum, `${cycleStartLabel} – ${lastActive?.label || wk.rangeLabel}`));
            rotaDayCount -= 28;
            cycleNum += 1;
            cycleStartLabel = '';
          }
        });

        // Show 4-Weekly Review at month end if a partial 28-day cycle finished inside this month
        if (scope !== 'year' && rotaDayCount > 0) {
          htmlBlocks.push(renderFourWeeklyReviewSheet(cycleNum, `${cycleStartLabel || mo} (${rotaDayCount}-day partial cycle)`));
          rotaDayCount = 0;
          cycleNum += 1;
          cycleStartLabel = '';
        }
      });
    });

    return htmlBlocks.join('');
  }
  
  function openCombinedEhoPdf(selectedSections, scope, selectedYears, selectedMonths) {
    const store = getEhoStore();
    const years = Array.isArray(selectedYears) && selectedYears.length
      ? selectedYears
      : [store?.currentTaxYear || '2026/27'];
    const months = Array.isArray(selectedMonths) && selectedMonths.length
      ? selectedMonths
      : [store?.currentMonth || 'December'];

    const periodLabel =
      scope === 'year'
        ? `Tax Year(s): ${years.join(', ')} (Full Year)`
        : `${months.join(', ')} • Tax Year(s): ${years.join(', ')}`;

    const matchesSelection = (r) => {
      if (!r) return false;
      const yearOk = !r.taxYear || years.includes(r.taxYear);
      if (!yearOk) return false;
      if (scope === 'year') return true;
      const rowMonth = String(r.month || '').toLowerCase();
      return !rowMonth || months.some((m) => m.toLowerCase() === rowMonth);
    };

    const renderSectionFiltered = (sectionKey) => {
      const taxYear = years[0] || store?.currentTaxYear || '';
      const month = months[0] || store?.currentMonth || '';

      if (sectionKey === 'temps') {
        const rows = (Array.isArray(store?.temps) ? store.temps : []).filter(matchesSelection);
        const body = rows.length
          ? rows
              .map(
                (r) => `<tr>
                  <td>${escPdf(r.date)}</td>
                  <td>${escPdf(r.taxYear || '')}</td>
                  <td>${escPdf(r.month || '')}</td>
                  <td>${escPdf(r.fridgeAM ?? '')}</td>
                  <td>${escPdf(r.fridgePM ?? '')}</td>
                  <td>${escPdf(r.freezerAM ?? '')}</td>
                  <td>${escPdf(r.freezerPM ?? '')}</td>
                  <td>${escPdf(r.checkedBy || '')}</td>
                </tr>`
              )
              .join('')
          : '<tr><td colspan="8">No temperature logs for this selection.</td></tr>';

        return `<h2>Fridge &amp; Freezer Temperature Logs</h2>
          <table>
            <thead><tr><th>Date</th><th>Tax Year</th><th>Month</th><th>Fridge AM (°C)</th><th>Fridge PM (°C)</th><th>Freezer AM (°C)</th><th>Freezer PM (°C)</th><th>Checked By</th></tr></thead>
            <tbody>${body}</tbody>
          </table>`;
      }

      if (sectionKey === 'cleaning') {
        const rows = (Array.isArray(store?.cleaning) ? store.cleaning : []).filter(matchesSelection);
        return renderCleaningPdfByWeeks(rows, years, months, scope);
      }
if (sectionKey === 'diary') return '';

      return renderSectionHtml(sectionKey, scope, {
        ...store,
        currentTaxYear: taxYear,
        currentMonth: month,
      });
    };

    const sectionsHtml = selectedSections
      .map((key, idx) => `<section class="${idx > 0 ? 'page-break' : ''}">${renderSectionFiltered(key)}</section>`)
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

  const UK_TAX_MONTHS = [
    'April', 'May', 'June', 'July', 'August', 'September',
    'October', 'November', 'December', 'January', 'February', 'March',
  ];

  function resolveCalendarMonth(taxYear, monthName) {
    const match = String(taxYear || '').match(/^(\d{4})\s*\/\s*(\d{2,4})$/);
    const startYear = match ? Number(match[1]) : 2026;
    const idx = UK_TAX_MONTHS.findIndex(
      (m) => m.toLowerCase() === String(monthName || '').toLowerCase()
    );
    const safeIdx = idx >= 0 ? idx : 8;
    const calendarMonthIndex = (safeIdx + 3) % 12;
    const calendarYear = safeIdx >= 9 ? startYear + 1 : startYear;
    const daysInMonth = new Date(calendarYear, calendarMonthIndex + 1, 0).getDate();
    const firstWeekdayMon0 = (new Date(calendarYear, calendarMonthIndex, 1).getDay() + 6) % 7;

    return {
      year: calendarYear,
      monthIndex: calendarMonthIndex,
      daysInMonth,
      firstWeekdayMon0,
      monthName: UK_TAX_MONTHS[safeIdx],
    };
  }

  function buildMonthWeeks(taxYear, monthName) {
    const cal = resolveCalendarMonth(taxYear, monthName);
    const weeks = [];
    let day = 1;
    let weekNum = 1;

    while (day <= cal.daysInMonth) {
      const startCol = weekNum === 1 ? cal.firstWeekdayMon0 : 0;
      const days = [];
      for (let col = 0; col < 7; col++) {
        if (col < startCol || day > cal.daysInMonth) {
          days.push(null);
        } else {
          const dd = String(day).padStart(2, '0');
          const mm = String(cal.monthIndex + 1).padStart(2, '0');
          days.push({
            day,
            iso: `${cal.year}-${mm}-${dd}`,
            label: `${dd}/${mm}/${cal.year}`,
          });
          day++;
        }
      }
      const firstValid = days.find(Boolean);
      const lastValid = [...days].reverse().find(Boolean);
      weeks.push({
        weekNum,
        rangeLabel: firstValid && lastValid ? `${firstValid.label} – ${lastValid.label}` : `Week ${weekNum}`,
        days,
      });
      weekNum++;
    }
    return { cal, weeks };
  }

  function enhanceEhoCleaningIntoWeeks() {
    const tbody = document.getElementById('ehoCleaningTableBody');
    const store = getEhoStore();
    if (!tbody || !store) return;

    const rows = Array.from(tbody.querySelectorAll('tr'));
    if (!rows.length || tbody.dataset.weeklyGrouped === '1') return;

    const { weeks } = buildMonthWeeks(store.currentTaxYear, store.currentMonth);
    const weekCount = Math.min(weeks.length || 4, 5);
    const parsed = rows.map((tr) => {
      const cells = Array.from(tr.children);
      return {
        area: cells[0]?.textContent?.trim() || '',
        freq: cells[1]?.textContent?.trim() || '',
        checks: [2, 3, 4, 5, 6, 7, 8].map((i) => Boolean(cells[i]?.querySelector('input')?.checked)),
        actionHtml: cells[9]?.innerHTML || '—',
      };
    });

    const chunkSize = Math.max(1, Math.ceil(parsed.length / weekCount));
    const dayKeys = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
    const frag = document.createDocumentFragment();

    weeks.forEach((wk, idx) => {
      const slice = parsed.slice(idx * chunkSize, (idx + 1) * chunkSize);
      if (!slice.length) return;

      const headerTr = document.createElement('tr');
      headerTr.className = 'bg-stone-900 text-white text-xs';
      headerTr.innerHTML = `<td colspan="10" class="px-3 py-2 font-extrabold tracking-wide">Week ${wk.weekNum} • ${escPdf(wk.rangeLabel)}</td>`;
      frag.appendChild(headerTr);

      slice.forEach((item) => {
        const tr = document.createElement('tr');
        tr.className = 'border-b border-stone-200 hover:bg-stone-50';
        const dayCells = wk.days
          .map((d, dIdx) => {
            if (!d) {
              return '<td class="p-2 text-center text-stone-300 bg-stone-50">—</td>';
            }
            const checked = item.checks[dIdx] ? 'checked' : '';
            return `<td class="p-2 text-center" title="${escPdf(d.label)}"><input type="checkbox" data-week="${wk.weekNum}" data-day="${dayKeys[dIdx]}" data-date="${d.iso}" ${checked} class="rounded border-stone-300"></td>`;
          })
          .join('');

        tr.innerHTML = `
          <td class="p-2.5 font-semibold text-stone-900">${escPdf(item.area)}</td>
          <td class="p-2.5 text-stone-600 text-xs">${escPdf(item.freq)}</td>
          ${dayCells}
          <td class="p-2.5 text-center text-stone-500">${item.actionHtml}</td>
        `;
        frag.appendChild(tr);
      });
    });

    tbody.dataset.weeklyGrouped = '1';
    tbody.innerHTML = '';
    tbody.appendChild(frag);
  }

  function openEhoExportPicker(defaultScope) {
    const existing = document.getElementById('ehoPdfPickerModal');
    if (existing) existing.remove();

    const store = getEhoStore();
    const activeTab = detectActiveEhoTab();
    const taxYears = Array.isArray(store?.taxYears) && store.taxYears.length
      ? store.taxYears
      : [store?.currentTaxYear || '2026/27', '2025/26'].filter((v, i, a) => v && a.indexOf(v) === i);
    const months = ['April','May','June','July','August','September','October','November','December','January','February','March'];
    const currentMonth = store?.currentMonth || 'December';
    const currentYear = store?.currentTaxYear || taxYears[0] || '2026/27';

    const modal = document.createElement('div');
    modal.id = 'ehoPdfPickerModal';
    modal.className = 'fixed inset-0 z-50 bg-stone-900/65 backdrop-blur-sm flex items-center justify-center p-4';

    modal.innerHTML = `
      <div class="bg-white text-stone-800 max-w-lg w-full rounded-2xl p-5 shadow-2xl border border-stone-200 space-y-4">
        <div class="flex items-start justify-between border-b border-stone-200 pb-3">
          <div>
            <span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 block">EHO Compliance Pack</span>
            <h3 class="text-lg font-bold text-stone-900">Export EHO Logs (PDF)</h3>
          </div>
          <button type="button" id="ehoPdfCloseBtn" class="text-stone-400 hover:text-stone-700 text-lg font-bold leading-none">✕</button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div>
            <label for="ehoPdfScopeSelect" class="block font-bold text-stone-700 mb-1">Period</label>
            <select id="ehoPdfScopeSelect" class="w-full rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-2 font-semibold text-stone-800">
              <option value="month" ${defaultScope !== 'year' ? 'selected' : ''}>Selected Months</option>
              <option value="year" ${defaultScope === 'year' ? 'selected' : ''}>Full Tax Year(s)</option>
            </select>
          </div>

          <div class="relative">
            <span class="block font-bold text-stone-700 mb-1">Tax Years</span>
            <button type="button" id="ehoYearMenuBtn" class="w-full rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-2 font-semibold text-stone-800 flex items-center justify-between">
              <span id="ehoYearSummary" class="truncate">${escPdf(currentYear)}</span>
              <span>▾</span>
            </button>
            <div id="ehoYearMenu" class="hidden absolute left-0 right-0 mt-1 bg-white border border-stone-300 rounded-xl shadow-xl p-2 z-20 max-h-48 overflow-y-auto space-y-1">
              ${taxYears.map((y) => `
                <label class="flex items-center gap-2 px-2 py-1 rounded hover:bg-stone-100 cursor-pointer">
                  <input type="checkbox" name="ehoPdfYear" value="${escPdf(y)}" ${y === currentYear ? 'checked' : ''}>
                  <span>${escPdf(y)}</span>
                </label>
              `).join('')}
            </div>
          </div>

          <div id="ehoPdfMonthWrap" class="relative">
            <span class="block font-bold text-stone-700 mb-1">Months</span>
            <button type="button" id="ehoMonthMenuBtn" class="w-full rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-2 font-semibold text-stone-800 flex items-center justify-between">
              <span id="ehoMonthSummary" class="truncate">${escPdf(currentMonth)}</span>
              <span>▾</span>
            </button>
            <div id="ehoMonthMenu" class="hidden absolute left-0 right-0 mt-1 bg-white border border-stone-300 rounded-xl shadow-xl p-2 z-20 max-h-56 overflow-y-auto space-y-1">
              <div class="flex items-center justify-between px-2 pb-1 mb-1 border-b border-stone-100 text-[11px]">
                <button type="button" id="ehoMonthAllBtn" class="text-emerald-700 font-bold hover:underline">Select all</button>
                <button type="button" id="ehoMonthClearBtn" class="text-stone-500 font-bold hover:underline">Clear</button>
              </div>
              ${months.map((m) => `
                <label class="flex items-center gap-2 px-2 py-1 rounded hover:bg-stone-100 cursor-pointer">
                  <input type="checkbox" name="ehoPdfMonth" value="${m}" ${m.toLowerCase() === String(currentMonth).toLowerCase() ? 'checked' : ''}>
                  <span>${m}</span>
                </label>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-2 text-xs">
          <div class="font-bold uppercase tracking-wider text-stone-500 text-[10px]">Include in Single PDF (Active: ${escPdf(activeTab)})</div>
          <label class="flex items-center gap-2 font-semibold text-stone-800 cursor-pointer">
            <input type="checkbox" name="ehoPdfSec" value="diary" class="rounded border-stone-300" ${activeTab === 'diary' ? 'checked' : ''}>
            <span>SFBB Weekly Diary</span>
          </label>
          <label class="flex items-center gap-2 font-semibold text-stone-800 cursor-pointer">
            <input type="checkbox" name="ehoPdfSec" value="temps" class="rounded border-stone-300" ${activeTab === 'temps' ? 'checked' : ''}>
            <span>Fridge &amp; Freezer Temps</span>
          </label>
          <label class="flex items-center gap-2 font-semibold text-stone-800 cursor-pointer">
            <input type="checkbox" name="ehoPdfSec" value="cleaning" class="rounded border-stone-300" ${activeTab === 'cleaning' ? 'checked' : ''}>
            <span>Cleaning Logs</span>
          </label>
        </div>

        <div class="flex justify-end gap-2 pt-1">
          <button type="button" id="ehoPdfCancelBtn" class="px-4 py-2 rounded-lg border border-stone-300 bg-white text-stone-700 text-xs font-bold hover:bg-stone-50">Cancel</button>
          <button type="button" id="ehoPdfGenerateBtn" class="px-4 py-2 rounded-lg bg-stone-900 text-white text-xs font-bold hover:bg-stone-800">Generate PDF</button>
        </div>
      </div>`;

    document.body.appendChild(modal);

    const yearMenu = modal.querySelector('#ehoYearMenu');
    const monthMenu = modal.querySelector('#ehoMonthMenu');
    const scopeSelect = modal.querySelector('#ehoPdfScopeSelect');
    const monthWrap = modal.querySelector('#ehoPdfMonthWrap');

    const getCheckedYears = () => Array.from(modal.querySelectorAll('input[name="ehoPdfYear"]:checked')).map((el) => el.value);
    const getCheckedMonths = () => Array.from(modal.querySelectorAll('input[name="ehoPdfMonth"]:checked')).map((el) => el.value);

    const updateSummaries = () => {
      const yrs = getCheckedYears();
      const mos = getCheckedMonths();
      modal.querySelector('#ehoYearSummary').textContent = yrs.length ? yrs.join(', ') : 'None';
      modal.querySelector('#ehoMonthSummary').textContent = mos.length ? (mos.length > 2 ? `${mos.length} selected` : mos.join(', ')) : 'None';
    };

    const syncScope = () => {
      const isYear = scopeSelect.value === 'year';
      monthWrap.style.opacity = isYear ? '0.45' : '1';
      modal.querySelector('#ehoMonthMenuBtn').disabled = isYear;
      if (isYear) monthMenu.classList.add('hidden');
    };

    modal.querySelector('#ehoYearMenuBtn').onclick = () => {
      monthMenu.classList.add('hidden');
      yearMenu.classList.toggle('hidden');
    };
    modal.querySelector('#ehoMonthMenuBtn').onclick = () => {
      if (scopeSelect.value === 'year') return;
      yearMenu.classList.add('hidden');
      monthMenu.classList.toggle('hidden');
    };

    modal.querySelector('#ehoMonthAllBtn').onclick = () => {
      modal.querySelectorAll('input[name="ehoPdfMonth"]').forEach((el) => { el.checked = true; });
      updateSummaries();
    };
    modal.querySelector('#ehoMonthClearBtn').onclick = () => {
      modal.querySelectorAll('input[name="ehoPdfMonth"]').forEach((el) => { el.checked = false; });
      updateSummaries();
    };

    modal.querySelectorAll('input[name="ehoPdfYear"], input[name="ehoPdfMonth"]').forEach((el) => {
      el.onchange = updateSummaries;
    });

    scopeSelect.onchange = syncScope;
    updateSummaries();
    syncScope();

    const close = () => modal.remove();
    modal.querySelector('#ehoPdfCloseBtn').onclick = close;
    modal.querySelector('#ehoPdfCancelBtn').onclick = close;
    modal.querySelector('#ehoPdfGenerateBtn').onclick = () => {
      const chosenSections = Array.from(modal.querySelectorAll('input[name="ehoPdfSec"]:checked')).map((el) => el.value);
      const chosenYears = getCheckedYears();
      const chosenMonths = getCheckedMonths();
      const scope = scopeSelect.value;

      if (!chosenSections.length) {
        alert('Tick at least one EHO section to include in the PDF.');
        return;
      }
      if (!chosenYears.length) {
        alert('Tick at least one Tax Year.');
        return;
      }
      if (scope === 'month' && !chosenMonths.length) {
        alert('Tick at least one Month (or switch Period to Full Tax Year(s)).');
        return;
      }

      close();
      openCombinedEhoPdf(chosenSections, scope, chosenYears, chosenMonths);
    };
  }

  window.exportEhoLogsPDF = function exportEhoLogsPDF() {
    openEhoExportPicker('month');
  };
  window.exportEhoMonthCSV = window.exportEhoLogsPDF;
  window.exportEhoYearCSV = function exportEhoYearCSV() {
    openEhoExportPicker('year');
  };
  function rowBelongsToCalendarMonth(row, taxYear, monthName) {
    if (!row) return false;
    if (taxYear && row.taxYear && row.taxYear !== taxYear) return false;
    const cal = resolveCalendarMonth(taxYear, monthName);
    const mm = String(cal.monthIndex + 1).padStart(2, '0');
    const targetPrefix = `${cal.year}-${mm}-`;
    const ukSuffix = `/${mm}/${cal.year}`;

    const rawDate = String(row.date || row.weekCommencing || '').trim();
    if (rawDate.startsWith(targetPrefix) || rawDate.endsWith(ukSuffix)) return true;

    const rowMonth = String(row.month || '').toLowerCase();
    if (rowMonth) return rowMonth === cal.monthName.toLowerCase();
    return !rawDate;
  }

 ['renderEhoCleaningTable', 'renderEhoTempsTable'].forEach((fnName) => {
    const orig = window[fnName];
    if (typeof orig !== 'function') return;
    window[fnName] = function wrappedEhoRender(...args) {
      const store = getEhoStore();
      const origTemps = store?.temps;
      
      if (store && fnName === 'renderEhoTempsTable' && Array.isArray(origTemps)) {
        store.temps = origTemps.filter((r) => rowBelongsToCalendarMonth(r, store.currentTaxYear, store.currentMonth));
      }

      try {
        return orig.apply(this, args);
      } finally {
        if (store && fnName === 'renderEhoTempsTable' && Array.isArray(origTemps)) store.temps = origTemps;
        }
        if (fnName === 'renderEhoCleaningTable') {
          const tb = document.getElementById('ehoCleaningTableBody');
          if (tb) delete tb.dataset.weeklyGrouped;
          enhanceEhoCleaningIntoWeeks();
        }
    
    };
  });

  document.addEventListener('click', (e) => {
    if (e.target.closest('#tab-eho button, #ehoMonthButtonsRow button')) {
      setTimeout(() => {
        const tb = document.getElementById('ehoCleaningTableBody');
        if (tb) delete tb.dataset.weeklyGrouped;
        enhanceEhoCleaningIntoWeeks();
      }, 60);
    }
 });
})();