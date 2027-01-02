// "Specific examples": real trade barriers on the left, and on the right what the plan could do with each.
// The measures are in data/trade.json. On a wide screen one is always open, and an arrow draws itself across to it.
import { $, $$ } from './format.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

export function trade({ checked, measures }) {
  const section = $('#examples'), list = $('#barriers'), arrow = $('#barrier-arrow'), wide = matchMedia('(min-width: 901px)');
  section.hidden = !measures.length;
  if (!measures.length) return;
  $('#barriers-checked').textContent = new Date(checked + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  const rows = measures.map((m, i) => {
    const li = el('li'), now = el('div', 'now'), then = el('div', 'then'), h = el('h3'), button = el('button', '', m.name), from = el('p', 'from', 'Sources: ');
    button.type = 'button'; then.id = 'barrier-' + i;
    button.setAttribute('aria-controls', then.id);
    h.append(button);
    m.sources.forEach(([name, url], n) => { const a = el('a', '', name); a.href = url; from.append(n ? ', ' : '', a); });
    now.append(el('p', 'num', m.big), h, el('p', '', m.now), from);
    const guard = el('p', 'guard'); guard.append(el('b', '', 'The protection: '), m.guard);
    then.append(el('h4', '', m.title), el('p', '', m.plan), guard);
    li.append(now, then);
    now.addEventListener('pointerenter', e => { if (wide.matches && e.pointerType === 'mouse') open(li); });
    button.addEventListener('focus', () => { if (wide.matches) open(li); });
    now.addEventListener('click', e => { if (!e.target.closest('a')) wide.matches ? open(li) : toggle(li, !li.classList.contains('on')); });
    return li;
  });
  list.prepend(...rows);

  function toggle(li, on) { li.classList.toggle('on', on); $('button', li).setAttribute('aria-expanded', on); }
  function open(li) {
    if (li.classList.contains('on')) return;
    rows.forEach(r => toggle(r, r === li));
    place(li);
  }
  // Centre the answer on its row, as far as the list allows, then draw the arrow between them
  function place(li, draw = true) {
    const now = $('.now', li), then = $('.then', li), mid = now.offsetTop + now.offsetHeight / 2, h = then.offsetHeight;
    const top = Math.max(0, Math.min(mid - h / 2, list.clientHeight - h));
    then.style.top = top + 'px';
    const x0 = now.offsetLeft + now.offsetWidth + 10, x1 = then.offsetLeft - 12, w = x1 - x0, y1 = Math.max(top + 40, Math.min(mid, top + h - 40));
    const c = x0 + w * 0.5, r = w * 0.2, y = (mid + y1) / 2; // out, once around a loop, and in
    $('.line', arrow).setAttribute('d', `M${x0} ${mid}C${x0 + w * .3} ${mid} ${c + r} ${y + r * .4} ${c + r} ${y - r * 1.1}C${c + r} ${y - r * 2.5} ${c - r} ${y - r * 2.5} ${c - r} ${y - r * 1.1}C${c - r} ${y + r * .4} ${x1 - w * .3} ${y1} ${x1 - 4} ${y1}`);
    $('.head', arrow).setAttribute('d', `M${x1 - 20} ${y1 - 17}L${x1} ${y1}L${x1 - 20} ${y1 + 17}`);
    const fade = $('linearGradient', arrow); fade.setAttribute('x1', x0); fade.setAttribute('x2', x1);
    if (!draw) return;
    arrow.classList.remove('go'); arrow.getBoundingClientRect(); arrow.classList.add('go');
  }

  function settle() {
    const on = rows.filter(r => r.classList.contains('on'));
    if (!wide.matches) { rows.forEach(r => { $('.then', r).style.top = ''; toggle(r, on.includes(r)); }); return; }
    rows.forEach(r => toggle(r, r === (on[0] || rows[0])));
    place(on[0] || rows[0], false);
  }
  arrow.classList.add('go');
  toggle(rows[0], true); // one open from the start, so people can see what picking does
  settle();
  new ResizeObserver(settle).observe(list);
  wide.addEventListener('change', settle);
  // The first arrow draws itself as the list comes into view
  new IntersectionObserver((entries, me) => entries.forEach(e => {
    if (!e.isIntersecting) return;
    me.disconnect();
    if (wide.matches) place($('.on', list));
  }), { threshold: 0.25 }).observe(list);
}
