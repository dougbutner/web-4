import { CONFIG } from './config.js';
import { COUNTRIES, byCode, guessFromClock, guessFromIp } from './countries.js';
import { $, $$, calm, fit, full } from './format.js';
import { ring } from './ring.js';
import { growth } from './growth.js';
import { calculator } from './calculator.js';
import { petition } from './petition.js';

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
let slides = [];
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
    if (on) { choose(byCode(e.target.dataset.code)); countUp(e.target); }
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
function go(i) {
  touched = true;
  const s = slides[(i + slides.length) % slides.length];
  track.scrollTo({ left: s.offsetLeft - track.offsetLeft - (track.clientWidth - s.offsetWidth) / 2, behavior: calm || Math.abs(i - at()) > 3 ? 'instant' : 'smooth' });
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
build();
listeners.push(growth(current), calculator(current));
showReset(current);
const setPetitionCountry = petition(home);
tick();
setInterval(tick, calm ? 1000 : 60);

let width = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === width) return; // phone toolbars change the height only
  width = innerWidth;
  fit(world, { max: 330 }); slides.forEach(s => fit($('.num', s), { max: 260 })); showReset(current); go(at());
});

// ---- The IP address wins over the clock, unless the visitor has already started swiping
guessFromIp(CONFIG.ipLookup).then(code => {
  const c = byCode(code);
  if (!code || byCode(asked)) return;
  setPetitionCountry(code);
  if (!c || c === home || touched) return;
  home = c; build(); choose(c);
});
