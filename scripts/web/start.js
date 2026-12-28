(() => {
  // Installability may be reported before the profile or the “Mine” screen is mounted.
  window.addEventListener('beforeinstallprompt', (event) => {
    window.dutInstall = event;
  });
  window.addEventListener('appinstalled', () => {
    delete window.dutInstall;
  });
  const status = (value) => {
    document.documentElement.dataset.dutCache = value;
    window.dispatchEvent(new Event('dutcache'));
  };
  setTimeout(() => {
    const boot = document.getElementById('boot');
    if (!boot) return;
    const retry = document.createElement('a');
    retry.href = './';
    retry.textContent = '加载时间较长，请检查网络和浏览器存储后重试';
    boot.appendChild(retry);
  }, 12000);
  if (!window.isSecureContext || !('serviceWorker' in navigator)) {
    status('unavailable');
    return;
  }
  const sw = navigator.serviceWorker;
  sw.register('./sw.js', { scope: './', updateViaCache: 'none' })
    .then((reg) => {
      const update = () => {
        const expected = new URL('./sw.js', document.baseURI).href;
        if (reg.waiting && reg.active) {
          status('waiting');
          return;
        }
        if (sw.controller?.scriptURL === expected && reg.active?.state === 'activated') {
          status('ready');
          return;
        }
        status(reg.installing || reg.active ? 'loading' : 'unavailable');
      };
      const watch = () => {
        reg.installing?.addEventListener('statechange', update);
        update();
      };
      sw.addEventListener('controllerchange', update);
      reg.addEventListener('updatefound', watch);
      sw.ready.then(update);
      watch();
    })
    .catch(() => status('unavailable'));
})();
