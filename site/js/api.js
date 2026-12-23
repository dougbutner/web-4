// The petition's data. Live: Supabase. Preview: this browser only, and the page says so.
import { CONFIG, POINTS } from './config.js';
import { SAMPLE } from './sample.js';

export const live = Boolean(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);
export const home = location.origin === 'null' ? '' : location.origin + location.pathname;

const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, v) => { try { v === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(v)); } catch { /* private browsing */ } };

let client;
async function db() {
  if (client) return client;
  await new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'),
    { src: 'js/vendor-supabase-2.121.0.js', onload: ok, onerror: () => no(new Error('The sign-in code didn’t load')) })));
  return client = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, { auth: { flowType: 'pkce' } });
}
async function rpc(fn, args) {
  const { data, error } = await (await db()).rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
}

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
  if (!live) { if (read(LOCAL)) setMe(local({})); return { signedIn: false }; }
  const { data } = await (await db()).auth.getSession(); // also finishes a Google redirect
  if (!data.session) return { signedIn: false };
  await finish();
  return { signedIn: true };
}
export async function google() {
  const { error } = await (await db()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: home } });
  if (error) throw new Error(error.message);
}
export async function sendCode(email, captchaToken) {
  const { error } = await (await db()).auth.signInWithOtp({ email, options: { emailRedirectTo: home, captchaToken } });
  if (error) throw new Error(error.message);
}
export async function checkCode(email, token) {
  const { error } = await (await db()).auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw new Error(error.message);
  await finish();
}
export async function signOut() { if (live) await (await db()).auth.signOut(); setMe(null); }

// The form is kept while the person confirms who they are, which may leave the page.
const PENDING = 'gdr.pending';
export const hold = form => write(PENDING, form);
export const pending = () => read(PENDING);
async function finish() {
  const form = pending();
  const result = form ? await rpc('sign_petition', form) : await rpc('my_progress');
  write(PENDING, null);
  setMe(result);
}
export function previewSign() {
  const f = pending(); write(PENDING, null);
  setMe(local({ name: f.p_name, country: f.p_country, stance: f.p_stance, role: f.p_role, show_name: f.p_show_name, verified: false,
    referral_no: null, referrals: 0, officials: 0, rank: null, activity: [{ kind: 'signed', at: new Date().toISOString() }] }));
}

// ---- What a signer can do
export const setStance = async stance => setMe(live ? await rpc('update_signature', { p_stance: stance }) : local({ stance }));
export const setShowName = async show => setMe(live ? await rpc('update_signature', { p_show_name: show }) : local({ show_name: show }));
export const claimReferral = async () => setMe(live ? await rpc('claim_referral') : local({ referral_no: 1 }));
export async function recordLetter(country, official) {
  if (live) return setMe(await rpc('record_letter', { p_country: country, p_official: official }));
  const activity = me.activity.some(a => a.kind === 'letter' && a.detail === official) ? me.activity
    : [{ kind: 'letter', detail: official, at: new Date().toISOString() }, ...me.activity];
  return setMe(local({ activity }));
}
export async function withdraw() {
  if (live) await rpc('withdraw_signature'); else write(LOCAL, null);
  setMe(null);
}

// ---- Public numbers
let sample = false;
export const isSample = () => sample;
const refreshers = [];
export const onPublic = f => refreshers.push(f);
export async function refresh() {
  const d = live
    ? Object.fromEntries(await Promise.all(['leaderboard', 'nation_progress', 'supporters', 'petition_totals'].map(async f => [f, await rpc(f)])))
    : sample ? SAMPLE : { leaderboard: [], nation_progress: [], supporters: [], petition_totals: null };
  refreshers.forEach(f => f(d));
}
export function showSample(on) { sample = on; return refresh(); }
