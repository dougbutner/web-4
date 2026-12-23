export const full = n => '$' + Math.round(n).toLocaleString('en-US');
export function short(n, digits = 1) {
  for (const [size, unit] of [[1e15, ' quadrillion'], [1e12, ' trillion'], [1e9, ' billion'], [1e6, ' million']])
    if (n >= size * 0.9995) return '$' + (n / size).toFixed(digits) + unit;
  return full(n);
}
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// Sets the largest font size at which el's text fits its parent's width.
export function fit(el, { max = 400, sample } = {}) {
  const live = el.textContent;
  if (sample) el.textContent = sample;
  el.style.fontSize = '100px';
  const size = Math.min(max, 100 * el.parentElement.clientWidth / el.getBoundingClientRect().width * 0.985);
  el.style.fontSize = size + 'px';
  if (sample) el.textContent = live;
}
