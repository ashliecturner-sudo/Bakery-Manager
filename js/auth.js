(function () {
  function initAuthGate() {
    if (typeof firebase === 'undefined' || !firebase.auth) {
      console.warn('Firebase Auth SDK not loaded yet.');
      return;
    }

    const auth = firebase.auth();

    const overlay = document.createElement('div');
    overlay.id = 'authGateOverlay';
    overlay.className = 'hidden fixed inset-0 z-[9999] bg-stone-900/95 flex items-center justify-center p-4';
    overlay.innerHTML = `
      <div class="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-stone-200 space-y-4">
        <div>
          <h2 class="text-xl font-bold text-stone-900">Bakery Manager Login</h2>
          <p class="text-xs text-stone-500 mt-1">Sign in to access your recipes and synced data.</p>
        </div>
        <div class="space-y-3">
          <input id="authEmail" type="email" placeholder="Email address" class="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-600" />
          <input id="authPassword" type="password" placeholder="Password" class="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-600" />
        </div>
        <p id="authError" class="text-xs text-red-600 hidden"></p>
        <button id="authLoginBtn" type="button" class="w-full bg-amber-700 hover:bg-amber-600 text-white font-bold py-2.5 rounded-lg text-sm transition">
          Sign In
        </button>
      </div>
    `;
    document.body.appendChild(overlay);

    const emailEl = overlay.querySelector('#authEmail');
    const passEl = overlay.querySelector('#authPassword');
    const errEl = overlay.querySelector('#authError');
    const btnEl = overlay.querySelector('#authLoginBtn');

    function doSignIn() {
      errEl.classList.add('hidden');
      const email = emailEl.value.trim();
      const pass = passEl.value;
      if (!email || !pass) {
        errEl.textContent = 'Please enter both email and password.';
        errEl.classList.remove('hidden');
        return;
      }
      btnEl.disabled = true;
      btnEl.textContent = 'Signing in...';
      auth.signInWithEmailAndPassword(email, pass)
        .catch(function (err) {
          errEl.textContent = err.message || 'Sign in failed.';
          errEl.classList.remove('hidden');
        })
        .finally(function () {
          btnEl.disabled = false;
          btnEl.textContent = 'Sign In';
        });
    }

    btnEl.addEventListener('click', doSignIn);
    passEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') doSignIn();
    });
let logoutBtn = document.getElementById('authLogoutBtn');
    if (!logoutBtn) {
      logoutBtn = document.createElement('button');
      logoutBtn.id = 'authLogoutBtn';
      logoutBtn.type = 'button';
      logoutBtn.textContent = 'Log Out';
      logoutBtn.className = 'hidden px-3 py-1.5 rounded-lg font-bold text-xs bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-600 transition cursor-pointer';
      logoutBtn.addEventListener('click', function () {
        window.__bakeryAuthBound = false;
        try {
  if (typeof firebase !== 'undefined' && firebase.database) {
    firebase.database().ref('/bakeryMasterData').off();
  }
} catch (_) {}
        auth.signOut().catch(function (err) {
          console.error('Sign out failed:', err);
        });
      });

      const syncBadge = document.getElementById('syncIndicator');
      if (syncBadge && syncBadge.parentElement) {
        syncBadge.parentElement.appendChild(logoutBtn);
      } else {
        logoutBtn.classList.add('fixed', 'bottom-4', 'right-4', 'z-[9998]');
        document.body.appendChild(logoutBtn);
      }
    }
  auth.onAuthStateChanged(function (user) {
      if (user && user.uid) {
        overlay.classList.add('hidden');
        logoutBtn.classList.remove('hidden');
        const startListener = window.bindBakeryAuthListener || window.attachBakeryListener;
      if (typeof startListener === 'function' && !window.__bakeryAuthBound) {
        window.__bakeryAuthBound = true;
        try { startListener(); } catch (_) { window.__bakeryAuthBound = false; }
      }
      } else {
        overlay.classList.remove('hidden');
        logoutBtn.classList.add('hidden');
        if (window.bakeryRef && typeof window.bakeryRef.off === 'function') { window.bakeryRef.off(); }
window.__bakeryAuthBound = false;
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAuthGate);
  } else {
    initAuthGate();
  }
})();
