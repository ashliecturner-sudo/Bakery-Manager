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

     if (sectionKey === 'diary') {
          const diaryItems = Array.isArray(store?.diary)
            ? store.diary
            : Object.values(store?.diary || {}).flat();
          const weekItems = Array.isArray(store?.diaryWeeks)
            ? store.diaryWeeks
            : Object.values(store?.diaryWeeks || {}).flat();

          const seen = new Set();
          const combined = [...diaryItems, ...weekItems].filter((r) => {
            if (!r) return false;
            const key = r.id || `${r.taxYear || ''}|${r.month || ''}|${r.weekCommencing || r.date || ''}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return matchesSelection(r);
          });

          const parseUkDate = (s) => {
            const str = String(s || '').trim();
            const m = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
            if (m) return new Date(`${m[3]}-${m[2]}-${m[1]}T00:00:00`).getTime() || 0;
            const t = Date.parse(str);
            return Number.isNaN(t) ? 0 : t;
          };

          const rows = combined.sort(
            (a, b) => parseUkDate(a.weekCommencing || a.date) - parseUkDate(b.weekCommencing || b.date)
          );

          if (!rows.length) {
            return `<h2>SFBB Weekly Diary &amp; 4-Weekly Review</h2>
              <p>No SFBB diary entries for this selection.</p>`;
          }

          const checkBox = (v) =>
            v === true || v === 'Yes' || v === 'checked' ? '☑' : '☐';

          const renderDayCard = (dayName, entry, accentColor) => {
            const d = entry && typeof entry === 'object' ? entry : {};
            const notesText = d.notes || 'Safe methods checked — no issues observed.';
            return `
              <div style="border:1.5px solid ${accentColor};border-radius:4px;margin-bottom:8px;overflow:hidden;break-inside:avoid;">
                <div style="padding:5px 8px;font-weight:700;font-size:12px;color:${accentColor};border-bottom:1px solid #e7e5e4;">
                  ${escPdf(dayName)}${d.dateStr ? ` <span style="font-weight:400;color:#57534e;font-size:10px;">(${escPdf(d.dateStr)})</span>` : ''}
                </div>
                <div style="padding:6px 8px;min-height:56px;font-size:11px;">
                  <div style="color:#57534e;font-size:10px;margin-bottom:4px;">Any problems or changes – what did you do?</div>
                  <div style="white-space:pre-wrap;">${escPdf(notesText)}</div>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #d6d3d1;font-size:10.5px;">
                  <div style="padding:4px 8px;border-right:1px solid #d6d3d1;">Opening checks ${checkBox(d.opening)}</div>
                  <div style="padding:4px 8px;">Closing checks ${checkBox(d.closing)}</div>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #d6d3d1;font-size:10.5px;">
                  <div style="padding:4px 8px;border-right:1px solid #d6d3d1;"><strong>Name:</strong> ${escPdf(d.name || '')}</div>
                  <div style="padding:4px 8px;"><strong>Signed:</strong> ${escPdf(d.signed || '')}</div>
                </div>
                <div style="padding:4px 8px;border-top:1px solid #e7e5e4;background:#fafaf9;font-size:9.5px;color:#57534e;">
                  Our safe methods were followed and effectively supervised today.
                </div>
              </div>`;
          };

          const renderFourWeeklyReviewPage = (cycleNum, cycleWeeks, pageNum, totalPages) => {
            const firstWk = cycleWeeks[0]?.weekCommencing || cycleWeeks[0]?.date || '';
            const lastWk = cycleWeeks[cycleWeeks.length - 1]?.weekCommencing || cycleWeeks[cycleWeeks.length - 1]?.date || '';
            const latest = cycleWeeks[cycleWeeks.length - 1] || {};
            const reviewRows = cycleWeeks
              .map(
                (w, i) => `
                  <tr>
                    <td style="font-weight:700;">Week ${i + 1}</td>
                    <td>${escPdf(w.weekCommencing || w.date || '')}</td>
                    <td>${escPdf(w.month || '')} • ${escPdf(w.taxYear || '')}</td>
                    <td>${escPdf(w.extraChecksName || w.checkedBy || 'AT')}</td>
                    <td>${escPdf(w.extraChecksNotes || w.notes || 'Safe methods checked — no issues observed.')}</td>
                    <td>${escPdf(w.extraChecksSigned || '')}</td>
                  </tr>`
              )
              .join('');

            return `
              <div class="sfbb-sheet page-break" style="break-inside:avoid;page-break-before:always;break-before:page;">
                <div style="border:2px solid #b91c1c;border-radius:4px;padding:12px;margin-bottom:10px;">
                  <div style="background:#fee2e2;color:#991b1b;font-weight:800;font-size:13px;padding:6px 10px;margin:-12px -12px 10px;border-bottom:1.5px solid #b91c1c;">
                    4-WEEKLY REVIEW • CYCLE ${cycleNum} (${escPdf(firstWk)} – ${escPdf(lastWk)})
                  </div>
                  <p style="margin:0 0 8px;font-size:11px;color:#44403c;">
                    Complete at the end of every 4 weeks to check that safe methods are working, staff training is up to date, and any recurring issues are resolved.
                  </p>
                  <table style="width:100%;border-collapse:collapse;font-size:10.5px;">
                    <thead>
                      <tr>
                        <th>Week</th><th>Commencing</th><th>Period</th><th>Checked By</th><th>Notes / Review</th><th>Signed</th>
                      </tr>
                    </thead>
                    <tbody>${reviewRows}</tbody>
                  </table>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px;font-size:11px;">
                    <div style="border:1px solid #d6d3d1;padding:8px;"><strong>Completed by:</strong> ${escPdf(latest.extraChecksName || 'AT')}</div>
                    <div style="border:1px solid #d6d3d1;padding:8px;"><strong>Signed:</strong> ${escPdf(latest.extraChecksSigned || '')}</div>
                  </div>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:10px;color:#57534e;border-top:1px solid #d6d3d1;padding-top:4px;">
                  <span>Food Standards Agency | food.gov.uk/sfbb</span>
                  <span>${pageNum} of ${totalPages}</span>
                </div>
              </div>`;
          };

          const pages = [];
          const cycleSize = 4;
          const totalCycles = Math.ceil(rows.length / cycleSize);
          const estimatedTotalPages = rows.length + totalCycles;

          rows.forEach((r, idx) => {
            const daysObj = r.days && typeof r.days === 'object' ? r.days : {};
            const leftHtml =
              `<div style="border:1.5px solid #0f766e;border-radius:4px;padding:6px 8px;margin-bottom:8px;font-size:11.5px;">
                 <strong style="color:#0f766e;">Week commencing:</strong> ${escPdf(r.weekCommencing || r.date || '')}
                 <span style="float:right;color:#57534e;font-size:10px;">${escPdf(r.month || '')} • ${escPdf(r.taxYear || '')}</span>
               </div>` +
              ['Monday', 'Tuesday', 'Wednesday', 'Thursday']
                .map((d) => renderDayCard(d, daysObj[d], '#0f766e'))
                .join('');

            const extraChecksCard = `
              <div style="border:1.5px solid #be123c;border-radius:4px;overflow:hidden;break-inside:avoid;">
                <div style="background:#ffe4e6;color:#9f1239;font-weight:800;font-size:11.5px;padding:5px 8px;border-bottom:1px solid #fda4af;">
                  EXTRA CHECKS
                </div>
                <div style="padding:6px 8px;min-height:54px;font-size:11px;">
                  <div style="color:#57534e;font-size:10px;margin-bottom:3px;">We have performed the following extra checks this week:</div>
                  <div>${escPdf(r.extraChecksNotes || '')}</div>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #d6d3d1;font-size:10.5px;">
                  <div style="padding:4px 8px;border-right:1px solid #d6d3d1;"><strong>Name:</strong> ${escPdf(r.extraChecksName || '')}</div>
                  <div style="padding:4px 8px;"><strong>Signed:</strong> ${escPdf(r.extraChecksSigned || '')}</div>
                </div>
                <div style="padding:4px 8px;border-top:1px solid #e7e5e4;background:#fafaf9;font-size:9.5px;color:#57534e;">
                  Our safe methods were followed and effectively supervised today.
                </div>
              </div>`;

            const rightHtml =
              ['Friday', 'Saturday', 'Sunday']
                .map((d) => renderDayCard(d, daysObj[d], '#0f766e'))
                .join('') + extraChecksCard;

            const currentPageNum = pages.length + 1;
            const pageBreakClass = idx > 0 ? 'page-break' : '';

            pages.push(`
              <div class="sfbb-sheet ${pageBreakClass}" style="break-inside:avoid;">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start;">
                  <div>${leftHtml}</div>
                  <div>${rightHtml}</div>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:10px;color:#57534e;border-top:1px solid #d6d3d1;padding-top:4px;margin-top:6px;">
                  <span>Food Standards Agency | food.gov.uk/sfbb</span>
                  <span>${currentPageNum} of ${estimatedTotalPages}</span>
                </div>
              </div>`);

            const isEndOfFourWeeks = (idx + 1) % cycleSize === 0;
            const isFinalWeek = idx === rows.length - 1;
            if (isEndOfFourWeeks || isFinalWeek) {
              const cycleStart = Math.floor(idx / cycleSize) * cycleSize;
              const cycleWeeks = rows.slice(cycleStart, idx + 1);
              const cycleNum = Math.floor(idx / cycleSize) + 1;
              pages.push(
                renderFourWeeklyReviewPage(cycleNum, cycleWeeks, pages.length + 1, estimatedTotalPages)
              );
            }
          });

          return pages.join('');
        }
      return renderSectionHtml(sectionKey, scope, { ...store, currentTaxYear: taxYear, currentMonth: month });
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
   @page { size: A4 portrait; margin: 10mm; }
.page-break { page-break-before: always; break-before: page; }
@media print { .no-print { display: none; } body { margin: 0; } }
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

 ['renderEhoCleaningTable', 'renderEhoTempsTable', 'renderEhoDiaryTable'].forEach((fnName) => {
    const orig = window[fnName];
    if (typeof orig !== 'function') return;
    window[fnName] = function wrappedEhoRender(...args) {
      const store = getEhoStore();
      const origTemps = store?.temps;
      const origDiary = store?.diary;
      const origDiaryWeeks = store?.diaryWeeks;

      if (store && fnName === 'renderEhoTempsTable' && Array.isArray(origTemps)) {
        store.temps = origTemps.filter((r) => rowBelongsToCalendarMonth(r, store.currentTaxYear, store.currentMonth));
      }
      if (store && fnName === 'renderEhoDiaryTable') {
        const filteredDiary = Array.isArray(origDiary)
          ? origDiary.filter((r) => rowBelongsToCalendarMonth(r, store.currentTaxYear, store.currentMonth))
          : [];
        const filteredWeeks = Array.isArray(origDiaryWeeks)
     ? origDiaryWeeks.filter((r) => {
         if (!r) return false;
         if (store.currentTaxYear && r.taxYear && r.taxYear !== store.currentTaxYear) return false;
         const probe = Object.assign({}, r, { date: r.date || r.weekCommencing || '' });
         return rowBelongsToCalendarMonth(probe, store.currentTaxYear, store.currentMonth);
       })
     : [];
   store.diary = filteredDiary.length ? filteredDiary : filteredWeeks;
      }

      try {
        return orig.apply(this, args);
      } finally {
        if (store && fnName === 'renderEhoTempsTable' && Array.isArray(origTemps)) store.temps = origTemps;
        if (store && fnName === 'renderEhoDiaryTable') {
          if (Array.isArray(origDiary)) store.diary = origDiary;
          if (Array.isArray(origDiaryWeeks)) store.diaryWeeks = origDiaryWeeks;
        }
        if (fnName === 'renderEhoCleaningTable') {
          const tb = document.getElementById('ehoCleaningTableBody');
          if (tb) delete tb.dataset.weeklyGrouped;
          enhanceEhoCleaningIntoWeeks();
        }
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