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

// The tab icon draws itself once when a page opens: around the O, up the stem, arrow.
// Then the normal icon comes back and stands still. It never starts again by itself.
// Left alone: Safari (it keeps the first icon it sees), phones, and people who asked for less motion.
(function () {
  const icons = [...document.querySelectorAll('link[rel="icon"]')];
  if (!icons.length || /apple/i.test(navigator.vendor) || matchMedia('(prefers-reduced-motion: reduce), (pointer: coarse)').matches) return;

  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const size = canvas.width = canvas.height = 16 * Math.min(4, Math.ceil(devicePixelRatio || 1));
  const moving = document.createElement('link');
  moving.rel = 'icon';
  moving.type = 'image/png';
  const LENGTH = 1.9;              // seconds, then it's over. A bit slower than the video, because browsers repaint a tab only a few times a second
  let start = 0, shown = -1, over = false, limit = 0;

  function play() {
    // Opened in a tab in the background: wait until somebody looks at it.
    if (document.hidden) return document.addEventListener('visibilitychange', play, { once: true });
    document.addEventListener('visibilitychange', stop);
    limit = setTimeout(stop, 4000);
    start = performance.now();
    step(start);
  }
  function step(now) {
    if (over) return;
    const t = Math.max(0, now - start) / 1000, picture = Math.floor(t * 10);
    if (t > LENGTH) return stop();
    if (picture !== shown) {
      shown = picture;
      draw(0.14 + picture / 16);   // starts with a short piece of the line, never with an empty square
      moving.href = canvas.toDataURL();
      if (!moving.isConnected) { icons.forEach((i) => i.remove()); document.head.append(moving); }
    }
    requestAnimationFrame(step);
  }
  function stop() {
    if (over) return;
    over = true;
    clearTimeout(limit);
    document.removeEventListener('visibilitychange', stop);
    moving.remove();
    document.head.append(...icons);
  }

  // The D as one line, in the units of favicon.svg.
  const RAD = Math.PI / 180, L = 142.18, R = 148.37, W = (R - L) / 2, MID = (L + R) / 2, TURN = 36.76, BASE = 50.35, TOP = -0.62, AX = 145.4, WING = 9.94, THICK = 4.13, FROM = 43;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const spring = (x, speed, wave) => x <= 0 ? 0 : 1 - Math.exp(-speed * x) * Math.cos(wave * x);
  // Both edges of the line at an angle: 0 is on the right, over the top, around, back to 360 where it points up.
  function edge(a, open) {
    const c = Math.cos(a * RAD), s = Math.sin(a * RAD), k = smooth((a - 313) / 47);
    return [[132.01 + 15.14 * c + k * (R - 147.15), 36.765 - 14.485 * s], [132.85 + 9.06 * c + k * open * (L - 141.91), 36.75 - 8.47 * s]];
  }
  const way = [0];                 // length along the line, so that speed is real speed
  for (let a = 1, p = middle(0); a <= 360; a++) { const q = middle(a); way.push(way[a - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); p = q; }
  function middle(a) { const [o, i] = edge(a, 1); return [(o[0] + i[0]) / 2, (o[1] + i[1]) / 2]; }
  function angle(s) { let a = 0; while (a < 359 && way[a + 1] < s) a++; return s <= 0 ? 0 : Math.min(360, a + (s - way[a]) / (way[a + 1] - way[a])); }
  const LOOP = way[360], ALL = LOOP + TURN - TOP, S0 = way[FROM];

  function area(points) {          // one direction for every piece, so that no seams show
    let sum = 0;
    points.forEach((p, i) => { const q = points[(i + 1) % points.length]; sum += p[0] * q[1] - q[0] * p[1]; });
    if (sum < 0) points.reverse();
    points.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    ctx.closePath();
  }
  function dot(x, y, r) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 2 * Math.PI); }

  function draw(t) {
    ctx.setTransform(size / 64, 0, 0, size / 64, 0, 0);
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = '#08090a';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(0, 0, 64, 64, 14); else ctx.rect(0, 0, 64, 64);
    ctx.fill();
    if (t <= 0) return;

    const x = clamp(t / 1.05);     // faster around the O, slower on the way up
    let head = S0 + (ALL - S0) * (x < 0.62 ? 0.62 * Math.pow(x / 0.62, 1.7) : 0.62 + 0.38 * (1 - Math.pow(1 - (x - 0.62) / 0.38, 1.72)));
    const tail = S0 * (1 - smooth((head - LOOP - 1) / 9)), wing = clamp(spring(t - 0.86, 12, 13), 0, 1.1), foot = clamp(spring(t - 0.7, 13, 9));
    if (t > 1.05) head += 1.3 * Math.exp(-9 * (t - 1.05)) * Math.sin(17 * (t - 1.05));

    ctx.transform(0.888, 0, 0, 0.888, -88.91, 9.53);
    ctx.fillStyle = '#f7f8f8';
    ctx.beginPath();
    const open = clamp(tail / S0), a1 = angle(tail), a2 = angle(Math.min(head, LOOP)), n = Math.max(2, Math.ceil((a2 - a1) / 3)), grow = clamp((head - tail) / 5), outside = [], inside = [];
    const at = (a) => { const [o, i] = edge(a, open), m = [(o[0] + i[0]) / 2, (o[1] + i[1]) / 2]; return [m.map((v, j) => mix(v, o[j], grow)), m.map((v, j) => mix(v, i[j], grow)), m]; };
    for (let i = 0; i <= n; i++) { const [o, q] = at(mix(a1, a2, i / n)); outside.push(o); inside.push(q); }
    area(outside.concat(inside.reverse()));
    for (const a of head < LOOP ? [a1, a2] : [a1]) { const [o, i, m] = at(a); dot(m[0], m[1], Math.hypot(o[0] - i[0], o[1] - i[1]) / 2); }
    if (head > LOOP) {
      const tip = TURN - (head - LOOP), low = TURN + 1.2, pointed = smooth(wing * WING / 5), stem = [[MID - W, low]];
      for (let i = 0; i <= 12; i++) { const d = mix(-W, W, i / 12); stem.push([MID + d, Math.min(low, tip + mix(W - Math.sqrt(Math.max(0, W * W - d * d)), Math.abs(MID + d - AX), pointed))]); }
      stem.push([MID + W, low]);
      area(stem);
      if (wing > 0.02) for (const d of [-1, 1]) {
        const h = WING * wing, q = THICK / Math.SQRT2 * Math.min(1, h / 3);
        area([[AX, tip], [AX + d * h, tip + h], [AX + d * (h - q), tip + h + q], [AX, tip + 2 * q]]);
      }
    }
    if (foot > 0.001) { const f = mix(TURN + 0.2, BASE, foot); area([[L, TURN - 0.5], [R, TURN - 0.5], [R, f], [L, f]]); }
    ctx.fill();
  }

  // Until the page has loaded, the browser shows its own loading circle in the tab.
  if (document.readyState === 'complete') play(); else addEventListener('load', play, { once: true });
})();
