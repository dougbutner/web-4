// Site settings. While supabaseUrl is empty the petition runs in preview mode:
// nothing leaves the visitor's device and the page says so. site/README.md has the setup steps.
export const CONFIG = {
  supabaseUrl: '',      // e.g. https://abcd1234.supabase.co
  supabaseAnonKey: '',  // the public "anon" key, never the service key
  emailCodes: false,    // set true once the project can send email (needs an SMTP provider)
  turnstileSiteKey: '', // optional Cloudflare Turnstile bot check for email codes
  ipLookup: 'https://api.country.is/', // returns {"ip","country"}; set '' to use the time zone only
};

// Shown on the page. backend/supabase.sql is what actually awards points; keep the two in step.
export const POINTS = { interested: 50, approve: 100, letter: 150, maxLetters: 10, referral: 250, local: 2500, state: 5000, legislator: 25000, minister: 50000, head: 100000 };
export const DOLLARS_PER_POINT = 1e6;

export const LEVELS = ['Not started', 'Interested', 'Exploring', 'On board'];
export const PEOPLE_PER_SIGNATURE = 10000; // level 1 needs 1,000 signatures per 10 million people
// The level a nation reaches when a checked official of this kind signs. On board also needs approval, not just interest.
export const levelOf = (role, stance) => role === 'head' ? (stance === 'approve' ? 3 : 2) : role === 'minister' ? 2 : role && role !== 'citizen' ? 1 : 0;
export const ROLES = { citizen: 'A citizen', local: 'A mayor or local official', state: 'A state or provincial official', legislator: 'A senator, MP or other national legislator', minister: 'A minister or central bank governor', head: 'A head of state or government' };
