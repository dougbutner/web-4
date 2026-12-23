// Site settings. While supabaseUrl is empty the petition runs in preview mode:
// nothing leaves the visitor's device and the page says so.
export const CONFIG = {
  supabaseUrl: '',      // e.g. https://abcd1234.supabase.co
  supabaseAnonKey: '',  // the public "anon" key, never the service key
  ipLookup: 'https://api.country.is/', // returns {"ip","country"}; set '' to use the time zone only
};

// Shown on the page. backend/supabase.sql is what actually awards points; keep the two in step.
export const POINTS = { interested: 50, approve: 100, letter: 150, referral: 250, local: 2500, state: 5000, national: 25000 };
export const DOLLARS_PER_POINT = 1e6;
