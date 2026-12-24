// The visitor's own score, referral link and activity, and the public leaderboard.
import { POINTS, DOLLARS_PER_POINT } from './config.js';
import { $, fit, full, short } from './format.js';
import { nameOf } from './names.js';
import { copyText } from './letter.js';
import * as api from './api.js';

const RANKS = [[100000, 'World builder'], [25000, 'Peacemaker'], [2500, 'Ambassador'], [500, 'Messenger'], [1, 'Voice']];
const el = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; };
const money = p => short(p * DOLLARS_PER_POINT, p >= 1000 && p % 1000 ? 1 : 0);

export function score(needSignature) {
  $('#points').innerHTML = [
    ['Say you want to learn more', POINTS.interested], ['Approve the plan', POINTS.approve], [`Write to an official, up to ${POINTS.maxLetters}`, POINTS.letter],
    ['Someone signs through your link', POINTS.referral], ['A mayor or local official signs', POINTS.local, 1],
    ['A state or provincial official signs', POINTS.state, 1], ['A senator, MP or national legislator signs', POINTS.legislator, 1],
    ['A minister or central bank governor signs', POINTS.minister, 1], ['A head of state or government signs', POINTS.head, 1],
  ].map(([text, p, hi]) => `<div class="${hi ? 'hi' : ''}"><span>${text}</span><b>${hi ? '+' : ''}${money(p)}</b></div>`).join('');

  const link = me => `${api.home}?r=${me.referral_no}`;
  function draw(me) {
    const p = me?.points || 0, amount = $('#erased');
    amount.textContent = full(p * DOLLARS_PER_POINT);
    fit(amount, { max: 96 });
    const rank = RANKS.find(([min]) => p >= min), next = [...RANKS].reverse().find(([min]) => p < min);
    $('#rank').textContent = !me ? 'Sign the petition to start your score.'
      : `${p.toLocaleString('en-US')} points. You’re a ${rank[1]}${next ? `, and ${(next[0] - p).toLocaleString('en-US')} points from ${next[1]}` : ''}.`;

    const has = Boolean(me?.referral_no);
    $('#ref-make').hidden = has; $('#ref-have').hidden = !has;
    $('#ref-make p').textContent = me ? 'You’ve signed, so your link is ready to generate.' : 'Sign the petition to unlock your own numbered link.';
    $('#generate').textContent = me ? 'Generate my link' : 'Sign and generate my link';
    if (has) { $('#ref-no').textContent = `You’re number ${me.referral_no.toLocaleString('en-US')}`; $('#ref-link').value = link(me); }
    $('#ref-preview').hidden = api.live || !has;

    $('#mine').hidden = !me;
    if (!me) return;
    $('#stats').replaceChildren(...[
      [me.rank ? '#' + me.rank.toLocaleString('en-US') : '–', 'on the leaderboard'], [me.referrals, 'people signed through you'],
      [me.officials, 'of them checked officials'], [me.activity.filter(a => a.kind === 'letter').length, 'letters sent'],
    ].map(([n, label]) => { const d = document.createElement('div'); d.append(el('b', n), el('span', label)); return d; }));
    $('#log').replaceChildren(...me.activity.map(a => {
      const li = document.createElement('li');
      li.append(el('span', a.kind === 'signed' ? 'You signed the petition' : a.kind === 'letter' ? `You wrote to ${a.detail}` : `Someone in ${nameOf(a.detail)} signed through your link`),
        el('time', new Date(a.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })));
      return li;
    }));
    $('#show-me').checked = me.show_name;
    $('#sign-out').hidden = !api.live;
  }
  api.onMe(draw);
  addEventListener('resize', () => fit($('#erased'), { max: 96 }));

  const msg = $('#ref-msg');
  $('#generate').onclick = () => needSignature(async () => {
    msg.textContent = '';
    try { await api.claimReferral(); $('#refer').scrollIntoView(); $('#ref-copy').focus({ preventScroll: true }); }
    catch { msg.textContent = 'Your link couldn’t be made. Please try again.'; }
  });
  $('#ref-copy').onclick = () => copyText($('#ref-link').value, $('#ref-link'), msg, 'Link copied.');
  $('#show-me').onchange = async e => { try { await api.setShowName(e.target.checked); api.refresh(); } catch { e.target.checked = !e.target.checked; } };
  $('#sign-out').onclick = () => api.signOut();

  api.onPublic(({ leaderboard }) => {
    $('#board-note').textContent = leaderboard.length ? (api.isSample() ? 'Sample data.' : '') : 'Nobody is on the board yet. Signers choose whether to appear.';
    $('#board').replaceChildren(...leaderboard.map(r => {
      const li = document.createElement('li');
      li.append(el('b', r.rank), el('span', `${r.name}, ${nameOf(r.country)}`), el('span', money(r.points)));
      return li;
    }));
  });
}
