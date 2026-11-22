// Task 17: sine window, 3x3 mean, gamma matched to the original mean brightness.
import { $, $$, input, canvas, fmt, token, segmented, selectSegment, clickedData } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { loadImage, putGray, mean, round, clamp, type Pixels } from '../core/image.js';
import { plot, frame, drawLine } from '../core/plot.js';

type Left = 'w' | 'a' | 'b' | 'c';

/** Bisection: the mean of 255 * (v / 255)^gamma decreases as gamma grows. */
function fitGamma(values: Pixels, target: number, lo: number, hi: number, iterations: number): number {
  const arr = Array.from(values);
  for (let k = 0; k < iterations; k++) {
    const mid = (lo + hi) / 2;
    if (mean(arr.map(v => 255 * Math.pow(v / 255, mid))) > target) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// Step-by-step example: one image row of 11 pixels shown as bars.
function initExample(): void {
  const P = [120, 104, 131, 98, 35, 30, 40, 101, 128, 97, 115], M = P.length, BAR_H = 200;
  const W = P.map((_, m) => Math.sin(Math.PI * m / M));
  const avg3 = (A: number[]) => A.map((_, i) => (A[Math.max(0, i - 1)] + A[i] + A[Math.min(M - 1, i + 1)]) / 3);
  const a = P.map((v, i) => v * W[i]), b = avg3(a);
  const gamma = fitGamma(b, mean(P), 0.05, 1, 60);
  const c = b.map(v => 255 * Math.pow(v / 255, gamma)), d = avg3(P);
  const stages = [P, a, b, c, d];

  const box = $('#ex17-bars');
  box.innerHTML = P.map((_, i) =>
    `<span class="bar" data-i="${i}" style="left:calc(${i} * 100% / 11 + 4px)"></span>` +
    `<span class="v" style="left:calc(${i} * 100% / 11)"></span>` +
    `<span class="w" style="left:calc(${i} * 100% / 11)">${fmt(W[i], 2)}</span>`).join('') + '<span class="m"><span></span></span>';
  const bars = $$('.bar', box), values = $$('.v', box), weights = $$('.w', box);
  const meanLine = $('.m', box), meanLabel = $('.m span', box);
  let k = 0, sel = 5;

  const draw = () => {
    const V = stages[k], mu = mean(V);
    bars.forEach((el, i) => {
      const v = Math.round(V[i]);
      el.style.height = `${V[i] / 255 * BAR_H}px`;
      el.style.backgroundColor = `rgb(${v},${v},${v})`;
      el.classList.toggle('sel', i === sel);
    });
    values.forEach((el, i) => { el.style.bottom = `${V[i] / 255 * BAR_H + 4}px`; el.textContent = String(Math.round(V[i])); });
    weights.forEach(el => { el.style.opacity = k === 1 ? '1' : '0'; });
    meanLine.style.bottom = `${mu / 255 * BAR_H}px`;
    meanLabel.textContent = t('t17.ex.mean', { v: fmt(mu, 1) });
    $('#ex17-cap').textContent = t(`t17.ex.cap${k}`, { gamma: fmt(gamma, 2) });

    const i = sel, L = Math.max(0, i - 1), R = Math.min(M - 1, i + 1), f1 = (v: number) => fmt(v, 1);
    const hl = (s: number) => (k === s ? ' class="r"' : '');
    $('#ex17-head').textContent = t('t17.ex.pixel', { m: i });
    $('#ex17-calc').innerHTML =
      `<div>${t('t17.ex.input')}: ${P[i]}</div>` +
      `<div${hl(1)}>(a) w = sin(π·${i}/${M}) = ${fmt(W[i], 3)} → ${P[i]} · ${fmt(W[i], 3)} = ${f1(a[i])}</div>` +
      `<div${hl(2)}>(b) (${f1(a[L])} + ${f1(a[i])} + ${f1(a[R])}) / 3 = ${f1(b[i])}</div>` +
      `<div${hl(3)}>(c) 255 · (${f1(b[i])}/255)<sup>${fmt(gamma, 2)}</sup> = ${f1(c[i])}</div>` +
      `<div${hl(4)}>(d) (${P[L]} + ${P[i]} + ${P[R]}) / 3 = ${f1(d[i])}</div>`;
  };
  segmented($('#ex17-mode'), v => { k = +v; draw(); });
  box.addEventListener('click', e => {
    const v = clickedData(e, 'i');
    if (v !== null) { sel = +v; draw(); }
  });
  draw();
}

export async function init(): Promise<void> {
  initExample();
  const im = await loadImage('birds');
  const g = im.r, { w, h } = im, n = w * h;
  const W = new Float64Array(n), A = new Float64Array(n);
  for (let m = 0; m < h; m++) {
    for (let k = 0; k < w; k++) {
      const v = Math.sin(Math.PI * m / h) * Math.sin(Math.PI * k / w);
      W[m * w + k] = v;
      A[m * w + k] = g[m * w + k] * v;
    }
  }
  // 3x3 mean with edge replication (ImageJ Process > Smooth), kept in floating point.
  const mean3 = (src: Pixels): Float64Array => {
    const out = new Float64Array(n);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = Math.min(h - 1, Math.max(0, y + dy));
          for (let dx = -1; dx <= 1; dx++) s += src[yy * w + Math.min(w - 1, Math.max(0, x + dx))];
        }
        out[y * w + x] = s / 9;
      }
    }
    return out;
  };
  const B = mean3(A), D = Uint8Array.from(mean3(g), round), target = mean(g);
  const applyGamma = (gm: number) => B.map(v => 255 * Math.pow(v / 255, gm));
  const toU8 = (a: Pixels) => Uint8Array.from(a, v => clamp(round(v)));
  const leftBar = $('#lab17-left'), gammaSlider = input('#lab17-g');
  let left: Left = 'c';

  const update = () => {
    const gm = +gammaSlider.value / 1000;
    $('#lab17-gv').textContent = fmt(gm, 3);
    const Cf = applyGamma(gm), cMean = mean(Cf);
    const images: Record<Left, () => Uint8Array> = { w: () => toU8(W.map(v => v * 255)), a: () => toU8(A), b: () => toU8(B), c: () => toU8(Cf) };
    const L = images[left]();
    putGray(canvas('#lab17-l'), L, w, h);
    putGray(canvas('#lab17-r'), D, w, h);
    $('#lab17-lcap').innerHTML = t(`t17.lab.left.${left}`, {
      a: fmt(mean(A), 2), b: fmt(mean(B), 2), gamma: fmt(gm, 3), c: fmt(cMean, 2),
    });
    const diff = cMean - target, close = Math.abs(diff) < 0.5;
    const verdict = close ? 't17.lab.ok' : diff < 0 ? 't17.lab.tooDark' : 't17.lab.tooBright';
    $('#lab17-read').innerHTML = t('t17.lab.read', { target: fmt(target, 2), gamma: fmt(gm, 3), c: fmt(cMean, 2), d: fmt(mean(D), 2) }) +
      `<span style="color:${close ? 'var(--t2)' : 'var(--t3)'}">${t(verdict)}</span>`;

    const rowIdx = 256, row = (a: Pixels) => Array.from({ length: w }, (_, x) => a[rowIdx * w + x]);
    const Lrow = row(L), Grow = row(g), Drow = row(D);
    plot(canvas('#lab17-prof'), (ctx, Wd, Hh) => {
      const f = frame(ctx, Wd, Hh, { xmax: w - 1, ymax: 255, xticks: [0, 128, 256, 384, 511], yticks: [128] });
      drawLine(ctx, f, Grow, token('--plot-bar'), 1, w);
      drawLine(ctx, f, Lrow, token('--t1'), 1.6, w);
      drawLine(ctx, f, Drow, token('--t4'), 1.6, w);
    });
  };

  // Gamma only affects (c), so touching it switches the left image there.
  const showC = () => { if (left !== 'c') { left = 'c'; selectSegment(leftBar, 'c'); } };
  gammaSlider.addEventListener('input', () => { showC(); update(); });
  $('#lab17-fit').addEventListener('click', () => {
    gammaSlider.value = String(Math.round(fitGamma(B, target, 0.05, 1.5, 40) * 1000));
    showC();
    update();
  });
  segmented(leftBar, v => { left = v as Left; update(); });
  update();
}
