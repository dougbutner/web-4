// A ring of nations joined by threads. The hero draws them as debts, the closing section as exchanges.
import { COUNTRIES } from './countries.js';
import { calm } from './format.js';

export function ring(canvas, { colours, text, width = 1.5, bow = 0.25 }) {
  const ctx = canvas.getContext('2d');
  const n = COUNTRIES.length;
  const threads = [];
  for (let i = 0; i < n; i++) for (const step of [7, 16, 23]) if ((i * step) % 3 !== 1) threads.push([i, (i + step) % n]);
  let W, H, visible = false, frame = 0, began = 0;

  function size() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * d; canvas.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    draw(performance.now());
  }
  function draw(now) {
    const t = calm ? 0 : now / 1000, R = W * 0.455, cx = W / 2, cy = W / 2, turn = t * 0.018;
    const at = (i, r) => { const a = i / n * Math.PI * 2 + turn; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, a]; };
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = width;
    // The first time it's seen, every thread draws itself from one nation to the other
    const drawn = calm ? 1 : began ? Math.min(1, (now - began) / 2600) : 0, reach = W * 1.1;
    ctx.setLineDash(drawn < 1 ? [reach * (1 - (1 - drawn) ** 3), reach] : []);
    threads.forEach(([a, b], k) => {
      const [x1, y1] = at(a, R * 0.95), [x2, y2] = at(b, R * 0.95);
      const mx = cx + ((x1 + x2) / 2 - cx) * bow, my = cy + ((y1 + y2) / 2 - cy) * bow;
      ctx.strokeStyle = colours[k % colours.length];
      ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
      if (drawn < 1) return;
      const p = (t * 0.12 + k * 0.618) % 1, q = 1 - p;
      ctx.globalAlpha = 1; ctx.fillStyle = colours[k % colours.length];
      ctx.beginPath();
      ctx.arc(q * q * x1 + 2 * q * p * mx + p * p * x2, q * q * y1 + 2 * q * p * my + p * p * y2, width * 1.9, 0, 7);
      ctx.fill();
    });
    ctx.globalAlpha = 1; ctx.fillStyle = text;
    ctx.font = `700 ${Math.max(9, W * 0.0155)}px Anybody, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    COUNTRIES.forEach((c, i) => {
      const [x, y, a] = at(i, R * 1.02);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2); ctx.fillText(c.code, 0, 0); ctx.restore();
    });
  }
  const loop = now => { draw(now); frame = visible && !calm ? requestAnimationFrame(loop) : 0; };
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) began ||= performance.now(); if (visible && !frame) loop(performance.now()); }).observe(canvas);
}
