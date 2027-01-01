// The full-page "I am able to help with" pop-up and the donor lists in the footer.
// It takes no payments yet: picking an amount ends at a page that says so.
import { $, $$, full } from './format.js';
import { PEOPLE, ORGANIZATIONS } from './donors.js';
import * as api from './api.js';

const PACKAGES = {
  individual: { Silver: 50, Gold: 250, Diamond: 500 },
  organization: { Silver: 2000, Gold: 5000, Diamond: 10000 },
};

export function support() {
  const dialog = $('#support'), views = $$('.plan > div', dialog);
  let kind = 'individual';

  function show(id) {
    views.forEach(v => { v.hidden = v.id !== id; });
    dialog.scrollTop = 0;
    $('h2', $('#' + id)).focus();
  }
  function packages(k) {
    kind = k;
    $$('[data-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === k));
    $$('[data-level]').forEach(b => { $('b', b).textContent = full(PACKAGES[k][b.dataset.level]); });
  }
  function picked(text) {
    $('#sup-picked').textContent = text;
    $('#support [data-sign]').hidden = Boolean(api.current());
    show('sup-done');
  }

  $$('[data-support]').forEach(b => b.addEventListener('click', () => {
    packages(b.dataset.support);
    dialog.showModal();
    show('sup-give');
  }));
  $$('[data-support-close]').forEach(b => b.addEventListener('click', () => dialog.close(), true)); // before the button's own action
  $$('[data-view]').forEach(b => b.addEventListener('click', () => show(b.dataset.view)));
  $$('[data-kind]').forEach(b => b.addEventListener('click', () => packages(b.dataset.kind)));
  $$('[data-amount]').forEach(b => b.addEventListener('click', () => picked(`You’d like to give ${full(+b.dataset.amount)}.`)));
  $$('[data-level]').forEach(b => b.addEventListener('click', () =>
    picked(`You’d like to be a ${b.dataset.level.toLowerCase()} sponsor as an ${kind}, for ${full(PACKAGES[kind][b.dataset.level])}.`)));

  for (const [id, list] of [['#donors', PEOPLE], ['#donor-orgs', ORGANIZATIONS]]) {
    $(id).replaceChildren(...list.map(d => {
      const li = document.createElement('li'), level = document.createElement('span');
      level.textContent = d.level || '';
      li.append(d.name, level);
      return li;
    }));
    $(id).hidden = !list.length;
  }
}

// Sources stay closed until someone opens them or follows a source number.
export function sources() {
  const box = $('#source-list');
  const reveal = n => {
    box.open = true;
    const item = n && $$('ol > li', box)[n - 1];
    (item || box).scrollIntoView({ block: item ? 'center' : 'start' });
    if (item) { item.tabIndex = -1; item.focus({ preventScroll: true }); }
  };
  $('summary', box).addEventListener('click', e => { if (!box.open) { e.preventDefault(); reveal(); } });
  $$('a[href="#sources"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); reveal(parseInt(a.textContent, 10)); }));
}
