// The pinned section where scrolling moves time forward and the number physically widens and thickens.
import { $, calm, short } from './format.js';
const YEARS = 50, START = new Date().getFullYear();
const NS = 'http://www.w3.org/2000/svg';

export function growth(first) {
  const section = $('#growth'), num = $('#g-num'), chart = $('#chart');
  let c = first, year = 0, hover = null, W = 0, H = 0;
  const parts = t => {
    const simple = c.debt * c.rate / 100 * t, total = c.debt * (1 + c.rate / 100) ** t;
    return { base: c.debt, simple, extra: total - c.debt - simple, total };
  };
  const compact = n => short(n, n >= 1e14 ? 0 : 1);

  function sizeNumber() {
    // Sized so the last year, at the widest setting, fills the row. Never larger than fits when narrow.
    num.style.fontStretch = '150%'; num.style.fontWeight = 900;
    num.textContent = compact(parts(YEARS).total);
    num.style.fontSize = '100px';
    num.style.fontSize = Math.min(200, innerHeight * 0.2, 98 * num.parentElement.clientWidth / num.getBoundingClientRect().width) + 'px';
  }
  const path = (lo, hi) => {
    const max = parts(YEARS).total, x = t => t / YEARS * W, y = v => H - 24 - v / max * (H - 34);
    let d = '';
    for (let t = 0; t <= YEARS; t++) d += `${t ? 'L' : 'M'}${x(t).toFixed(1)},${y(hi(parts(t))).toFixed(1)}`;
    for (let t = YEARS; t >= 0; t--) d += `L${x(t).toFixed(1)},${y(lo(parts(t))).toFixed(1)}`;
    return d + 'Z';
  };
  function draw() {
    W = chart.clientWidth; H = chart.clientHeight;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `${c.name}: ${compact(c.debt)} today becomes ${compact(parts(YEARS).total)} in ${YEARS} years at ${c.rate}% a year with nothing repaid`);
    const ticks = [0, 10, 20, 30, 40, 50].map(t =>
      `<text x="${t / YEARS * W}" y="${H - 3}" text-anchor="${t === 0 ? 'start' : t === YEARS ? 'end' : 'middle'}">${START + t}</text>`).join('');
    svg.innerHTML = `<defs><clipPath id="so-far"><rect x="0" y="-10" height="${H + 20}" width="0"/></clipPath></defs>
      <g clip-path="url(#so-far)" stroke="#170b14" stroke-width="2">
        <path fill="#fff1ea" d="${path(() => 0, p => p.base)}"/>
        <path fill="#c98774" d="${path(p => p.base, p => p.base + p.simple)}"/>
        <path fill="#ff4b1f" d="${path(p => p.base + p.simple, p => p.total)}"/></g>
      <line id="now" y1="0" y2="${H - 24}" stroke="#fff1ea" stroke-width="2"/>${ticks}`;
    chart.replaceChildren(svg);
    render();
  }
  function render() {
    const t = hover ?? year, p = parts(t);
    num.textContent = compact(p.total);
    num.style.fontStretch = 75 + 75 * t / YEARS + '%';
    const thin = W < 600 ? 200 : 100; // a hairline is too faint at phone size
    num.style.fontWeight = Math.round(thin + (900 - thin) * t / YEARS);
    $('#g-year').textContent = START + Math.round(t);
    $('#k1').textContent = compact(p.base); $('#k2').textContent = compact(p.simple); $('#k3').textContent = compact(p.extra);
    $('#so-far rect', chart)?.setAttribute('width', year / YEARS * W);
    const now = $('#now', chart);
    if (now) { now.setAttribute('x1', t / YEARS * W); now.setAttribute('x2', t / YEARS * W); }
  }
  function onScroll() {
    if (calm) { year = YEARS; return render(); }
    const box = section.getBoundingClientRect(), room = box.height - innerHeight;
    if (box.top > innerHeight || box.bottom < 0) return;
    const next = Math.min(1, Math.max(0, -box.top / (room * 0.88))) * YEARS;
    if (next !== year) { year = next; render(); }
  }
  chart.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    hover = Math.min(year, Math.max(0, (e.clientX - chart.getBoundingClientRect().left) / W * YEARS)); render();
  });
  chart.addEventListener('pointerleave', () => { hover = null; render(); });
  function set(next) {
    c = next;
    $('#g-name').textContent = c.full;
    $('#g-note').textContent = `, at ${c.rate}% a year${c.ownRate ? '' : ' (world average)'} with nothing repaid`;
    sizeNumber(); draw();
  }
  set(first);
  new ResizeObserver(() => { if (chart.clientWidth !== W || chart.clientHeight !== H) { sizeNumber(); draw(); } }).observe(chart);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  return set;
}
