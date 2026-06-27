// Neon Fox Runner — standalone platform shim (no external SDK).
// Keeps the same API the game expects; persistence via localStorage,
// "ads" are no-op transitions so the game flow stays identical.
const CGSDK = (function () {
  async function init() { return true; }
  function loadingStop() {}
  function gameplayStart() {}
  function gameplayStop() {}

  // type: 'midgame' | 'rewarded' — no real ads here; transition instantly.
  function requestAd(type, handlers) {
    handlers = handlers || {};
    const onStart = handlers.onStart || function () {};
    const onFinish = handlers.onFinish || function () {};
    onStart();
    setTimeout(() => onFinish(), 0);
  }

  async function save(key, value) {
    try { localStorage.setItem('nfr_' + key, String(value)); } catch (e) {}
  }
  function load(key) {
    try { return localStorage.getItem('nfr_' + key); } catch (e) { return null; }
  }

  return {
    init, loadingStop, gameplayStart, gameplayStop, requestAd, save, load,
    get ready() { return false; }
  };
})();
