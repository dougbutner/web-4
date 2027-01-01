// The full-page "plan for 2028" invitation. Opens once, as someone scrolls down out of the wings section.
import { $, $$ } from './format.js';
import * as api from './api.js';

const SEEN = 'gdr.plan', QUIET_DAYS = 30;

export function plan() {
  const dialog = $('#plan'), form = $('#plan-form'), msg = $('#plan-msg'), wings = $('.wings');
  const remember = until => { try { localStorage.setItem(SEEN, until); } catch { /* private browsing */ } };
  const quiet = () => { try { return Number(localStorage.getItem(SEEN)) > Date.now(); } catch { return false; } };
  let shown = false, last = scrollY, jumped = location.hash ? Date.now() : 0;

  function open() {
    shown = true;
    if (!dialog.open) dialog.showModal();
  }
  // Closing it, however they do, means they've seen it. Signing up means never again.
  dialog.addEventListener('close', () => { if (!quiet()) remember(Date.now() + QUIET_DAYS * 864e5); });
  $$('[data-plan-close]').forEach(b => b.addEventListener('click', () => dialog.close(), true)); // before the button's own action
  $('#plan-open').onclick = open;

  // Menu links glide past the section, and shouldn't be interrupted on the way.
  addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) jumped = Date.now(); }, true);
  addEventListener('scroll', () => {
    const down = scrollY > last, edge = wings.getBoundingClientRect().bottom / innerHeight;
    last = scrollY;
    if (down && !shown && edge < 0.5 && edge > -0.5 && Date.now() - jumped > 2000 && !$('dialog[open]') && !quiet()) open();
  }, { passive: true });

  form.onsubmit = async e => {
    e.preventDefault();
    const email = $('#plan-email').value.trim(), button = $('button', form);
    button.disabled = true; msg.textContent = 'One moment…';
    try {
      await api.askForPlan(email);
      msg.textContent = '';
      remember(Number.MAX_SAFE_INTEGER);
      $('#plan-done-p').textContent = api.live ? `We’ll send the plan to ${email}.` : 'This is a preview, so your email wasn’t sent anywhere.';
      $('#plan-next').hidden = $('#plan-done [data-sign]').hidden = Boolean(api.current());
      $('#plan-ask').hidden = true; $('#plan-done').hidden = false; $('#plan-done-h').focus();
    } catch (err) { msg.textContent = `That didn’t work: ${err.message}.`; }
    button.disabled = false;
  };
}
