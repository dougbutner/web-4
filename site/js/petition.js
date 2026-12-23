// Signing: fill in the form, prove who you are, done. One form serves the page section and the pop-up.
import { CONFIG, ROLES, DOLLARS_PER_POINT } from './config.js';
import { $, $$, short } from './format.js';
import { countryOptions, REGIONS } from './names.js';
import * as api from './api.js';

const params = new URLSearchParams(location.search);
const ref = /^\d{1,15}$/.test(params.get('r') || '') ? Number(params.get('r')) : null;

export function petition(homeCode) {
  const box = $('#sign-box'), slot = $('#sign-slot'), dialog = $('#sign-dialog');
  const form = $('#sign'), verify = $('#verify'), country = $('#s-country'), role = $('#role');
  let picked = false, then = null, email = '', captcha;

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
    api.hold({ p_name: f.name.trim(), p_country: f.country, p_postal: f.postal.trim(), p_affirmed: true, p_stance: f.stance, p_role: f.role,
      p_office: f.office?.trim() || null, p_show_name: Boolean(f.show), p_ref: ref });
    toVerify();
  };

  // ---- Step 2
  function toVerify() {
    step(2);
    $('#code-row').hidden = true; $('#verify-msg').textContent = '';
    $('#email-way').hidden = api.live && !CONFIG.emailCodes;
    $('#verify-h').focus();
    if (api.live && CONFIG.emailCodes && CONFIG.turnstileSiteKey) loadCaptcha();
  }
  function loadCaptcha() {
    if (captcha) return;
    captcha = { token: null };
    window.gdrCaptcha = () => { captcha.id = window.turnstile.render('#captcha', { sitekey: CONFIG.turnstileSiteKey, callback: t => { captcha.token = t; } }); };
    document.head.append(Object.assign(document.createElement('script'), { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=gdrCaptcha&render=explicit' }));
  }
  const busy = async (button, work) => {
    const msg = $('#verify-msg');
    button.disabled = true; msg.textContent = 'One moment…';
    try { msg.textContent = await work() || ''; } catch (err) { msg.textContent = `That didn’t work: ${err.message}.`; }
    button.disabled = false;
  };
  const preview = () => { if (api.pending()) api.previewSign(); else { step(1); $('#name').focus(); } };
  $('#google').onclick = e => api.live ? busy(e.currentTarget, api.google) : preview();
  $('#email-form').onsubmit = e => {
    e.preventDefault();
    if (!api.live) return preview();
    busy($('#send-code'), async () => {
      if (captcha && !captcha.token) return 'Finish the check above first.';
      email = $('#email').value.trim();
      await api.sendCode(email, captcha?.token);
      if (captcha) { captcha.token = null; window.turnstile.reset(captcha.id); }
      $('#code-row').hidden = false; $('#code').focus();
      return `We sent a code to ${email}.`;
    });
  };
  $('#code-form').onsubmit = e => {
    e.preventDefault();
    busy($('#check-code'), async () => {
      await api.checkCode(email, $('#code').value.replace(/\s/g, ''));
      if (!api.current()) { step(1); $('#form-msg').textContent = 'You’re signed in, but haven’t signed the petition yet. Fill this in to sign.'; }
    });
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

  api.onPublic(({ petition_totals: t }) => {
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
