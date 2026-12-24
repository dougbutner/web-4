// How far each nation has come: three levels, the leaders, the officials who signed and the ones who could.
import { LEVELS, PEOPLE_PER_SIGNATURE, ROLES } from './config.js';
import { $ } from './format.js';
import { nameOf, theNation } from './names.js';
import * as api from './api.js';

const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
const count = n => n.toLocaleString('en-US');

export function progress(first, officials, population, writeTo) {
  let code = first, data = [], supporters = [];
  const needed = c => population[c] ? Math.ceil(population[c] / PEOPLE_PER_SIGNATURE) : null;
  const of = c => data.find(n => n.country === c) || { country: c, signatures: 0, officials: 0, official_level: 0 };
  const level = n => Math.max(n.official_level, needed(n.country) && n.signatures > needed(n.country) ? 1 : 0);
  const share = n => needed(n.country) ? n.signatures / needed(n.country) : 0;

  function draw() {
    const n = of(code), now = level(n), need = needed(code), nation = theNation(code);
    $('#p-name').textContent = nation[0].toUpperCase() + nation.slice(1);
    $('#p-now').textContent = now ? `is at level ${now}, ${LEVELS[now].toLowerCase()}` : 'hasn’t reached the first level yet';
    document.querySelectorAll('#ladder li').forEach((li, i) => {
      li.classList.toggle('done', i < now);
      if (i === now) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    $('#p-signs').textContent = need ? `${count(n.signatures)} of ${count(need)} signatures` : `${count(n.signatures)} signatures`;
    $('#p-bar').style.width = Math.min(100, share(n) * 100) + '%';

    const list = officials.nations[code] || [];
    $('#can-h').textContent = `Who can move ${nation} forward`;
    $('#can').replaceChildren(...list.map((o, i) => {
      const li = el('li'), text = el('div');
      text.append(el('b', o.name), el('span', `${o.title}. Could reach level ${o.role === 'head' ? 3 : 2}.`));
      if (o.email) { const a = el('a', o.email); a.href = 'mailto:' + o.email; text.append(a); }
      else if (/^https?:/.test(o.site || '')) { const a = el('a', 'Official page'); a.href = o.site; text.append(a); }
      const b = el('button', 'Write to them', 'link'); b.type = 'button'; b.onclick = () => writeTo(code, i);
      li.append(text, b); return li;
    }));
    $('#can-note').textContent = list.length ? `Every name checked since ${new Date(list.map(o => o.checked).sort()[0] + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}.` : 'We don’t have this nation’s officials listed yet. You can still write to one below.';
  }

  api.onPublic(d => {
    data = d.nation_progress; supporters = d.supporters;
    const ranked = [...data].sort((a, b) => level(b) - level(a) || share(b) - share(a)).slice(0, 10), top = ranked[0];
    const tag = api.isSample() ? 'Sample data. ' : '';
    $('#top-summary').textContent = tag + (top ? `${nameOf(top.country)} is in the lead` : 'No nation has started yet. Yours could be first.');
    $('#top').hidden = !top;
    $('#top').replaceChildren(...ranked.map(n => {
      const li = el('li'), steps = el('span', undefined, 'steps3');
      for (let i = 1; i <= 3; i++) steps.append(el('i', undefined, i <= level(n) ? 'on' : ''));
      steps.setAttribute('aria-hidden', 'true');
      li.append(el('b', nameOf(n.country)), steps, el('span', LEVELS[level(n)]), el('span', `${count(n.signatures)} signatures`));
      return li;
    }));
    $('#sup-note').textContent = supporters.length ? tag : 'No official has signed yet. The first ones will be listed here once we’ve checked who they are.';
    $('#sup').replaceChildren(...supporters.map(s => {
      const li = el('li');
      li.append(el('b', s.name), el('span', `${s.office}, ${nameOf(s.country)}`), el('span', s.stance === 'approve' ? 'Approves the plan' : 'Exploring the plan', 'tagline'));
      return li;
    }));
    draw();
  });
  draw();
  return c => { code = c.code; draw(); };
}
