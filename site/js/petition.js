import { POINTS, DOLLARS_PER_POINT } from './config.js';
import { $, fit, full, short } from './format.js';
import * as api from './api.js';

const RANKS = [[50000, 'World builder'], [10000, 'Peacemaker'], [2500, 'Ambassador'], [500, 'Messenger'], [1, 'Voice']];
const page = location.origin === 'null' ? '' : location.origin + location.pathname;
const params = new URLSearchParams(location.search);
const names = new Intl.DisplayNames(['en'], { type: 'region' });
const REGIONS = ('AD AE AF AG AI AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FM FO FR GA GB GD GE GH GI GL GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NU NZ OM PA PE PG PH PK PL PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VN VU WS XK YE ZA ZM ZW').split(' ');
const STATES = { AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming',AS:'American Samoa',GU:'Guam',MP:'Northern Mariana Islands',PR:'Puerto Rico',VI:'US Virgin Islands' };

export function petition(home) {
  let me = api.load(), member = null, congress = null, edited = false, picked = false;
  if (me && Boolean(me.preview) === api.live) me = null; // a preview signature doesn't count once the petition opens
  const country = $('#s-country'), body = $('#body');
  const stance = () => me?.stance || $('input[name=stance]:checked').value;
  const link = official => `${page}?${new URLSearchParams({ ...(me?.code && api.live ? { ref: me.code } : {}), ...(official ? { as: 'official' } : {}) })}`.replace(/\?$/, '') + (official ? '#petition' : '');

  // ---- Points
  const points = () => !me ? 0 : me.points ?? POINTS[me.stance] + (me.letter_sent ? POINTS.letter : 0);
  function showScore() {
    const p = points(), el = $('#erased');
    el.textContent = full(p * DOLLARS_PER_POINT);
    fit(el, { max: 96 });
    const rank = RANKS.find(([min]) => p >= min), next = [...RANKS].reverse().find(([min]) => p < min);
    $('#rank').textContent = !me ? 'Sign the petition to start your score.'
      : `${p.toLocaleString('en-US')} points. You’re a ${rank[1]}${next ? `, and ${(next[0] - p).toLocaleString('en-US')} points from ${next[1]}` : ''}.`
        + (api.live ? ` ${me.referrals || 0} people have signed through you.` : ' Referrals start counting when the petition opens.');
    $('#ref-link').value = link(false);
  }
  $('#points').innerHTML = [
    ['Say you want to learn more', POINTS.interested], ['Approve the plan', POINTS.approve], ['Write to your representative', POINTS.letter],
    ['Someone signs through your link', POINTS.referral], ['A mayor or local official signs', POINTS.local, 1],
    ['A state or provincial official signs', POINTS.state, 1], ['A senator, MP or national official signs', POINTS.national, 1],
  ].map(([text, p, hi]) => `<div class="${hi ? 'hi' : ''}"><span>${text}</span><b>${hi ? '+' : ''}${short(p * DOLLARS_PER_POINT, p % 1000 && p > 1000 ? 1 : 0)}</b></div>`).join('');

  async function copy(text, field, msg, done) {
    try { await navigator.clipboard.writeText(text); msg.textContent = done; }
    catch { field.focus(); field.select(); msg.textContent = 'Your browser blocked copying. The text is selected, so press Ctrl or Cmd and C.'; }
  }
  $('#ref-copy').onclick = () => copy($('#ref-link').value, $('#ref-link'), $('#ref-msg'), 'Link copied.');

  // ---- Signing
  country.append(...REGIONS.map(c => new Option(names.of(c), c)).sort((a, b) => a.text.localeCompare(b.text)));
  country.value = home.code;
  $('#preview').hidden = api.live;
  const role = $('#role');
  if (params.get('as') === 'official') role.value = 'national';
  const showOffice = () => { const off = role.value !== 'citizen'; $('#office-row').hidden = !off; $('#office').required = off; };
  role.onchange = showOffice; showOffice();
  $('#sign').onchange = () => writeLetter();

  function showSigned() {
    $('#sign').hidden = Boolean(me); $('#signed').hidden = !me;
    if (me) {
      $('#signed-h').textContent = !api.live ? 'Saved on this device' : me.stance === 'approve' ? 'You’ve signed. Thank you.' : 'You’re on the list. Thank you.';
      $('#signed-p').textContent = !api.live ? 'This is how signing will work. Your signature wasn’t sent anywhere.'
        : me.role !== 'citizen' ? 'We’ll be in touch to check your office before counting your signature as an official’s.'
        : 'Next, ask the person who represents you to do the same.';
      $('#switch').textContent = me.stance === 'approve' ? 'Change to “I want to learn more”' : 'I approve the plan now';
    }
    showScore(); writeLetter();
  }
  function keep(update) { me = { ...me, ...update }; api.save(me); showSigned(); }

  $('#sign').onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target)), msg = $('#sign-msg'), button = $('button', e.target);
    if (!api.live) {
      keep({ preview: true, name: f.name, stance: f.stance, role: f.role, country: f.country });
      return $('#signed-h').focus();
    }
    button.disabled = true; msg.textContent = 'Sending…';
    try {
      const r = await api.sign({ p_name: f.name, p_email: f.email, p_country: f.country, p_stance: f.stance, p_role: f.role, p_office: f.office || null, p_ref: params.get('ref') });
      if (r.status === 'already_signed') { msg.textContent = 'This email has already signed. Open the page on the device you signed with to see your score.'; return; }
      msg.textContent = '';
      keep({ ...r.progress, secret: r.secret, name: f.name, role: f.role, country: f.country });
      $('#signed-h').focus(); showTotals();
    } catch (err) { msg.textContent = `Your signature didn’t go through (${err.message}). Please try again.`; }
    finally { button.disabled = false; }
  };
  $('#switch').onclick = async () => {
    const next = me.stance === 'approve' ? 'interested' : 'approve';
    try { keep(api.live ? await api.setStance(me.secret, next) : { stance: next }); $('#signed-msg').textContent = 'Updated.'; }
    catch { $('#signed-msg').textContent = 'That didn’t save. Please try again.'; }
  };
  async function showTotals() {
    if (!api.live) return;
    try {
      const t = await api.totals();
      $('#totals').textContent = `${t.signatures.toLocaleString('en-US')} people in ${t.countries} countries have signed. Together they’ve erased ${short(t.points * DOLLARS_PER_POINT)} of symbolic debt.`;
      $('#totals').hidden = !t.signatures;
    } catch { /* the form still works without the count */ }
  }

  // ---- Letter
  const inUS = () => country.value === 'US';
  function writeLetter() {
    if (edited) return;
    const rep = inUS() ? member : null;
    const to = rep ? `${rep.district === null ? 'Senator' : 'Representative'} ${rep.last}` : (!inUS() && $('#rep-name').value.trim()) || 'Representative';
    const ask = stance() === 'approve'
      ? 'I support this plan and I ask you to sign the petition as an elected official.'
      : 'I want to learn more about this plan and I would like to know what you think of it. If you are interested too, you can say so on the petition.';
    body.value = `Dear ${to},

I’m writing as one of your constituents about the debt nations owe each other, and the interest that compounds on it.

When interest grows faster than the economy that pays it, a country can only cut services, raise taxes, inflate its currency or default. Unpaid debts have been used as a pretext for force before, and I don’t want them used that way again.

The Global Debt Reset proposes that nations keep the debt they owe, end the compounding interest between them, and repay the creditors’ loss through cultural exchange, tariff relief and shared markets.

${ask} You can choose “approve” or “want to learn more” here:
${link(true)}

I’d be grateful for a reply telling me where you stand.

Sincerely,
${me?.name || $('#name').value.trim() || '[Your name]'}`;
    mail();
  }
  function mail() {
    const to = inUS() ? '' : $('#rep-email').value.trim();
    $('#open-mail').href = `mailto:${encodeURIComponent(to).replace('%40', '@')}?subject=${encodeURIComponent('Will you sign the Global Debt Reset petition?')}&body=${encodeURIComponent(body.value)}`;
  }
  body.oninput = () => { edited = true; mail(); };
  $('#rep-name').oninput = writeLetter; $('#rep-email').oninput = mail; $('#name').oninput = writeLetter;

  const state = $('#state'), pick = $('#member');
  state.append(...Object.entries(STATES).map(([k, v]) => new Option(v, k)));
  state.onchange = async () => {
    choose(null);
    if (!state.value) { pick.disabled = true; pick.replaceChildren(new Option('Choose a state first', '')); return; }
    try { congress ??= await (await fetch('data/congress.json')).json(); }
    catch { pick.replaceChildren(new Option('The list didn’t load', '')); return; }
    const here = congress.filter(m => m.state === state.value).sort((a, b) => (a.district ?? -1) - (b.district ?? -1));
    pick.replaceChildren(new Option('Choose one', ''), ...here.map(m => new Option(
      m.district === null ? `Senator ${m.name}` : `${m.name}, ${m.district ? 'district ' + m.district : 'at large'}`, congress.indexOf(m))));
    pick.disabled = false;
  };
  pick.onchange = () => choose(congress[pick.value] || null);
  function choose(m) {
    member = m;
    const form = $('#open-form');
    form.hidden = !m?.form;
    if (m?.form) { form.href = m.form; form.textContent = `Open ${m.last}’s contact page`; }
    $('#rep-phone').textContent = m?.phone ? `Or call ${m.phone}.` : '';
    writeLetter();
  }
  $('#copy').onclick = () => copy(body.value, body, $('#letter-msg'), member?.form ? 'Copied. Open their contact page and paste it in.' : 'Letter copied.');
  $('#sent').onclick = async () => {
    const msg = $('#letter-msg');
    if (!me) { msg.textContent = 'Thank you. Sign the petition to add this to your score.'; return; }
    try { keep(api.live ? await api.recordLetter(me.secret) : { letter_sent: true }); msg.textContent = 'Thank you. Added to your score.'; }
    catch { msg.textContent = 'That didn’t save. Please try again.'; }
  };

  function setCountry(code) {
    if (!REGIONS.includes(code)) return;
    country.value = code; where();
  }
  const where = () => { $('#us').hidden = !inUS(); $('#other').hidden = inUS(); if (!inUS()) choose(null); else writeLetter(); };
  country.addEventListener('change', () => { picked = true; where(); });
  if (me?.country) { country.value = me.country; picked = true; }
  where(); showSigned(); showTotals();
  if (api.live && me?.secret) api.progress(me.secret).then(p => p && keep(p)).catch(() => {});
  addEventListener('resize', showScore);
  return code => { if (!picked) setCountry(code); };
}
