/**
 * Global Debt Reset petition: saves signatures from the website in this Google Sheet.
 * Paste into the Sheet's Extensions > Apps Script, then deploy as a web app that runs as you and
 * is open to anyone. backend/README.md has the steps.
 *
 * Visitors never see the Sheet. They can only do what ACTIONS lists, for the account they confirmed.
 *
 * @OnlyCurrentDoc
 */

const STATEMENT = '2026-12'; // which petition wording people are signing
// The page shows the same numbers from site/js/config.js. Keep the two in step.
const POINTS = { interested: 50, approve: 100, letter: 150, maxLetters: 10, referral: 250, local: 2500, state: 5000, legislator: 25000, minister: 50000, head: 100000 };
const OFFICES = ['head', 'minister', 'legislator', 'state', 'local'];
const SESSION_DAYS = 90;
const CODE_MINUTES = 10;
const CODES_PER_EMAIL = 3; // every six hours
const PUBLIC_SECONDS = 120; // how long the public numbers may lag behind edits made in the Sheet

// ---------- Requests

function doGet() {
  return reply(() => publicData());
}

function doPost(e) {
  return reply(() => {
    const q = JSON.parse(e.postData.contents);
    if (!Object.prototype.hasOwnProperty.call(ACTIONS, q.action)) fail('Unknown request');
    return ACTIONS[q.action](q);
  });
}

const ACTIONS = {
  google: q => signIn(googleEmail(q.credential), q.form),
  send_code: q => sendCode(q.email),
  check_code: q => signIn(checkCode(q.email, q.code), q.form),
  // Anyone can ask for the plan for 2028. No account needed, and the answer is the same if they've asked before.
  ask_for_plan: q => {
    const email = cleanEmail(q.email), key = emailKey(email);
    locked(() => {
      if (rows('Plan emails', 'Email').some(r => emailKey(r.Email) === key)) return;
      append('Plan emails', { 'Asked at': new Date(), Email: email });
      SpreadsheetApp.flush();
    });
    return null;
  },
  me: q => progress(account(q.token)),
  update: q => change(q, signer => {
    if (q.stance !== undefined) set(signer, 'Choice', oneOf(q.stance, ['interested', 'approve']));
    if (q.show_name !== undefined) set(signer, 'On leaderboard', q.show_name === true);
  }),
  // Numbers go up by one for each person who generates a link, and are never used twice.
  claim_referral: q => change(q, signer => {
    if (signer['Referral number']) return;
    const props = PropertiesService.getScriptProperties();
    const last = rows('Signatures').reduce((max, r) => Math.max(max, Number(r['Referral number']) || 0), Number(props.getProperty('LAST_REFERRAL')) || 0);
    props.setProperty('LAST_REFERRAL', String(last + 1));
    set(signer, 'Referral number', last + 1);
  }),
  record_letter: q => change(q, signer => {
    const country = countryCode(q.country), name = text(q.official, 2, 200, 'Name the official');
    const mine = rows('Letters').filter(l => l['Signer ID'] === signer['Signer ID']);
    if (mine.length >= 200 || mine.some(l => l.Country === country && l.Official === name)) return;
    append('Letters', { 'Sent at': new Date(), 'Signer ID': signer['Signer ID'], Country: country, Official: name });
  }),
  withdraw: q => {
    const email = account(q.token);
    save(() => {
      const signer = find(email);
      if (!signer) return;
      rows('Letters').filter(l => l['Signer ID'] === signer['Signer ID']).reverse().forEach(l => sheet('Letters').deleteRow(l._row));
      sheet('Signatures').deleteRow(signer._row);
    });
    return null;
  },
};

function reply(work) {
  let out;
  try {
    out = { data: work() };
  } catch (err) {
    if (!err.shown) console.error(err);
    out = { error: err.shown ? err.message : 'Something went wrong. Please try again' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** Stops with a message the visitor may see. */
function fail(message) {
  throw Object.assign(new Error(message), { shown: true });
}

// ---------- Who is asking

/** One inbox, one signature: +tags are ignored, and so are dots in Gmail addresses, as Gmail does. */
function emailKey(email) {
  let [name, domain] = String(email).trim().toLowerCase().split('@');
  if (domain === 'googlemail.com') domain = 'gmail.com';
  name = name.split('+')[0];
  return (domain === 'gmail.com' ? name.replace(/\./g, '') : name) + '@' + domain;
}

function cleanEmail(value) {
  const email = String(value || '').trim();
  if (email.length > 254 || !/^[a-z0-9_][^\s@,;<>"']*@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) fail('Check your email address');
  return email;
}

/** Checks a "Sign in with Google" token the way Google asks servers to: signature, audience, issuer, expiry. */
function googleEmail(credential) {
  const clientId = setting('Google client ID');
  if (!clientId) fail('Google sign-in isn’t set up yet');
  const parts = String(credential || '').split('.');
  let head, claims;
  try { head = JSON.parse(decode(parts[0])); claims = JSON.parse(decode(parts[1])); } catch (err) { fail('Google sign-in failed. Please try again'); }
  const key = head.alg === 'RS256' && googleKeys().find(k => k.kid === head.kid);
  const good = key && validSignature(parts[0] + '.' + parts[1], parts[2], key)
    && claims.aud === clientId
    && ['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss)
    && claims.exp > Date.now() / 1000
    && claims.email_verified === true;
  if (!good) fail('Google sign-in failed. Please try again');
  return cleanEmail(claims.email);
}

function googleKeys() {
  const cache = CacheService.getScriptCache();
  let keys = cache.get('google-keys');
  if (!keys) {
    keys = UrlFetchApp.fetch('https://www.googleapis.com/oauth2/v3/certs').getContentText();
    cache.put('google-keys', keys, 3600);
  }
  return JSON.parse(keys).keys;
}

/** RSASSA-PKCS1-v1_5 with SHA-256. Apps Script can sign this way but has no function to check it. */
function validSignature(signed, signature, key) {
  const zero = BigInt(0), one = BigInt(1);
  const modulus = hex(bytes(key.n)), n = BigInt('0x' + modulus);
  let base = BigInt('0x' + (hex(bytes(signature)) || '0')), power = BigInt('0x' + hex(bytes(key.e))), result = one;
  if (base >= n) return false;
  for (; power > zero; power >>= one) {
    if (power & one) result = result * base % n;
    base = base * base % n;
  }
  const tail = '003031300d060960864801650304020105000420' + hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, signed, Utilities.Charset.UTF_8));
  return result.toString(16).padStart(modulus.length, '0') === '0001' + 'f'.repeat(modulus.length - 4 - tail.length) + tail;
}

// Apps Script gives bytes as -128 to 127.
const hex = list => list.map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
const bytes = part => {
  const plain = String(part || '').replace(/=+$/, '');
  return Utilities.base64DecodeWebSafe(plain + '='.repeat((4 - plain.length % 4) % 4));
};
const decode = part => Utilities.newBlob(bytes(part)).getDataAsString();

function sendCode(value) {
  if (setting('Email codes') !== true) fail('Email codes are turned off');
  const email = cleanEmail(value), key = emailKey(email), cache = CacheService.getScriptCache();
  const code = String(parseInt(hmac(Utilities.getUuid()).slice(0, 12), 16) % 1000000).padStart(6, '0');
  locked(() => {
    const sent = Number(cache.get('sent:' + key)) || 0;
    if (sent >= CODES_PER_EMAIL) fail('We’ve sent several codes to this address. Use the latest one, or try again in a few hours');
    if (MailApp.getRemainingDailyQuota() < 1) fail('Today’s email codes have run out. Please come back tomorrow');
    cache.put('sent:' + key, String(sent + 1), 21600);
    cache.put('code:' + key, JSON.stringify({ code, tries: 0 }), CODE_MINUTES * 60);
  });
  MailApp.sendEmail({
    to: email, name: 'Global Debt Reset', subject: `${code} is your Global Debt Reset code`,
    body: `Your code is ${code}. It works for ${CODE_MINUTES} minutes.\n\nEnter it on the petition page to confirm your signature. If you didn’t ask for this, ignore this email and nothing will be signed.`,
  });
  return null;
}

function checkCode(value, code) {
  const email = cleanEmail(value), key = 'code:' + emailKey(email), cache = CacheService.getScriptCache();
  locked(() => {
    const saved = JSON.parse(cache.get(key) || 'null');
    if (!saved || saved.tries >= 5) fail('That code has expired. Please ask for a new one');
    if (saved.code !== String(code || '').trim()) {
      cache.put(key, JSON.stringify({ code: saved.code, tries: saved.tries + 1 }), CODE_MINUTES * 60);
      fail('That code isn’t right');
    }
    cache.remove(key);
  });
  return email;
}

function secret() {
  const props = PropertiesService.getScriptProperties();
  return props.getProperty('SECRET') || locked(() => {
    if (!props.getProperty('SECRET')) props.setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid());
    return props.getProperty('SECRET');
  });
}

const hmac = value => hex(Utilities.computeHmacSha256Signature(value, secret(), Utilities.Charset.UTF_8));

/** A session is the account and an expiry date, signed so that nobody can write their own. */
function session(key) {
  const body = Utilities.base64EncodeWebSafe(JSON.stringify([key, Date.now() + SESSION_DAYS * 864e5]), Utilities.Charset.UTF_8);
  return body + '.' + hmac(body);
}

function account(token) {
  const [body, mark] = String(token || '').split('.');
  if (!mark || hmac(body) !== mark) fail('Please sign in again');
  const [key, expires] = JSON.parse(decode(body));
  if (expires < Date.now()) fail('Please sign in again');
  return key;
}

// ---------- Signing

/** Signs the petition if a form came with it. Someone who has already signed keeps their first signature. */
function signIn(email, form) {
  const key = emailKey(email);
  if (form) {
    const row = {
      'Signed at': new Date(), 'Full name': text(form.name, 3, 120, 'Enter your full name'), Email: email,
      Country: countryCode(form.country), 'Postal code': text(form.postal, 2, 80, 'Enter your postal code'),
      Choice: oneOf(form.stance, ['interested', 'approve']), Role: oneOf(form.role, ['citizen', ...OFFICES]),
      Office: form.role === 'citizen' ? '' : text(form.office, 2, 200, 'Enter the office you hold'),
      'Checked official': false, 'On leaderboard': form.show_name === true, 'Statement signed': STATEMENT, 'Signer ID': Utilities.getUuid(),
    };
    if (!/\S\s+\S/.test(row['Full name'])) fail('Enter your first and last name');
    if (form.affirmed !== true) fail('Tick the box to confirm your details are true');
    save(() => {
      if (find(key)) return;
      const by = Number(form.ref);
      if (by && rows('Signatures').some(r => r['Referral number'] === by)) row['Referred by'] = by;
      append('Signatures', row);
    });
  }
  return { token: session(key), me: progress(key) };
}

/** Text a visitor typed. A leading = + - @ could turn it into a formula, so those are dropped. */
function text(value, min, max, message) {
  const clean = String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/^[\s=+\-@']+/, '').trim();
  if (clean.length < min || clean.length > max) fail(message);
  return clean;
}
function oneOf(value, allowed) {
  if (!allowed.includes(value)) fail('Check the form and try again');
  return value;
}
function countryCode(value) {
  if (!/^[A-Z]{2}$/.test(value)) fail('Choose a country');
  return value;
}

function change(q, work) {
  const key = account(q.token);
  save(() => {
    const signer = find(key);
    if (!signer) fail('Sign the petition first');
    work(signer);
  });
  return progress(key);
}

// ---------- Scores and public numbers

const isOfficial = r => r['Checked official'] === true && r.Role !== 'citizen';

function scored(signatures, letters) {
  const sent = {}, referred = {};
  letters.forEach(l => { sent[l['Signer ID']] = (sent[l['Signer ID']] || 0) + 1; });
  signatures.forEach(r => { if (r['Referred by']) (referred[r['Referred by']] = referred[r['Referred by']] || []).push(r); });
  return signatures.map(r => {
    const people = (r['Referral number'] && referred[r['Referral number']]) || [];
    const points = (POINTS[r.Choice] || 0) + POINTS.letter * Math.min(sent[r['Signer ID']] || 0, POINTS.maxLetters)
      + people.reduce((sum, p) => sum + POINTS.referral + (isOfficial(p) ? POINTS[p.Role] || 0 : 0), 0);
    return { r, points, people };
  });
}

/** What a signer sees about themselves, or null if this account hasn't signed. */
function progress(key) {
  const letters = rows('Letters'), all = scored(rows('Signatures'), letters), mine = all.find(s => emailKey(s.r.Email) === key);
  if (!mine) return null;
  const { r, points, people } = mine;
  const activity = [{ kind: 'signed', at: r['Signed at'] },
    ...letters.filter(l => l['Signer ID'] === r['Signer ID']).map(l => ({ kind: 'letter', detail: l.Official, at: l['Sent at'] })),
    ...people.map(p => ({ kind: 'referral', detail: p.Country, at: p['Signed at'] }))];
  return {
    name: r['Full name'], country: r.Country, stance: r.Choice, role: r.Role, verified: r['Checked official'] === true,
    show_name: r['On leaderboard'] === true, referral_no: Number(r['Referral number']) || null, points,
    referrals: people.length, officials: people.filter(isOfficial).length, rank: all.filter(s => s.points > points).length + 1,
    activity: activity.sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 50),
  };
}

/** Counts, opted-in names shortened to "Ann L.", and officials you have checked. Nothing else leaves the Sheet. */
function publicData() {
  const cache = CacheService.getScriptCache(), saved = cache.get('public');
  if (saved) return JSON.parse(saved);
  const signatures = rows('Signatures'), all = scored(signatures, rows('Letters')), nations = {};
  signatures.forEach(r => {
    const n = nations[r.Country] = nations[r.Country] || { country: r.Country, signatures: 0, officials: 0, official_level: 0 };
    n.signatures++;
    if (!isOfficial(r)) return;
    n.officials++;
    // must match levelOf() in site/js/config.js
    n.official_level = Math.max(n.official_level, r.Role === 'head' && r.Choice === 'approve' ? 3 : ['head', 'minister'].includes(r.Role) ? 2 : 1);
  });
  const data = {
    petition_totals: { signatures: signatures.length, countries: Object.keys(nations).length, points: all.reduce((sum, s) => sum + s.points, 0) },
    nation_progress: Object.values(nations),
    supporters: signatures.filter(isOfficial).sort((a, b) => OFFICES.indexOf(a.Role) - OFFICES.indexOf(b.Role)).slice(0, 100)
      .map(r => ({ name: r['Full name'], office: r.Office, role: r.Role, country: r.Country, stance: r.Choice, signed_at: r['Signed at'] })),
    leaderboard: all.filter(s => s.r['On leaderboard'] === true).sort((a, b) => b.points - a.points).slice(0, 25)
      .map((s, i, list) => ({ rank: list.findIndex(o => o.points === s.points) + 1, name: shortName(s.r['Full name']), country: s.r.Country, points: s.points, referrals: s.people.length })),
    google_client_id: setting('Google client ID') || '', email_codes: setting('Email codes') === true,
  };
  cache.put('public', JSON.stringify(data), PUBLIC_SECONDS);
  return data;
}

function shortName(name) {
  const words = String(name).split(/\s+/);
  return words.length > 1 ? `${words[0]} ${words[words.length - 1][0]}.` : words[0];
}

// ---------- The Sheet. Columns are found by their heading, so they can be moved but not renamed.

function sheet(name) {
  const found = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!found) throw new Error(`The "${name}" tab is missing`);
  return found;
}

function headings(name) {
  const s = sheet(name);
  return s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0];
}

/** Rows that have something in the `filled` column. */
function rows(name, filled = 'Signer ID') {
  const [heads, ...body] = sheet(name).getDataRange().getValues();
  return body.map((cells, i) => {
    const row = { _row: i + 2 };
    heads.forEach((h, c) => { row[h] = cells[c]; });
    return row;
  }).filter(r => r[filled]);
}

const find = key => rows('Signatures').find(r => emailKey(r.Email) === key);

function append(name, row) {
  const s = sheet(name), heads = headings(name), missing = Object.keys(row).filter(k => !heads.includes(k));
  if (missing.length) throw new Error(`The "${name}" tab has no column called ${missing.join(', ')}`);
  const at = s.getLastRow() + 1;
  if (at > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 500);
  heads.forEach((h, c) => { if (typeof row[h] === 'boolean') s.getRange(at, c + 1).insertCheckboxes(); });
  s.getRange(at, 1, 1, heads.length)
    // Plain text keeps postal codes like 01234 as they were typed.
    .setNumberFormats([heads.map(h => typeof row[h] === 'string' ? '@' : row[h] instanceof Date ? 'yyyy-mm-dd hh:mm' : '0')])
    .setValues([heads.map(h => row[h] === undefined ? '' : row[h])]);
}

function set(row, heading, value) {
  const c = headings('Signatures').indexOf(heading);
  if (c < 0) throw new Error(`The "Signatures" tab has no column called ${heading}`);
  sheet('Signatures').getRange(row._row, c + 1).setValue(value);
}

function setting(name) {
  const row = sheet('Settings').getDataRange().getValues().find(r => r[0] === name);
  return row && typeof row[1] === 'string' ? row[1].trim() : row && row[1];
}

/** One change at a time, so two people can't take the same number or row. */
function locked(work) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) fail('A lot of people are signing right now. Please try again in a minute');
  try { return work(); } finally { lock.releaseLock(); }
}

/** A change to the Sheet, after which the public numbers are counted again. */
function save(work) {
  locked(() => {
    work();
    SpreadsheetApp.flush();
    CacheService.getScriptCache().remove('public');
  });
}
