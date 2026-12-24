// Signing: fill in the form, prove who you are, done. One form serves the page section and the pop-up.
import { ROLES, DOLLARS_PER_POINT } from './config.js';
import { $, $$, short } from './format.js';
import { countryOptions, REGIONS } from './names.js';
import * as api from './api.js';

const params = new URLSearchParams(location.search);
const ref = /^\d{1,15}$/.test(params.get('r') || '') ? Number(params.get('r')) : null;

export function petition(homeCode) {
  const box = $('#sign-box'), slot = $('#sign-slot'), dialog = $('#sign-dialog');
  const form = $('#sign'), verify = $('#verify'), country = $('#s-country'), role = $('#role');
  let picked = false, then = null, email = '', ways = null;

  // ---- The pop-up borrows the form from the page and gives it back
  function open(stance) {
    if (stance) $(`#st-${stance}`).checked = true;
    if (!dialog.open) { $('#dialog-slot').append(box); dialog.showModal(); }
    (api.current() ? $('#signed-h') : verify.hidden ? $('#name') : $('#verify-h')).focus();
  }
  dialog.addEventListener('close', () => { slot.append(box); then = null; });
  $('#dialog-close').onclick = () => dialog.close();
  $$('[data-sign]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); open(b.dataset.sign); }));

  // ---- Step 1
  country.append(...countryOptions());
  country.value = homeCode;
  role.append(...Object.entries(ROLES).map(([k, v]) => new Option(v, k)));
  if (params.get('as') === 'official') role.value = 'legislator';
  const showOffice = () => { const off = role.value !== 'citizen'; $('#office-row').hidden = !off; $('#office').required = off; };
  role.onchange = showOffice; showOffice();
  $('#preview').hidden = api.live;

  function step(n) {
    form.hidden = n !== 1; verify.hidden = n !== 2; $('#signed').hidden = n !== 3;
  }
  form.onsubmit = e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    api.hold({ name: f.name.trim(), country: f.country, postal: f.postal.trim(), affirmed: true, stance: f.stance, role: f.role,
      office: f.office?.trim() || '', show_name: Boolean(f.show), ref });
    toVerify();
  };

  // ---- Step 2
  function toVerify() {
    step(2);
    $('#code-row').hidden = true; $('#verify-msg').textContent = '';
    showWays();
    if (api.live && !ways) busy(null, api.refresh);
    $('#verify-h').focus();
  }
  // Which ways to confirm are on is set in the Google Sheet. Google draws its own button.
  function showWays() {
    if (!api.live || verify.hidden) return;
    $('#google').hidden = true;
    $('#email-way').hidden = !ways?.email_codes;
    $('#email-form label').textContent = ways?.google_client_id ? 'Or get a code by email' : 'Get a code by email';
    $('#not-open').hidden = !ways || ways.email_codes || Boolean(ways.google_client_id);
    if (ways?.google_client_id && !$('#google-official')) googleButton(ways.google_client_id);
  }
  function googleButton(client_id) {
    const slot = Object.assign(document.createElement('div'), { id: 'google-official' });
    $('#google').after(slot);
    document.head.append(Object.assign(document.createElement('script'), {
      src: 'https://accounts.google.com/gsi/client',
      onload() {
        const { id } = window.google.accounts;
        id.initialize({ client_id, callback: ({ credential }) => busy(null, () => confirmed(api.google(credential))) });
        id.renderButton(slot, { theme: 'outline', size: 'large', text: 'continue_with', width: Math.min(400, slot.clientWidth || 300) });
      },
      onerror() { slot.remove(); $('#verify-msg').textContent = 'Google sign-in didn’t load. Check that nothing is blocking it, then try again.'; },
    }));
  }
  async function confirmed(work) {
    await work;
    if (!api.current()) { step(1); $('#form-msg').textContent = 'You’re signed in, but haven’t signed the petition yet. Fill this in to sign.'; }
  }
  const busy = async (button, work) => {
    const msg = $('#verify-msg');
    if (button) button.disabled = true;
    msg.textContent = 'One moment…';
    try { msg.textContent = await work() || ''; } catch (err) { msg.textContent = `That didn’t work: ${err.message}.`; }
    if (button) button.disabled = false;
  };
  const preview = () => { if (api.pending()) api.previewSign(); else { step(1); $('#name').focus(); } };
  $('#google').onclick = preview;
  $('#email-form').onsubmit = e => {
    e.preventDefault();
    if (!api.live) return preview();
    busy($('#send-code'), async () => {
      email = $('#email').value.trim();
      await api.sendCode(email);
      $('#code-row').hidden = false; $('#code').focus();
      return `We sent a code to ${email}.`;
    });
  };
  $('#code-form').onsubmit = e => {
    e.preventDefault();
    busy($('#check-code'), () => confirmed(api.checkCode(email, $('#code').value.replace(/\s/g, ''))));
  };
  $('#back').onclick = () => { step(1); $('#name').focus(); };
  $('#returning').onclick = () => { api.hold(null); toVerify(); };

  // ---- Step 3
  let was = null;
  api.onMe(me => {
    if (!me) { if (!$('#signed').hidden) step(1); was = null; return; }
    step(3);
    const official = me.role !== 'citizen' && !me.verified;
    $('#signed-h').textContent = !api.live ? 'Saved on this device' : me.stance === 'approve' ? 'You’ve signed. Thank you.' : 'You’re on the list. Thank you.';
    $('#signed-p').textContent = !api.live ? 'This is how signing will work. Your signature wasn’t sent anywhere.'
      : official ? 'We’ll contact you to check your office. After that your name and office appear in the list of officials.'
      : 'Your signature is confirmed. Next, ask the people who represent you.';
    $('#switch').textContent = me.stance === 'approve' ? 'Change to “I want to learn more”' : 'I approve the plan now';
    if (!was) {
      const next = then; then = null;
      if (next) { dialog.close(); next(); } else if (dialog.open) $('#signed-h').focus();
    }
    was = me;
  });
  const act = (work, done) => async () => {
    const msg = $('#signed-msg');
    try { await work(); msg.textContent = done; } catch { msg.textContent = 'That didn’t save. Please try again.'; }
  };
  $('#switch').onclick = act(() => api.setStance(api.current().stance === 'approve' ? 'interested' : 'approve'), 'Updated.');
  $('#to-letter').onclick = () => { if (dialog.open) dialog.close(); };
  $('#withdraw').onclick = () => { $('#withdraw-sure').hidden = false; };
  $('#withdraw-no').onclick = () => { $('#withdraw-sure').hidden = true; };
  $('#withdraw-yes').onclick = act(async () => { await api.withdraw(); $('#withdraw-sure').hidden = true; form.reset(); country.value = homeCode; showOffice(); }, '');

  api.onPublic(d => {
    const t = d.petition_totals;
    ways = d; showWays();
    $('#totals').hidden = !t?.signatures;
    if (t) $('#totals').textContent = `${api.isSample() ? 'Sample data: ' : ''}${t.signatures.toLocaleString('en-US')} people in ${t.countries} countries have signed. Together they’ve transmuted ${short(t.points * DOLLARS_PER_POINT)} of symbolic interest.`;
  });

  country.addEventListener('change', () => { picked = true; });
  return {
    setCountry(code) { if (!picked && REGIONS.includes(code)) { homeCode = code; country.value = code; country.dispatchEvent(new Event('sync')); } },
    // Runs `next` now if they have signed, otherwise once they do.
    needSignature(next) { if (api.current()) next(); else { open(); then = next; } },
  };
}
