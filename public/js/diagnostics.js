window.lcRunDiagnostics = async function () {
  const setFromData = (id, key) => {
    const el = document.getElementById(id);
    if (el) el.textContent = el.dataset[key] || '';
  };

  setFromData('diag-connection', navigator.onLine ? 'online' : 'offline');

  const hasServiceWorker = 'serviceWorker' in navigator;
  setFromData(
    'diag-service-worker',
    hasServiceWorker && navigator.serviceWorker.controller
      ? 'active'
      : 'inactive',
  );

  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  setFromData('diag-display-mode', standalone ? 'standalone' : 'browser');

  let cacheCount = 0;
  if ('caches' in window) {
    try {
      cacheCount = (await caches.keys()).length;
    } catch {
      cacheCount = 0;
    }
  }
  const cacheEl = document.getElementById('diag-caches');
  if (cacheEl) cacheEl.textContent = String(cacheCount);
};
