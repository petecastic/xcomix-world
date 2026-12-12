/* Home-screen hint for phones and tablets, plus service worker registration. */
(function () {
  var DISMISS_KEY = 'xcomix-a2hs';
  var standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  var deferredPrompt = null;

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
    });
  }

  var style = document.createElement('style');
  style.textContent = [
    '.pwa-hint{align-self:stretch;box-sizing:border-box;width:100%;margin:16px 0 0;background:#1d1633;color:#fff;border:3px solid #000;border-radius:16px;box-shadow:4px 4px 0 #ff2e63;padding:12px 14px 14px;font:16px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif}',
    '.pwa-hint-title{margin:0;font-weight:800}',
    '.pwa-hint-how{margin:6px 0 0}',
    '.pwa-hint-how strong,.pwa-share{color:#ffd400}',
    '.pwa-share{display:inline-block;width:1.05em;height:1.05em;vertical-align:-0.15em;margin-right:0.15em}',
    '.pwa-hint-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}',
    '.pwa-hint-install,.pwa-hint-dismiss{font:800 1rem/1 system-ui,-apple-system,"Segoe UI",sans-serif;min-height:48px;min-width:48px;padding:12px 16px;border-radius:12px;cursor:pointer}',
    '.pwa-hint-install{flex:1 1 auto;color:#120c24;background:#ffd400;border:3px solid #000;box-shadow:3px 3px 0 #ff2e63}',
    '.pwa-hint-dismiss{flex:0 1 auto;color:#fff;background:transparent;border:2px solid #c9c3d8}',
    '.pwa-hint-install:focus-visible,.pwa-hint-dismiss:focus-visible{outline:3px solid #ffd400;outline-offset:3px}',
    '@media (prefers-reduced-motion:no-preference){.pwa-hint{animation:pwa-in 160ms ease-out}@keyframes pwa-in{from{opacity:0}to{opacity:1}}}',
    '@media (forced-colors:active){.pwa-hint,.pwa-hint-install,.pwa-hint-dismiss{border:2px solid ButtonText;box-shadow:none;background:ButtonFace;color:ButtonText}}',
    '@media print{.pwa-hint{display:none !important}}'
  ].join('');
  document.head.appendChild(style);

  function dismissed() {
    try { return localStorage.getItem(DISMISS_KEY) === '1'; }
    catch (error) { return false; }
  }

  function rememberDismiss() {
    try { localStorage.setItem(DISMISS_KEY, '1'); }
    catch (error) {}
  }

  function platform() {
    var ua = navigator.userAgent || '';
    var ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var android = /Android/i.test(ua);
    var phoneSized = window.matchMedia('(max-width: 820px)').matches && window.matchMedia('(pointer: coarse)').matches;
    return { ios: ios, show: ios || android || phoneSized };
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function removeHint() {
    var hint = document.querySelector('.pwa-hint');
    if (hint) hint.remove();
    document.removeEventListener('keydown', onKey);
  }

  function onKey(event) {
    if (event.key === 'Escape') {
      rememberDismiss();
      removeHint();
    }
  }

  function showHint(mode) {
    if (document.querySelector('.pwa-hint')) return;

    var hint = el('div', 'pwa-hint');
    hint.setAttribute('role', 'region');
    hint.setAttribute('aria-labelledby', 'pwa-hint-title');

    var title = el('p', 'pwa-hint-title', 'Add X-COMIX to your home screen');
    title.id = 'pwa-hint-title';
    hint.appendChild(title);

    if (mode === 'ios') {
      var how = el('p', 'pwa-hint-how');
      how.appendChild(document.createTextNode('Tap '));
      var icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('class', 'pwa-share');
      icon.setAttribute('viewBox', '0 0 24 24');
      icon.setAttribute('aria-hidden', 'true');
      icon.setAttribute('focusable', 'false');
      var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('fill', 'currentColor');
      path.setAttribute('d', 'M12 3.2 16.6 7.8 15.2 9.2 13 7v8h-2V7L8.8 9.2 7.4 7.8 12 3.2zM6 11h2v8h8v-8h2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-8z');
      icon.appendChild(path);
      how.appendChild(icon);
      how.appendChild(el('strong', '', 'Share'));
      how.appendChild(document.createTextNode(', then '));
      how.appendChild(el('strong', '', 'Add to Home Screen'));
      how.appendChild(document.createTextNode('.'));
      hint.appendChild(how);
    }

    var actions = el('div', 'pwa-hint-actions');
    if (mode === 'android') {
      var install = el('button', 'pwa-hint-install', 'Install app');
      install.type = 'button';
      install.addEventListener('click', function () {
        if (!deferredPrompt) return;
        var promptEvent = deferredPrompt;
        deferredPrompt = null;
        install.disabled = true;
        var pending = promptEvent.prompt();
        if (pending && pending.catch) pending.catch(function () {});
        promptEvent.userChoice.then(function () {
          rememberDismiss();
          removeHint();
        }).catch(function () {
          install.disabled = false;
        });
      });
      actions.appendChild(install);
    }

    var dismiss = el('button', 'pwa-hint-dismiss', 'Not now');
    dismiss.type = 'button';
    dismiss.addEventListener('click', function () {
      rememberDismiss();
      removeHint();
    });
    actions.appendChild(dismiss);
    hint.appendChild(actions);

    var header = document.querySelector('.wrap header');
    if (header && header.parentNode) header.insertAdjacentElement('afterend', hint);
    else document.body.appendChild(hint);
    document.addEventListener('keydown', onKey);
  }

  if (standalone || dismissed()) return;

  var info = platform();
  if (info.ios && info.show) {
    window.setTimeout(function () {
      if (!dismissed() && !standalone) showHint('ios');
    }, 400);
  }

  window.addEventListener('beforeinstallprompt', function (event) {
    var current = platform();
    if (standalone || dismissed() || current.ios || !current.show) return;
    event.preventDefault();
    deferredPrompt = event;
    showHint('android');
  });

  window.addEventListener('appinstalled', function () {
    rememberDismiss();
    removeHint();
  });
})();
