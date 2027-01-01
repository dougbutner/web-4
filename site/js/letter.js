// Drafts a letter to an official. The visitor sends it themselves.
import { $ } from './format.js';
import { nameOf, theNation, countryOptions } from './names.js';
import * as api from './api.js';

const STATES = { AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming',AS:'American Samoa',GU:'Guam',MP:'Northern Mariana Islands',PR:'Puerto Rico',VI:'US Virgin Islands' };
const SUBJECT = 'Debt: a pretext for war, or for coming together?';

export async function copyText(text, field, msg, done) {
  try { await navigator.clipboard.writeText(text); msg.textContent = done; }
  catch { field.focus(); field.select(); msg.textContent = 'Your browser blocked copying. The text is selected, so press Ctrl or Cmd and C.'; }
}

export function letter(officials) {
  const nation = $('#l-country'), who = $('#who'), state = $('#state'), pick = $('#member'), body = $('#body'), signer = $('#s-country');
  let to = null, congress = null, edited = false, chosen = false, open = false;

  nation.append(...countryOptions());
  state.append(...Object.entries(STATES).map(([k, v]) => new Option(v, k)));

  function listOfficials(index) {
    const list = officials.nations[nation.value] || [];
    who.replaceChildren(
      ...(nation.value === 'US' ? [new Option('My senator or representative', 'congress')] : []),
      ...list.map((o, i) => new Option(`${o.name}, ${o.title}`, i)),
      new Option('Someone else', 'other'));
    if (index !== undefined) who.value = index;
    switchWho();
  }
  function switchWho() {
    $('#us').hidden = who.value !== 'congress'; $('#other').hidden = who.value !== 'other';
    const o = (officials.nations[nation.value] || [])[who.value];
    if (o) set({ greeting: `${o.title} ${o.name}`, name: `${o.name}, ${o.title}`, page: o.site, email: o.email, search: `${o.title} ${nameOf(nation.value)} official contact` });
    else if (who.value === 'congress') pickMember(); else other();
  }
  function other() {
    const name = $('#rep-name').value.trim();
    set({ greeting: name || 'Representative', name, email: $('#rep-email').value.trim() });
  }
  function pickMember() {
    const m = congress?.[pick.value];
    set(m ? { greeting: `${m.district === null ? 'Senator' : 'Representative'} ${m.last}`, name: `${m.district === null ? 'Senator' : 'Representative'} ${m.name}`, page: m.form, phone: m.phone } : { greeting: 'Representative', name: '' });
  }
  function set(next) {
    to = next;
    const form = $('#open-form'), page = next.page || (next.search && !next.email ? 'https://duckduckgo.com/?q=' + encodeURIComponent(next.search) : '');
    form.hidden = !page;
    if (page) { form.href = page; form.textContent = next.page ? 'Open their official page' : 'Search for their contact page'; }
    $('#rep-phone').textContent = [next.email && `Public email: ${next.email}.`, next.phone && `Phone: ${next.phone}.`].filter(Boolean).join(' ');
    write();
  }

  function write() {
    if (!edited) {
      const me = api.current(), approve = (me?.stance || $('input[name=stance]:checked').value) === 'approve';
      const constituent = (me?.country || signer.value) === nation.value;
      const sign = `${api.home}?${new URLSearchParams({ as: 'official', ...(api.live && me?.referral_no ? { r: me.referral_no } : {}) })}`;
      body.value = `Do you want debt to be the pretext for a global nuclear war, or the pretext for humanity coming together like never before?

Dear ${to.greeting},

If you have a few minutes, I’d like to show you a solution: ${api.home}

Interest compounds on the debts nations owe each other. When it grows faster than an economy, a country can only cut services, raise taxes, inflate its currency or default. Unpaid debt has been used as a pretext for force before.

The Global Debt Reset doesn’t erase the debt. Nations pay back what they borrowed first, with no more interest on interest. They agree between them how to settle the rest, in money or in value that lasts: trade deals, shared markets and cultural exchange. No more compounding interest is the first step.

This can only happen with leaders like you. I’m reaching out to you personally, ${constituent ? 'as your constituent, hoping you will represent our desire to explore this solution' : `from ${theNation(me?.country || signer.value)}, hoping you will bring this solution to your people`}.

${approve ? 'I support this plan, and I’m asking you to add your name.' : 'I’m still learning about this plan, and I’d value your view of it.'} You can sign as an official, either to approve it or to explore it further:
${sign}

Thank you for your time and your leadership.

${me?.name || $('#name').value.trim() || '[Your name]'}`;
    }
    if (open) grow();
    $('#open-mail').href = `mailto:${encodeURIComponent(to.email || '').replace('%40', '@')}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(body.value)}`;
    $('#open-mail').textContent = to.email ? `Email ${to.email}` : 'Open in my email app';
  }

  // Opens the box out to show the whole letter
  function grow() {
    const from = body.offsetHeight;
    body.style.transition = 'none'; body.style.height = '0';
    const full = body.scrollHeight + body.offsetHeight - body.clientHeight;
    body.style.height = from + 'px'; body.offsetHeight; // start the animation from the current height
    body.style.transition = ''; body.style.height = full + 'px';
  }
  $('#ask-politician').addEventListener('click', e => {
    e.preventDefault();
    open = true; grow(); $('#letter').scrollIntoView(); who.focus({ preventScroll: true });
  });
  addEventListener('resize', () => { if (open) grow(); });

  body.oninput = () => { edited = true; write(); };
  $('#rep-name').oninput = other; $('#rep-email').oninput = other;
  $('#name').addEventListener('input', write);
  $('#sign').addEventListener('change', write);
  who.onchange = switchWho;
  nation.onchange = () => { chosen = true; listOfficials(); };
  const follow = () => { if (!chosen) { nation.value = signer.value; listOfficials(); } };
  signer.addEventListener('change', follow); signer.addEventListener('sync', follow);

  state.onchange = async () => {
    pick.disabled = true; pick.replaceChildren(new Option(state.value ? 'Loading' : 'Choose a state first', '')); pickMember();
    if (!state.value) return;
    try { congress ??= await (await fetch('data/congress.json')).json(); }
    catch { pick.replaceChildren(new Option('The list didn’t load', '')); return; }
    const here = congress.filter(m => m.state === state.value).sort((a, b) => (a.district ?? -1) - (b.district ?? -1));
    pick.replaceChildren(new Option('Choose one', ''), ...here.map(m => new Option(
      m.district === null ? `Senator ${m.name}` : `${m.name}, ${m.district ? 'district ' + m.district : 'at large'}`, congress.indexOf(m))));
    pick.disabled = false;
  };
  pick.onchange = pickMember;

  $('#copy').onclick = () => copyText(body.value, body, $('#letter-msg'), $('#open-form').hidden ? 'Letter copied.' : 'Copied. Open their page and paste it into the contact form.');
  $('#sent').onclick = async () => {
    const msg = $('#letter-msg');
    if (!to.name) { msg.textContent = 'Choose who you wrote to first.'; return; }
    if (!api.current()) { msg.textContent = 'Thank you. Sign the petition to add this to your score.'; return; }
    try { await api.recordLetter(nation.value, to.name); msg.textContent = 'Thank you. Added to your score.'; }
    catch { msg.textContent = 'That didn’t save. Please try again.'; }
  };

  follow();
  api.onMe(me => { if (me && !chosen) { nation.value = me.country; listOfficials(); } else write(); });
  return (code, index) => { // "Write to them" elsewhere on the page
    chosen = true; edited = false; nation.value = code; listOfficials(index);
    $('#letter').scrollIntoView(); who.focus({ preventScroll: true });
  };
}
