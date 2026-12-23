import { CONFIG } from './config.js';
export const live = Boolean(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);

async function call(fn, args = {}) {
  const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: CONFIG.supabaseAnonKey, Authorization: `Bearer ${CONFIG.supabaseAnonKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const body = await r.json().catch(() => null);
  if (!r.ok) throw new Error(body?.message || `The petition server answered ${r.status}`);
  return body;
}
export const sign = p => call('sign_petition', p);
export const setStance = (secret, stance) => call('set_stance', { p_secret: secret, p_stance: stance });
export const recordLetter = secret => call('record_letter', { p_secret: secret });
export const progress = secret => call('my_progress', { p_secret: secret });
export const totals = () => call('petition_totals');

const KEY = 'gdr.signature';
export const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
export const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private browsing */ } };
