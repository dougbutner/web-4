// The petition's data. Live: the Google Sheet, through backend/Code.gs. Preview: this browser only, and the page says so.
import { CONFIG, POINTS } from './config.js';
import { SAMPLE } from './sample.js';

export const live = Boolean(CONFIG.backendUrl);
export const home = location.origin === 'null' ? '' : location.origin + location.pathname;

const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, v) => { try { v === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(v)); } catch { /* private browsing */ } };

const TOKEN = 'gdr.session';
async function ask(options) {
  let out;
  try { out = await (await fetch(CONFIG.backendUrl, options)).json(); } catch { throw new Error('We couldn’t reach the petition'); }
  if (out.error) throw new Error(out.error);
  return out.data;
}
// Sent as plain text because Apps Script can't answer the extra check browsers make for JSON.
const post = (action, args) => ask({ method: 'POST', body: JSON.stringify({ action, token: read(TOKEN), ...args }) });

// ---- Who is signed in. `me` is null until they have signed the petition.
let me = null;
const watchers = [];
export const current = () => me;
export const onMe = f => { watchers.push(f); f(me); };
function setMe(next) { me = next; watchers.forEach(f => f(me)); return me; }

// ---- Preview stand-in for the database
const LOCAL = 'gdr.preview';
function local(change) {
  const m = { ...read(LOCAL), ...change };
  m.points = POINTS[m.stance] + POINTS.letter * Math.min(POINTS.maxLetters, m.activity.filter(a => a.kind === 'letter').length);
  write(LOCAL, m);
  return m;
}

// ---- Sign-in
export async function start() {
  if (!live) { if (read(LOCAL)) setMe(local({})); return; }
  if (!read(TOKEN)) return;
  try { setMe(await post('me')); } catch (err) { if (/sign in again/.test(err.message)) write(TOKEN, null); else throw err; }
}
export const google = credential => finish('google', { credential });
export const sendCode = email => post('send_code', { email });
export const checkCode = (email, code) => finish('check_code', { email, code });
export function signOut() { write(TOKEN, null); setMe(null); }

// The form is kept until the person confirms who they are.
let form = null;
export const hold = f => { form = f; };
export const pending = () => form;
async function finish(action, args) {
  const { token, me: signer } = await post(action, { ...args, form });
  form = null;
  write(TOKEN, token);
  setMe(signer);
  if (signer) refresh().catch(() => {});
}
export function previewSign() {
  const { name, country, stance, role, show_name } = form; form = null;
  setMe(local({ name, country, stance, role, show_name, verified: false,
    referral_no: null, referrals: 0, officials: 0, rank: null, activity: [{ kind: 'signed', at: new Date().toISOString() }] }));
}

// ---- What a signer can do
export const setStance = async stance => setMe(live ? await post('update', { stance }) : local({ stance }));
export const setShowName = async show => setMe(live ? await post('update', { show_name: show }) : local({ show_name: show }));
export const claimReferral = async () => setMe(live ? await post('claim_referral') : local({ referral_no: 1 }));
export async function recordLetter(country, official) {
  if (live) return setMe(await post('record_letter', { country, official }));
  const activity = me.activity.some(a => a.kind === 'letter' && a.detail === official) ? me.activity
    : [{ kind: 'letter', detail: official, at: new Date().toISOString() }, ...me.activity];
  return setMe(local({ activity }));
}
export async function withdraw() {
  if (live) { await post('withdraw'); write(TOKEN, null); } else write(LOCAL, null);
  setMe(null);
}

// ---- The plan for 2028, by email
export const askForPlan = async email => { if (live) await post('ask_for_plan', { email }); };

// ---- Public numbers
let sample = false;
export const isSample = () => sample;
const refreshers = [];
export const onPublic = f => refreshers.push(f);
export async function refresh() {
  const d = live
    ? await ask()
    : sample ? SAMPLE : { leaderboard: [], nation_progress: [], supporters: [], petition_totals: null };
  refreshers.forEach(f => f(d));
}
export function showSample(on) { sample = on; return refresh(); }
