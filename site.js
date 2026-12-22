// Counts visits to getfoundash.com without cookies and without identifying anyone.
//
// It sends three things: the page, the website the visit came from (its name only),
// and that one visit happened. Totals are kept per day. Nothing is stored on your device.
//
// To leave your own device out of the count, open https://getfoundash.com/?dontcount once.
(function () {
  // The address that saves requests and counts visits. Empty means nothing is sent,
  // and the free check form opens the visitor's email app instead.
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbwwALjV8nSSdYZSXtUDaBCLogtNi32iDehHq0tmeVMJHVaAQNKrWXqgZdEzdd7fFxE/exec';

  var params = new URLSearchParams(location.search);
  var from = cameFrom();
  // The free check form on the homepage reads this.
  window.foundashSite = { endpoint: ENDPOINT, from: from };

  if (!ENDPOINT || leftOut() || navigator.webdriver) return;

  // Going back, reloading, or moving between our own pages isn't a new visit.
  var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  var isNewVisit = from !== 'our-own-pages' && !(nav && (nav.type === 'reload' || nav.type === 'back_forward'));

  // Wait for a sign of a real person: a mouse move, tap, scroll or key. Most bots never do that.
  var signs = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'keydown'];
  function onPerson(e) {
    if (!e.isTrusted) return;
    signs.forEach(function (s) { removeEventListener(s, onPerson, true); });
    send('visit');
  }
  if (isNewVisit) signs.forEach(function (s) { addEventListener(s, onPerson, { capture: true, passive: true }); });

  document.addEventListener('focusin', function onForm(e) {
    if (!e.target.closest('form[data-signup]')) return;
    document.removeEventListener('focusin', onForm);
    send('start');
  });

  function send(type) {
    var body = JSON.stringify({ type: type, page: location.pathname, from: from });
    if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, body)) return;
    fetch(ENDPOINT, { method: 'POST', body: body, mode: 'no-cors', keepalive: true }).catch(function () {});
  }

  // A link can say where it was posted (?from=producthunt). ChatGPT adds utm_source by itself.
  function cameFrom() {
    var tag = params.get('from') || params.get('utm_source');
    if (tag) return tag;
    try {
      var host = new URL(document.referrer).hostname.replace(/^www\./, '');
      return host === location.hostname.replace(/^www\./, '') ? 'our-own-pages' : host;
    } catch (e) {
      return 'direct';
    }
  }

  function leftOut() {
    try {
      if (params.has('dontcount')) localStorage.setItem('foundash-dontcount', '1');
      return localStorage.getItem('foundash-dontcount') === '1';
    } catch (e) {
      return false;
    }
  }
})();
