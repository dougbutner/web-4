import { CONFIG } from './config.js';
import { COUNTRIES, byCode, guessFromClock, guessFromIp } from './countries.js';
import { $, $$, calm, fit, full } from './format.js';
import { ring } from './ring.js';
import { growth } from './growth.js';
import { calculator } from './calculator.js';
import { war } from './war.js';
import { fun } from './fun.js';
import { petition } from './petition.js';
import { letter } from './letter.js';
import { progress } from './progress.js';
import { score } from './score.js';
import { trade } from './trade.js';
import { plan } from './plan.js';
import { support, sources } from './support.js';
import * as api from './api.js';

const capital = s => s[0].toUpperCase() + s.slice(1);
const opened = Date.now();
const since = () => (Date.now() - opened) / 1000;
const YEAR = 365.25 * 86400;
const WORLD = 372e12, WORLD_PER_SECOND = 16e12 / (273 * 86400); // $16tn in Jan-Sep 2026

// ---- US figure from the Treasury, refreshed on every deploy
const us = byCode('US');
let usLive = null;
try {
  const d = await (await fetch('data/us-debt.json')).json();
  usLive = { ...d, at: Date.parse(d.date + 'T21:00:00Z') };
  us.debt = d.total;
  $('#us-date').textContent = new Date(d.date + 'T12:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
} catch { $('#us-date').textContent = 'December 2026'; }
const owed = c => c === us && usLive ? usLive.total + Math.max(0, (Date.now() - usLive.at) / 1000) * usLive.perSecond : c.debt;

// ---- Shared country
const asked = new URLSearchParams(location.search).get('country')?.toUpperCase();
let current = byCode(asked) || byCode(guessFromClock()) || us;
let home = current, touched = Boolean(byCode(asked));
const listeners = [];
function choose(c) { if (c === current) return; current = c; $('#country').value = c.code; listeners.forEach(f => f(c)); }

// ---- Swipeable nations
const track = $('#track'), select = $('#country');
let slides = [], trackWidth = track.clientWidth;
function build() {
  const order = [home, ...COUNTRIES.filter(c => c !== home)];
  select.replaceChildren(...[...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name)).map(c => new Option(c.name, c.code)));
  select.value = home.code;
  track.replaceChildren(...order.map(c => {
    const el = document.createElement('article');
    el.className = 'nation'; el.dataset.code = c.code;
    el.innerHTML = `<h3>${capital(c.full)} owes</h3><div class="fitbox"><span class="num">${full(owed(c))}</span></div>
      <div class="facts"><div><b>${full(c.debt / c.pop)}</b><span>for every person</span></div>
      <div><b>${full(c.debt * c.rate / 100 / YEAR)}</b><span>in interest every second${c.ownRate ? '' : ', roughly'}</span></div>
      <div><b class="tick">$0</b><span>in interest since you arrived</span></div></div>
      <div class="scale" style="--w:${Math.min(100, c.gdp / 2)}%"><i></i><b></b></div>
      <p class="scale-l">${c.gdp}% of a year’s economic output. The line marks 100%.</p>`;
    return el;
  }));
  slides = $$('.nation', track);
  slides.forEach(s => fit($('.num', s), { max: 260 }));
  track.scrollLeft = 0;
  watch.disconnect(); slides.forEach(s => watch.observe(s));
}
const watch = new IntersectionObserver(entries => {
  for (const e of entries) {
    const on = e.intersectionRatio > 0.6;
    if (on === e.target.classList.contains('on')) continue;
    e.target.classList.toggle('on', on);
    if (on && track.clientWidth === trackWidth) { choose(byCode(e.target.dataset.code)); countUp(e.target); }
  }
}, { root: track, threshold: [0, 0.6, 0.9] });

function countUp(slide) {
  const c = byCode(slide.dataset.code), num = $('.num', slide), start = performance.now();
  if (calm) return;
  slide.counting = true;
  (function step(now) {
    const p = Math.min(1, Math.max(0, now - start) / 900);
    num.textContent = full(owed(c) * (1 - (1 - p) ** 4));
    if (p < 1) requestAnimationFrame(step); else slide.counting = false;
  })(start);
}
function go(i, instant = calm) {
  touched = true;
  const s = slides[(i + slides.length) % slides.length];
  track.scrollTo({ left: s.offsetLeft - track.offsetLeft - (track.clientWidth - s.offsetWidth) / 2, behavior: instant || Math.abs(i - at()) > 3 ? 'instant' : 'smooth' });
}
const at = () => slides.findIndex(s => s.dataset.code === current.code);
$('#next').onclick = () => go(at() + 1);
$('#prev').onclick = () => go(at() - 1);
select.onchange = () => go(slides.findIndex(s => s.dataset.code === select.value));
track.onkeydown = e => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(at() + (e.key === 'ArrowRight' ? 1 : -1)); }
};
for (const type of ['pointerdown', 'wheel', 'touchstart']) track.addEventListener(type, () => { touched = true; }, { passive: true });

// ---- Everything that counts while the page is open
const world = $('#world'), resetNum = $('#r-num');
function tick() {
  world.textContent = full(WORLD + since() * WORLD_PER_SECOND);
  const s = slides[at()], c = current;
  if (s) {
    $('.tick', s).textContent = full(since() * c.debt * c.rate / 100 / YEAR);
    if (c === us && !s.counting) $('.num', s).textContent = full(owed(us));
  }
}
function showReset(c) {
  $('#r-name').textContent = capital(c.full);
  resetNum.textContent = full(owed(c));
  fit(resetNum, { max: 230 });
}
listeners.push(showReset);

// ---- Scenario figures count up once when they come into view
const once = new IntersectionObserver(entries => entries.forEach(e => {
  if (!e.isIntersecting) return;
  once.unobserve(e.target);
  const { count, prefix = '', suffix = '', digits = 0 } = e.target.dataset, start = performance.now();
  (function step(now) {
    const p = Math.min(1, Math.max(0, now - start) / 1200);
    e.target.textContent = prefix + (count * (1 - (1 - p) ** 3)).toFixed(digits) + suffix;
    if (p < 1) requestAnimationFrame(step);
  })(start);
}), { threshold: 0.6 });
if (!calm) $$('[data-count]').forEach(el => once.observe(el));

await document.fonts.ready.catch(() => {});
await Promise.all([document.fonts.load('900 40px Anybody'), document.fonts.load('400 18px Hanken')]).catch(() => {});
ring($('#ring-debt'), { colours: ['#170b14', '#a31d00', '#ffd9cc'], text: '#170b14' });
ring($('#ring-ties'), { colours: ['#1f3bff', '#ff5fb4', '#f0a800', '#ff4b1f', '#170b14'], text: '#170b14', bow: 0.05, width: 2 });
fit(world, { max: 330 });
$('.hero').classList.add('go'); // measured at full weight first, then it thickens from a hairline
build();
listeners.push(growth(current), calculator(current));
showReset(current);
const load = (file, empty) => fetch('data/' + file).then(r => r.ok ? r.json() : empty).catch(() => empty);
const [officials, population, barriers] = await Promise.all([load('officials.json', { updated: '', source: '', nations: {} }), load('population.json', {}), load('trade.json', { measures: [] })]);
trade(barriers);
// Leave out anyone whose fixed term has ended, until the file is updated
for (const code in officials.nations) officials.nations[code] = officials.nations[code].filter(o => !o.until || o.until >= new Date().toISOString().slice(0, 10));
$('#officials-source').textContent = officials.source;
const signing = petition(home.code);
const writeTo = letter(officials);
listeners.push(progress(current.code, officials, population, writeTo));
score(signing.needSignature);
plan();
support();
sources();
const sample = $('#sample');
sample.hidden = api.live;
sample.onclick = () => { api.showSample(!api.isSample()); sample.textContent = api.isSample() ? 'Hide sample data' : 'Show sample data'; };
api.start().catch(err => { $('#form-msg').textContent = `Sign-in isn’t working right now: ${err.message}.`; });
api.refresh().catch(() => {});

// A name inside a closed question only starts fading once it's opened, so put every one on the same clock
function inStep() { for (const a of document.getAnimations()) if (a.animationName === 'swap') a.startTime = 0; }
inStep();
document.addEventListener('animationstart', e => { if (e.animationName === 'swap') inStep(); });

war();
fun();

// Feathers fan out from the centre, long to short
$('#wings').innerHTML = [1, -1].map(side => `<g transform="scale(${side} 1)">` + Array.from({ length: 13 }, (_, i) =>
  `<rect x="26" y="-15" width="${560 - i * 31}" height="30" rx="15" fill="${['#1f3bff', '#ff9ed2', '#ffc83d'][i % 3]}" style="--a:${-34 + i * 5.2}deg;--i:${i}"/>`).reverse().join('') + '</g>').join('');
tick();
setInterval(tick, calm ? 1000 : 60);

// Resizing or turning a phone must not change which nation is showing
function hold() { const was = touched; go(at(), true); touched = was; }
addEventListener('resize', hold);
new ResizeObserver(() => {
  if (track.clientWidth === trackWidth) return;
  trackWidth = track.clientWidth;
  fit(world, { max: 330 }); slides.forEach(s => fit($('.num', s), { max: 260 })); showReset(current);
  hold();
}).observe(track);

// ---- The IP address wins over the clock, unless the visitor has already started swiping
guessFromIp(CONFIG.ipLookup).then(code => {
  const c = byCode(code);
  if (!code || byCode(asked)) return;
  signing.setCountry(code);
  if (!c || c === home || touched) return;
  home = c; build(); choose(c);
});
