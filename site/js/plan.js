// The full-page "plan for 2028" invitation. Opens once on every visit, as someone scrolls down out of
// the wings section, until they give an email address.
import { $, $$ } from './format.js';
import * as api from './api.js';

const JOINED = 'gdr.plan-joined';

export function plan() {
  const dialog = $('#plan'), form = $('#plan-form'), msg = $('#plan-msg'), wings = $('.wings');
  const remember = () => { try { localStorage.setItem(JOINED, '1'); } catch { /* private browsing */ } };
  const joined = () => { try { return Boolean(localStorage.getItem(JOINED)); } catch { return false; } };
  let shown = false, last = -1, jumped = location.hash ? Date.now() : 0;

  function open() {
    shown = true;
    if (!dialog.open) dialog.showModal();
  }
  $$('[data-plan-close]').forEach(b => b.addEventListener('click', () => dialog.close(), true)); // before the button's own action
  $('#plan-open').onclick = open;

  // Menu links glide past the section, and shouldn't be interrupted on the way.
  addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) jumped = Date.now(); }, true);
  addEventListener('scroll', () => {
    const edge = wings.getBoundingClientRect().bottom / innerHeight, passed = last >= 0.5 && edge < 0.5; // however fast they scroll
    last = edge;
    if (passed && !shown && Date.now() - jumped > 2000 && !$('dialog[open]') && !joined()) open();
  }, { passive: true });

  form.onsubmit = async e => {
    e.preventDefault();
    const email = $('#plan-email').value.trim(), button = $('button', form);
    button.disabled = true; msg.textContent = 'One moment…';
    try {
      await api.askForPlan(email);
      msg.textContent = '';
      remember();
      $('#plan-done-p').textContent = api.live ? `We’ll send the plan to ${email}.` : 'This is a preview, so your email wasn’t sent anywhere.';
      $('#plan-next').hidden = $('#plan-done [data-sign]').hidden = Boolean(api.current());
      $('#plan-ask').hidden = true; $('#plan-done').hidden = false; $('#plan-done-h').focus();
    } catch (err) { msg.textContent = `That didn’t work: ${err.message}.`; }
    button.disabled = false;
  };
}
