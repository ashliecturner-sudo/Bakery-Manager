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
})();