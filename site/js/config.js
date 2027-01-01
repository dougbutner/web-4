// Site settings. If backendUrl is empty the petition runs in preview mode:
// nothing leaves the visitor's device and the page says so. backend/README.md has the setup steps.
export const CONFIG = {
  backendUrl: 'https://script.google.com/macros/s/AKfycbz6c4lBfWPG4_CVQouVeEKiLMivF58Dn6ViiDaPDzQjA51djTYUFo2lkw2S3Tirg6wh/exec', // the web app address from Apps Script
  ipLookup: 'https://api.country.is/', // returns {"ip","country"}; set '' to use the time zone only
};

// Shown on the page. backend/Code.gs is what actually awards points; keep the two in step.
export const POINTS = { interested: 50, approve: 100, letter: 150, maxLetters: 10, referral: 250, local: 2500, state: 5000, legislator: 25000, minister: 50000, head: 100000 };
export const DOLLARS_PER_POINT = 1e6;

export const LEVELS = ['Not started', 'Interested', 'Exploring', 'On board'];
export const PEOPLE_PER_SIGNATURE = 10000; // level 1 needs 1,000 signatures per 10 million people
// The level a nation reaches when a checked official of this kind signs. On board also needs approval, not just interest.
export const levelOf = (role, stance) => role === 'head' ? (stance === 'approve' ? 3 : 2) : role === 'minister' ? 2 : role && role !== 'citizen' ? 1 : 0;
export const ROLES = { citizen: 'A citizen', local: 'A mayor or local official', state: 'A state or provincial official', legislator: 'A senator, MP or other national legislator', minister: 'A minister or central bank governor', head: 'A head of state or government' };
