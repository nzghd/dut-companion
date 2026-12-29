// Load once in the host. Its "data-page" is a deployment constant, never a location or user parameter.
(() => {
  const entry = document.currentScript.dataset.page;
  if (!entry || window.DutNotice) return;
  const url = new URL(entry);
  const loop = url.protocol === 'http:' && url.hostname === '127.0.0.1';
  if (
    url.pathname !== '/notices/' ||
    (url.protocol !== 'https:' && !loop) ||
    url.username ||
    url.password ||
    url.hash ||
    url.search ||
    url.origin === location.origin
  )
    throw Error('通知子页需要独立来源的 HTTPS 地址');
  function open() {
    const existing = document.getElementById('dut-notices-panel');
    if (existing) return;
    const overlay = document.createElement('dialog');
    overlay.id = 'dut-notices-panel';
    overlay.setAttribute('aria-label', '校园通知子页');
    const back = document.createElement('button');
    back.type = 'button';
    back.textContent = '‹  返回学院通知';
    back.onclick = () => overlay.close();
    const frame = document.createElement('iframe');
    frame.title = '校园通知';
    frame.setAttribute(
      'sandbox',
      'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads allow-forms',
    );
    frame.referrerPolicy = 'no-referrer';
    frame.setAttribute('allow', "camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'");
    frame.src = url.href;
    overlay.append(back, frame);
    document.body.append(overlay);
    overlay.addEventListener('close', () => overlay.remove(), { once: true });
    overlay.showModal();
  }
  document.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('[data-dut-notices]')) {
      e.preventDefault();
      open();
    }
  });
  window.DutNotice = Object.freeze({ open });
})();
