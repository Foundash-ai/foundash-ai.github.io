/* Draws one Foundash check. The homepage and every result page use this same file,
   so what people see on the site is what they get. Everything from a check is escaped here. */
(function (root) {
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const day = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' });
  const web = (url) => (/^https?:\/\//.test(url || '') ? url : '');
  const countIn = (d, b, n) => d.answers.slice(0, n).filter((a) => a.who.includes(b)).length;

  // Text from an answer is a list of plain strings and [business, words] pairs. -1 is the owner.
  const words = (list) => list.map((s) => (typeof s === 'string' ? esc(s) : `<span class="nm${s[0] < 0 ? ' k-you' : ''}">${esc(s[1])}</span>`)).join('');

  function answer(d, a, i) {
    let html = '', open = '';
    const close = (next) => { if (open && open !== next) html += `</${open}>`; if (next && open !== next) html += `<${next}>`; open = next; };
    for (const [kind, text, note] of a.blocks) {
      if (kind === 'i') { close('ol'); html += `<li><div><b>${words(text)}</b>${esc(note)}</div></li>`; }
      else if (kind === 'li') { close('ul'); html += `<li>${words(text)}</li>`; }
      else { close(''); html += kind === 'p' ? `<p>${words(text)}</p>` : `<h4${kind === 'n' ? ' class="k-n"' : ''}>${words(text)}</h4>`; }
    }
    close('');
    const used = a.sites.map((s) => `<span>${esc(d.sites[s].name)}</span>`).join('');
    return `<article data-a="${i}"><span class="me">${esc(d.question)}</span>${html}<footer class="k-used">${used ? `Used ${used}` : 'No websites shown'}</footer></article>`;
  }

  /** Headline of a result page. */
  const head = (d) => `<h1>${(d.title || ['ChatGPT named', d.business, `in ${d.namedIn} of ${d.asks} answers.`]).map((s) => `<span>${esc(s)}</span>`).join(' ')}</h1>`;

  const ICONS = { go: 'M6 3.500 10.500 8 6 12.500', out: 'M6 3H3v10h10v-3M9 3h4v4M13 3 7.500 8.500' };
  const icon = (name) => `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.300" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
  const place = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;

  // The four most named businesses get a line each. A color stays with its business everywhere on the page.
  const LINES = 4, ROWS = 7;
  const letter = (d, b) => { const n = b < 0 ? d.business : d.others[b].name; return esc((d.example && b >= 0 ? n.at(-1) : n.replace(/^the\s+/i, '').match(/[\p{L}\p{N}]/u)?.[0] ?? '?').toUpperCase()); };
  // A business's own logo if the result has one, or its first letter. Logos are inside the result, so nothing loads from another website.
  const LOGO = /^data:image\/(png|webp);base64,[\w+/=]+$/, hasLogos = (d) => d.others.some((o) => o.logo);
  const chip = (d, b) => { const src = b < 0 ? d.logo : d.others[b].logo, own = LOGO.test(src); return `<i class="c-chip ${b < 0 ? 'you' : b < LINES ? 's' + b : ''}${own ? ' logo' : ''}" aria-hidden="true">${own ? `<img src="${src}" alt="">` : letter(d, b)}</i>`; };
  const nameOf = (d, b) => (b < 0 ? d.business : d.others[b].name);

  /** The line graph: how many times each business had been named after each answer. Sized to its box. */
  function graph(d, W, H) {
    const logos = hasLogos(d), N = d.asks, who = [...range(Math.min(LINES, d.others.length)), -1], at = who.map((b) => range(N + 1).map((n) => countIn(d, b, n)));
    // A logo sits where its line ends. Businesses with the same count stand next to each other, two in a row.
    const rows = []; who.forEach((b, k) => { const r = logos && b >= 0 && rows.find((r) => r.n === at[k][N] && r.ks.length < 2); if (r) r.ks.push(k); else rows.push({ n: at[k][N], ks: [k] }); });
    const pair = rows.some((r) => r.ks.length > 1), L = 38, R = logos ? (pair ? 85 : 52) : 44, T = logos ? 26 : 14, B = 30, X = (i) => L + (i * (W - L - R)) / N, Y = (v) => T + ((N - v) * (H - T - B)) / N;
    const step = N <= 5 ? 1 : N <= 12 ? 2 : 5;
    // Businesses that are tied run side by side, so no line hides another.
    // On a real result each line keeps its own small distance all the way, so it never seems to move without being named.
    const lift = (k, n) => (at[k][n] === 0 ? 0 : d.example ? who.filter((_, m) => m > k && at[m][n] === at[k][n]).length * 3 : who[k] < 0 ? 0 : (d.namedIn ? [8, 4, -4, -8] : [6, 2, -2, -6])[k]);
    const dots = who.map((b, k) => { let up = Infinity; return range(N + 1).map((n) => [X(n), (up = Math.min(up, Y(at[k][n]) - lift(k, n)))]); });
    const line = (p) => 'M' + p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
    const ends = rows.map((r) => ({ ks: r.ks, y: r.ks.reduce((s, k) => s + dots[k][N][1], 0) / r.ks.length })).sort((a, b) => b.y - a.y);
    if (logos) {
      // Rows that would touch make room evenly, so each stays as close to its line as it can.
      const gap = 32, up = ends.reverse(), out = [];
      up.forEach((e, i) => { out.push([e.y - i * gap, 1]); while (out.length > 1 && out.at(-2)[0] > out.at(-1)[0]) { const [z, m] = out.pop(), [y, n] = out.pop(); out.push([(y * n + z * m) / (n + m), n + m]); } });
      out.flatMap(([z, n]) => range(n).map(() => z)).forEach((z, i) => { up[i].y = Math.max(z + i * gap, i ? up[i - 1].y + gap : 18); });
    } else for (let k = 1; k < ends.length; k++) ends[k].y = Math.min(ends[k].y, ends[k - 1].y - 21);
    const ticks = range(Math.floor(N / step) + 1).map((k) => k * step);
    return { X, dots, who, html: `<svg class="c-grid" width="${W}" height="${H}" aria-hidden="true">${ticks.map((v) => `<path d="M${L} ${Y(v)}H${W - R}"${v ? '' : ' class="base"'}/><text x="12" y="${Y(v) + 4}">${v}</text>`).join('')}${range(N).map((n) => `<text x="${X(n + 1)}" y="${H - 7}" text-anchor="middle">${n + 1}</text>`).join('')}</svg>
      <svg class="c-lines" width="${W}" height="${H}" aria-hidden="true">${who.map((b, k) => `<path class="${b < 0 ? 'you' : 's' + b}" d="${line(dots[k])}"/>`).join('')}</svg>
      <svg class="c-hot" width="${W}" height="${H}" aria-hidden="true"></svg>
      ${ends.map((e) => `<span class="c-end" style="left:${X(N) + 11}px;top:${e.y}px">${e.ks.map((k) => (who[k] < 0 ? '<i class="c-chip you wide" aria-hidden="true">You</i>' : chip(d, who[k]))).join('')}</span>`).join('')}
      ${d.answers.map((a, n) => `<button type="button" class="c-col" data-col="${n}" style="left:${X(n + 0.5)}px;width:${X(1) - X(0)}px" aria-label="Answer ${n + 1} named ${esc(a.who.map((b) => nameOf(d, b)).join(', ') || 'no one')}. Read it."></button>`).join('')}` };
  }

  // ---- next steps: what we found, something to look at, and one thing to try ----
  const tone = (b) => (b < 0 ? 'you' : b < LINES ? 's' + b : '');
  const marked = (q) => q.map((s, k) => (k % 2 ? `<mark>${esc(s)}</mark>` : esc(s))).join('');
  // Starts on the shortest quote that counts.
  const first = (r) => r.quotes.reduce((best, [, q], k) => (q.length > 1 && (best < 0 || q.join('').length < r.quotes[best][1].join('').length) ? k : best), -1);
  const some = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
  const upper = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const PROOF = {
    // What it says about each business, in its own words. Every numbered button is one answer.
    said: (d, p) => `<ol class="p-said">${p.rows.map((r) => `<li class="${tone(r.b)}" data-said><div class="p-who">${chip(d, r.b)}<b>${esc(nameOf(d, r.b))}</b><span class="num">${r.n}<small> of ${r.of}</small></span></div>
      <p class="p-about">${esc(upper(r.b < 0 ? p.you : p.about))}</p><blockquote aria-live="polite">${marked(r.quotes[Math.max(0, first(r))][1])}</blockquote>
      <div class="p-picks" role="group" aria-label="Answers that named ${esc(nameOf(d, r.b))}">${r.quotes.map(([i, q], k) => `<button type="button" data-words="${esc(JSON.stringify(q))}" class="num${q.length > 1 ? ' hit' : ''}" aria-pressed="${k === Math.max(0, first(r))}" aria-label="Answer ${i + 1}">${i + 1}</button>`).join('')}</div></li>`).join('')}</ol><p class="n-note">Each number is one answer. Pick one to see what it said.</p>`,
    // Which websites list which businesses. No line means not on the list.
    guides: (d, p) => {
      const S = p.sites.length, R = p.show.length, y = (i, n) => (((i + 0.5) * 100) / n).toFixed(2), start = p.sites.findIndex(([, on]) => on), listed = new Set(p.sites.flatMap(([, on]) => on || []));
      const lines = p.sites.map(([, on], k) => (on || []).filter((b) => p.show.includes(b)).map((b) => `<path data-s="${k}"${k === start ? ' class="on"' : ''} d="M0 ${y(k, S)}C55 ${y(k, S)} 45 ${y(p.show.indexOf(b), R)} 100 ${y(p.show.indexOf(b), R)}"/>`).join('')).join('');
      const say = ([k, on]) => { const names = on.filter((b) => p.show.includes(b)).map((b) => (b < 0 ? 'you' : nameOf(d, b))), more = on.length - names.length; return `${d.sites[k].name}${p.part ? `'s ${p.part}` : ''} lists ${on.length ? some(more ? [...names, `${more} more`] : names) : 'none of the businesses ChatGPT named'}.`; };
      return `<div class="p-web" data-guides><div class="p-sites" role="group" aria-label="Websites it used">${p.sites.map(([s, on], k) => (on ? `<button type="button" data-s="${k}" data-on="${on.join()}" data-line="${esc(say([s, on]))}" aria-pressed="${k === start}"${k === start ? ' class="on"' : ''}><b>${esc(d.sites[s].name)}</b><span class="num">${d.sites[s].n}<small> of ${d.asks}</small></span></button>` : `<span><b>${esc(d.sites[s].name)}</b><i>Didn't open</i></span>`)).join('')}</div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>
        <ol aria-label="Businesses">${p.show.map((b) => `<li data-b="${b}" class="${p.sites[start][1].includes(b) ? 'on' : ''}${listed.has(b) ? '' : ' none'}${b < 0 ? ' me' : ''}">${chip(d, b)}<span><b>${esc(b < 0 ? 'You' : nameOf(d, b))}</b>${listed.has(b) ? '' : '<small>Not listed</small>'}</span></li>`).join('')}</ol></div>
        <p class="n-note" role="status" data-line-here>${esc(say(p.sites[start]))}</p>`;
    },
    // What the owner's homepage says and doesn't, with a line to start from.
    page: (d, p) => `<div class="p-page"><p class="p-cap">Your ${esc(p.where || 'homepage')} on ${day(p.opened + 'T17:00:00Z')}</p><ul>${p.rows.map(([w, on]) => `<li class="${on ? 'yes' : 'no'}"><b>${esc(upper(w))}</b><span>${on ? 'Mentioned' : 'Not mentioned'}</span></li>`).join('')}</ul>
      <div class="p-line"><span>A line you could add</span><p>${esc(p.line)}</p></div></div>`,
  };
  const out = (l) => (l && web(l.url) ? `<a class="a-btn" href="${esc(web(l.url))}" target="_blank" rel="noopener noreferrer">${esc(l.label)}${icon('out')}</a>` : '');

  /** The steps. The homepage uses this too, so `id` keeps the two apart. */
  function steps(d, id) {
    const pic = (s) => PROOF[s.proof?.kind], big = (s) => `<div class="p-page"><div class="p-line"><span>Try this</span><p>${esc(s.todo || s.title)}</p></div></div>`;
    return `<ol class="n-steps" data-steps>${d.steps.map((s, k) => `
      <li${k ? '' : ' class="on"'}><h4><button type="button" aria-expanded="${!k}" aria-controls="${id}-${k}">${esc(s.title)}</button></h4><div class="n-text"><p>${esc(s.text)}</p>${pic(s) ? `<div class="n-do"><span>Try this</span><p>${esc(s.todo)}</p>${out(s.link)}</div>` : s.link ? `<div class="n-do">${out(s.link)}</div>` : ''}</div><div class="n-panel${pic(s) || s.todo ? '' : ' same'}" id="${id}-${k}">${pic(s) ? pic(s)(d, s.proof) : big(s)}${s.note ? `<p class="n-note">${esc(s.note)}</p>` : ''}</div></li>`).join('')}</ol>`;
  }

  /** Makes the steps inside `el` work. */
  function wire(el) {
    const box = el.querySelector('[data-steps]'); if (!box) return;
    const items = [...box.children], small = matchMedia('(max-width:860px)');
    const show = (li) => items.forEach((x) => { x.classList.toggle('on', x === li); x.querySelector('.n-steps>li>:first-child button').setAttribute('aria-expanded', small.matches || x === li); });
    items.forEach((li) => { li.querySelector('.n-steps>li>:first-child button').onclick = () => show(li); });
    small.addEventListener('change', () => show(box.querySelector('li.on') || items[0])); show(items[0]);
    const press = (group, b) => group.forEach((x) => x.setAttribute('aria-pressed', x === b));
    box.querySelectorAll('[data-said]').forEach((row) => { const all = [...row.querySelectorAll('[data-words]')]; all.forEach((b) => { b.onclick = () => { press(all, b); row.querySelector('blockquote').innerHTML = marked(JSON.parse(b.dataset.words)); }; }); });
    box.querySelectorAll('[data-guides]').forEach((g) => {
      const all = [...g.querySelectorAll('button')], note = g.parentNode.querySelector('[data-line-here]'); let pin = all[0];
      const pick = (b) => { const on = b.dataset.on.split(','); g.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('on', x.dataset.s === b.dataset.s)); g.querySelectorAll('li').forEach((x) => x.classList.toggle('on', on.includes(x.dataset.b))); note.textContent = b.dataset.line; };
      all.forEach((b) => { b.onclick = () => { pin = b; press(all, b); pick(b); }; b.onpointerenter = (e) => { if (e.pointerType === 'mouse') pick(b); }; b.onpointerleave = (e) => { if (e.pointerType === 'mouse') pick(pin); }; });
    });
  }

  /** The whole result, as one window with tabs. */
  function app(d) {
    const N = d.asks, others = d.others.length;
    const tabs = [['over', 'Overview', ''], ['answers', 'Answers', N], ['sites', 'Websites', d.sites.length], ['steps', 'Next steps', d.steps.length]].filter(([id]) => id !== 'steps' || d.steps.length);
    const pane = (id, html) => `<section class="a-pane a-${id}" role="tabpanel" id="p-${id}" aria-labelledby="t-${id}"${id === 'over' ? '' : ' hidden'}>${html}</section>`;
    const more = (id, text) => `<button type="button" class="a-more" data-to="${id}">${text}${icon('go')}</button>`;
    const kpi = (name, big, small = '') => `<div><dt>${name}</dt><dd class="num">${big}${small ? `<small> ${small}</small>` : ''}</dd></div>`;
    const link = (s) => (web(s.url) ? `<a href="${esc(web(s.url))}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a>` : esc(s.name));
    const mine = d.website ? `<p class="a-mine">Your website was linked in ${d.citedIn} of ${N} answers.</p>` : '';

    // The list next to the graph. You sit in your real place (a tie counts as the better spot), or under the list when no answer named you.
    const place1 = d.namedIn ? d.others.filter((o) => o.n > d.namedIn).length : others;
    const rank = d.others.map((_, b) => b); rank.splice(place1, 0, -1);
    const list = rank.map((b, k) => `<li class="${b < 0 ? 'you' : ''}${b >= 0 && k >= ROWS ? ' extra' : ''}"><span class="num">${b < 0 && !d.namedIn ? '' : k + 1}</span>${chip(d, b)}<b title="${esc(nameOf(d, b))}">${esc(nameOf(d, b))}</b><span class="num">${b < 0 ? d.namedIn : d.others[b].n}<small> of ${N}</small></span></li>`).join('');

    const over = `<dl class="a-kpi">${kpi('Named you', d.namedIn, `of ${N}`)}${d.namedIn ? kpi('Your rank', place(place1 + 1), `of ${others + 1}`) : kpi('Your rank', 'None yet')}${kpi('Others named', others)}${kpi('Websites used', d.sites.length)}</dl>
      <div class="a-two"><div class="a-graph"><header><h3>Times named</h3><p>Adding up, answer 1 to ${N}</p></header><div class="c-box" data-graph role="group" aria-label="Line graph of times named"></div></div>
        <div class="a-rank"><header><h3>Most named</h3></header><ol>${list}</ol>${others + 1 > ROWS + 1 ? `<button type="button" class="a-more" data-all>Show all ${others + (d.namedIn ? 1 : 0)}</button>` : ''}</div></div>
      <div class="a-two a-low"><div><header><h3>Next steps</h3>${d.steps.length ? more('steps', 'Open') : ''}</header><ul>${d.steps.slice(0, 3).map((s) => `<li><b>${esc(s.title)}</b></li>`).join('')}</ul></div>
        <div><header><h3>Websites it used</h3>${d.sites.length ? more('sites', 'Open') : ''}</header>${d.sites.length ? `<ul>${d.sites.slice(0, 3).map((s) => `<li><b>${esc(s.name)}</b><span class="num">${s.n}<small> of ${N}</small></span></li>`).join('')}</ul>` : '<p class="a-none">None shown.</p>'}</div></div>`;
    const read = `<div class="a-list" role="group" aria-label="The ${N} answers">${d.answers.map((a, i) => `<button type="button" data-i="${i}" class="${a.who.includes(-1) ? 'k-hit' : ''}"><span>Answer ${i + 1}</span><i>${a.who.includes(-1) ? 'You, ' + place(a.who.indexOf(-1) + 1) : a.who.length + ' named'}</i></button>`).join('')}</div><div class="ans">${d.answers.map((a, i) => answer(d, a, i)).join('')}</div>`;
    const sites = `<header><h3>Websites it used</h3><p>ChatGPT hides some of its sources, so this list can miss a few.</p></header>${d.sites.length ? `<table><thead><tr><th scope="col">Website</th><th scope="col">Answers that used it</th><th scope="col">Used in</th></tr></thead><tbody>${d.sites.map((s, k) => `<tr><th scope="row">${link(s)}</th><td>${d.answers.map((a, i) => (a.sites.includes(k) ? `<button type="button" data-i="${i}" aria-label="Read answer ${i + 1}">${i + 1}</button>` : '')).join('')}</td><td class="num">${s.n}<small> of ${N}</small></td></tr>`).join('')}</tbody></table>` : '<p class="a-none">The answers didn\'t show any websites.</p>'}${mine}`;
    const todo = `<header><h3>Next steps</h3></header>${steps(d, 'st')}`;
    return `<div class="app${d.example ? '' : ' k-real'}${hasLogos(d) ? ' k-logos' : ''}" data-app><div class="a-in">
      <div class="a-top">${chip(d, -1)}<h2>${esc(d.business)}</h2><p>${d.example ? '<span>Example check</span>' : ''}<span>ChatGPT</span><span>${day(d.checkedAt)}</span></p></div>
      <div class="a-tabs" role="tablist" aria-label="Your result">${tabs.map(([id, name, n], k) => `<button type="button" role="tab" id="t-${id}" aria-controls="p-${id}" aria-selected="${!k}"${k ? ' tabindex="-1"' : ''} data-tab="${id}">${name}${n === '' ? '' : `<i class="num">${n}</i>`}</button>`).join('')}</div>
      ${pane('over', over)}${pane('answers', read)}${pane('sites', sites)}${d.steps.length ? pane('steps', todo) : ''}</div>
      <div class="a-pop" data-pop hidden></div>
    </div>`;
  }

  /** Makes the result window work: tabs, the graph, and the answers. */
  function open(el, d, { lamps = [], wait = false } = {}) {
    const $ = (s, r = el) => r.querySelector(s), $$ = (s, r = el) => [...r.querySelectorAll(s)];
    const box = $('[data-app]'), pop = $('[data-pop]'), tabs = $$('[data-tab]'), arts = $$('.ans article'), plot = $('[data-graph]'), N = d.asks;
    const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    // One house for each business named, and the next one along is yours.
    const me = d.others.length, house = (on) => lamps.forEach((l) => { const b = +l.dataset.b; l.style.opacity = b <= me && on(b === me ? -1 : b) ? 1 : 0; });
    const all = () => house((b) => countIn(d, b, N) > 0), light = (i) => house((b) => d.answers[i].who.includes(b));
    let g, touch = false, timers = [];
    const hide = () => { pop.hidden = true; const h = $('.c-hot'); if (h) h.innerHTML = ''; };
    function draw() { const w = plot.clientWidth, h = plot.clientHeight; if (!w) return; hide(); g = graph(d, w, h); g.w = w; plot.innerHTML = g.html; }
    function tab(id, focus) {
      hide(); tabs.forEach((t) => { const on = t.dataset.tab === id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
      $$('.a-pane').forEach((p) => { p.hidden = p.id !== `p-${id}`; }); if (id !== 'answers') all();
    }
    function show(i) { arts.forEach((a, k) => a.classList.toggle('now', k === i)); $('.ans').scrollTop = 0; $$('.a-list [data-i]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.i === i)); light(i); }
    function read(i) { tab('answers'); show(i); if (box.getBoundingClientRect().top < 64) box.scrollIntoView({ block: 'start' }); }
    function peek(i) {
      timers.forEach(clearTimeout); const a = d.answers[i], x = g.X(i + 1);
      $('.c-hot').innerHTML = `<path d="M${x} 6V${plot.clientHeight - 28}"/>${g.who.map((b, k) => `<circle class="${b < 0 ? 'you' : 's' + b}" cx="${x}" cy="${g.dots[k][i + 1][1]}" r="4"/>`).join('')}`;
      pop.innerHTML = `<p>Answer ${i + 1}</p><ol>${a.who.map((b, k) => `<li><span class="num">${k + 1}</span>${chip(d, b)}<b>${esc(nameOf(d, b))}</b></li>`).join('')}</ol>${a.who.includes(-1) ? '' : '<p class="no">Didn\'t name you</p>'}${touch ? `<button type="button" data-read="${i}">Read the answer${icon('go')}</button>` : '<p class="no">Click to read it</p>'}`;
      pop.hidden = false; light(i);
      const o = box.getBoundingClientRect(), p = plot.getBoundingClientRect(), w = pop.offsetWidth, at = p.left - o.left + x;
      pop.style.left = `${Math.max(8, Math.min(o.width - w - 8, at + 16 + w < (hasLogos(d) ? p.left - o.left + g.X(d.asks) + 6 : p.right - o.left + 60) ? at + 16 : at - w - 16))}px`; pop.style.top = `${p.top - o.top + 6}px`;
    }
    tabs.forEach((t, k) => { t.onclick = () => tab(t.dataset.tab); t.onkeydown = (e) => { const s = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (s) { e.preventDefault(); tab(tabs[(k + s + tabs.length) % tabs.length].dataset.tab, true); } }; });
    box.addEventListener('pointerdown', (e) => { touch = e.pointerType !== 'mouse'; });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return void (e.target.closest('[data-pop]') || (hide(), $('#p-over').hidden || all()));
      if (b.dataset.to) tab(b.dataset.to);
      else if (b.dataset.col) touch ? peek(+b.dataset.col) : read(+b.dataset.col);
      else if (b.dataset.read) read(+b.dataset.read); else if (b.dataset.i !== undefined) read(+b.dataset.i);
      else if ('all' in b.dataset) { b.previousElementSibling.classList.add('all'); b.remove(); }
    });
    box.addEventListener('focusin', (e) => { const c = e.target.closest('[data-col]'); if (c && c.matches(':focus-visible')) { touch = false; peek(+c.dataset.col); } });
    box.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const c = e.target.closest('[data-col]'); touch = false; if (c) peek(+c.dataset.col); else if (!pop.hidden) { hide(); all(); } });
    box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !pop.hidden) { hide(); all(); } });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
    wire(box); show(Math.max(0, d.answers.findIndex((a) => a.who.includes(-1)))); draw(); new ResizeObserver(() => { if (plot.clientWidth && plot.clientWidth !== g?.w) draw(); }).observe(plot);
    // The lines grow answer by answer, and the houses light up as each business is first named.
    const lines = () => { box.classList.remove('a-wait'); box.classList.add('a-play'); setTimeout(() => box.classList.remove('a-play'), 2900); };
    if (still) return void all();
    house(() => false); timers = range(N).map((n) => setTimeout(() => house((b) => countIn(d, b, n + 1) > 0), 500 + (n * 1600) / N));
    if (!wait) return void lines();
    // On the homepage the graph is further down, so it draws once it can be seen.
    box.classList.add('a-wait'); const seen = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { seen.disconnect(); lines(); } }, { threshold: 0.6 }); seen.observe(plot);
  }

  /** Opens a customer's locked result. The key is only in their link, after the #. */
  async function unlock(bytes, key) {
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, k, bytes.slice(12))));
  }

  root.FoundashCheck = { head, app, open, unlock, steps, wire };
})(globalThis);
