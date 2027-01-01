import { $, short } from './format.js';
const PEOPLE = 8.3e9; // world population, 2026

export function calculator(first) {
  let c = first;
  const mix = [0, 1, 2].map(i => $('#m' + i)), hour = $('#hour');
  const time = h => h >= 1.5 ? `${h.toFixed(h < 10 ? 1 : 0)} hours` : `${Math.max(1, Math.round(h * 60))} minutes`;
  // Each slider's label and value start as a hairline and get bolder as it moves up
  const weigh = input => { input.parentElement.style.setProperty('--w', Math.round(150 + 750 * (input.value - input.min) / (input.max - input.min))); };
  function render() {
    [...mix, hour].forEach(weigh);
    const interest = c.debt * c.rate / 100;
    const raw = mix.map(m => +m.value), sum = raw.reduce((a, b) => a + b) || 1;
    const share = raw.map(v => v / sum), pct = share.map(s => Math.round(s * 100));
    pct[2] = raw.some(Boolean) ? 100 - pct[0] - pct[1] : 0;
    pct.forEach((p, i) => { $('#o' + i).textContent = p + '%'; mix[i].setAttribute('aria-valuetext', p + '% of the mix'); });
    document.querySelectorAll('.mix i').forEach((el, i) => { el.style.flexGrow = share[i]; });
    $('#o3').textContent = '$' + (+hour.value).toFixed(2);
    $('#c-name').textContent = c.full;
    $('#c-total').textContent = short(interest, interest >= 1e12 ? 2 : 1);
    $('#c-rate').textContent = `${c.rate}%${c.ownRate ? '' : ', a world average'}`;
    const perPerson = interest * share[0] / hour.value / PEOPLE;
    $('#c-list').innerHTML = [
      ['k1', short(interest * share[0]), `in attention, or ${time(perPerson)} a year from every person on Earth`],
      ['k2', short(interest * share[1]), `in tariffs waived, the same as dropping a 10% tariff on ${short(interest * share[1] * 10)} of goods`],
      ['k3', short(interest * share[2]), 'in measured business boosts on the shared platform'],
    ].map(([k, amount, text]) => `<li><i class="${k}"></i><b>${amount}</b> ${text}</li>`).join('');
  }
  [...mix, hour].forEach(i => i.addEventListener('input', render));
  $('#calc').addEventListener('submit', e => e.preventDefault());
  render();
  return next => { c = next; render(); };
}
