/* Install app: opens straight into the 3D studio, with a floating "Install app" button in the browser */
(function () {
  if (new URLSearchParams(location.search).get('app') === 'studio') {
    window.addEventListener('load', () => setTimeout(() => { if (typeof navigate === 'function') navigate('studio'); }, 300));
  }
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return;
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  let prompt = null;
  const bar = document.createElement('div');
  bar.id = 'install-bar';
  bar.style.cssText = 'position:fixed;right:16px;bottom:72px;z-index:9999;display:flex;background:#1d4ed8;color:#fff;border-radius:99px;box-shadow:0 8px 24px #0004;font:700 14px system-ui,sans-serif';
  bar.innerHTML = '<button type="button" style="padding:12px 8px 12px 18px;color:inherit;background:none;border:0;font:inherit;cursor:pointer">Install app</button>' +
    '<button type="button" aria-label="Close" style="padding:12px 16px 12px 8px;color:inherit;background:none;border:0;font:inherit;cursor:pointer">×</button>';
  const [go, close] = bar.querySelectorAll('button');
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });
  window.addEventListener('appinstalled', () => bar.remove());
  go.onclick = async () => {
    if (prompt) { prompt.prompt(); await prompt.userChoice; prompt = null; return; }
    alert('To install: on iPhone tap Share, then "Add to Home Screen". In Chrome or Edge open the menu and choose "Install app".');
  };
  close.onclick = () => bar.remove();
  document.body.appendChild(bar);
})();
