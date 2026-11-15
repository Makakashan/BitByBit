// Task 4: Otsu thresholding of roses.png - global, iterative tri-class, local 11x11.
import { $, input, canvas, fmt, fmtInt, token, segmented } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { loadImage, putGray, histogram, hexToRgb, type Pixels } from '../core/image.js';
import { plot, frame, capMax, drawHist, drawLine, vline, redrawPlots } from '../core/plot.js';

interface OtsuResult { T: number; sw: Float64Array }
interface ClassStats { w0: number; w1: number; m0: number; m1: number; v0: number; v1: number }
interface TriStep { T: number; m0: number; m1: number; count: number; h: Float64Array }
interface Snapshot { fixed: Uint8Array; tbd: Uint8Array }

/** Otsu threshold (class 0: g <= T) and the within-class variance for every l. */
export function otsu(h: Pixels): OtsuResult {
  let N = 0, S = 0;
  for (let l = 0; l < 256; l++) { N += h[l]; S += l * h[l]; }
  const mu = S / N;
  let total = 0;
  for (let l = 0; l < 256; l++) total += h[l] * (l - mu) ** 2;
  total /= N;
  // Minimising sigma_w^2 is the same as maximising sigma_b^2: their sum is constant.
  const sw = new Float64Array(256).fill(NaN);
  let w0 = 0, s0 = 0, best = -1, T = 0;
  for (let l = 0; l < 256; l++) {
    w0 += h[l]; s0 += l * h[l];
    const w1 = N - w0;
    if (w0 > 0 && w1 > 0) {
      const sb = w0 * w1 * (s0 / w0 - (S - s0) / w1) ** 2 / (N * N);
      sw[l] = total - sb;
      if (sb > best) { best = sb; T = l; }
    }
  }
  return { T, sw };
}

function classStats(h: Pixels, l: number): ClassStats {
  let w0 = 0, s0 = 0, w1 = 0, s1 = 0;
  for (let i = 0; i < 256; i++) {
    if (i <= l) { w0 += h[i]; s0 += i * h[i]; } else { w1 += h[i]; s1 += i * h[i]; }
  }
  const m0 = s0 / w0, m1 = s1 / w1;
  let v0 = 0, v1 = 0;
  for (let i = 0; i < 256; i++) { if (i <= l) v0 += h[i] * (i - m0) ** 2; else v1 += h[i] * (i - m1) ** 2; }
  const N = w0 + w1;
  return { w0: w0 / N, w1: w1 / N, m0, m1, v0: v0 / w0, v1: v1 / w1 };
}

/** Iterative tri-class Otsu: fix pixels outside [mu0, mu1], repeat on the rest until |dT| < eps. */
function triclass(g: Uint8Array, eps = 2): { steps: TriStep[]; snapshots: Snapshot[]; result: Uint8Array } {
  const n = g.length, fixed = new Uint8Array(n), tbd = new Uint8Array(n).fill(1);
  const steps: TriStep[] = [], snapshots: Snapshot[] = [];
  let prev: number | null = null;
  for (let k = 0; k < 20; k++) {
    const h = new Float64Array(256);
    for (let i = 0; i < n; i++) if (tbd[i]) h[g[i]]++;
    const T = otsu(h).T, s = classStats(h, T);
    steps.push({ T, m0: s.m0, m1: s.m1, count: h.reduce((a, b) => a + b, 0), h });
    snapshots.push({ fixed: fixed.slice(), tbd: tbd.slice() });
    if (prev !== null && Math.abs(T - prev) < eps) break;
    for (let i = 0; i < n; i++) {
      if (!tbd[i]) continue;
      if (g[i] > s.m1) { fixed[i] = 255; tbd[i] = 0; } else if (g[i] < s.m0) { fixed[i] = 0; tbd[i] = 0; }
    }
    prev = T;
  }
  const last = steps[steps.length - 1], snap = snapshots[snapshots.length - 1], result = snap.fixed.slice();
  for (let i = 0; i < n; i++) if (snap.tbd[i]) result[i] = g[i] > last.T ? 255 : 0;
  return { steps, snapshots, result };
}

/**
 * Local Otsu in a (2r+1)^2 window with symmetric border reflection.
 * Uses a sliding histogram per row. Windows without contrast get the global threshold.
 */
function localOtsu(g: Uint8Array, w: number, h: number, r: number, globalT: number, uniformToGlobal: boolean, minContrast: number) {
  const size = 2 * r + 1, pw = w + 2 * r, n = size * size;
  const reflect = (i: number, N: number): number => {
    while (i < 0 || i >= N) { if (i < 0) i = -i - 1; if (i >= N) i = 2 * N - i - 1; }
    return i;
  };
  const P = new Uint8Array(pw * (h + 2 * r));
  for (let y = 0; y < h + 2 * r; y++) {
    const sy = reflect(y - r, h);
    for (let x = 0; x < pw; x++) P[y * pw + x] = g[sy * w + reflect(x - r, w)];
  }
  const out = new Uint8Array(w * h), T = new Uint8Array(w * h), flat = new Uint8Array(w * h);
  const hist = new Int32Array(256);
  for (let y = 0; y < h; y++) {
    hist.fill(0);
    for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) hist[P[(y + dy) * pw + dx]]++;
    for (let x = 0; x < w; x++) {
      if (x > 0) {
        for (let dy = 0; dy < size; dy++) {
          const row = (y + dy) * pw;
          hist[P[row + x - 1]]--;
          hist[P[row + x + size - 1]]++;
        }
      }
      let lo = 0, hi = 255;
      while (!hist[lo]) lo++;
      while (!hist[hi]) hi--;
      const i = y * w + x;
      let thr: number;
      if (lo === hi) {
        if (uniformToGlobal) { thr = globalT; flat[i] = 1; } else thr = lo;
      } else if (hi - lo < minContrast) {
        thr = globalT; flat[i] = 1;
      } else {
        let S = 0;
        for (let l = lo; l <= hi; l++) S += l * hist[l];
        let w0 = 0, s0 = 0, best = -1;
        thr = lo;
        for (let l = lo; l < hi; l++) {
          const c = hist[l];
          if (!c) continue;
          w0 += c; s0 += l * c;
          const w1 = n - w0, d = s0 / w0 - (S - s0) / w1, sb = w0 * w1 * d * d;
          if (sb > best) { best = sb; thr = l; }
        }
      }
      T[i] = thr;
      out[i] = g[i] > thr ? 255 : 0;
    }
  }
  return { out, T, flat };
}

// Step-by-step example on 9 pixels.
function initExample(): void {
  const P = [2, 2, 3, 3, 3, 7, 8, 8, 9], N = P.length, slider = input('#ex4-l');
  const group = (X: number[]) => {
    const m = X.reduce((a, b) => a + b, 0) / X.length;
    const ss = X.reduce((a, v) => a + (v - m) ** 2, 0);
    return { X, m, ss, v: ss / X.length };
  };
  type Group = ReturnType<typeof group>;
  const stats = (l: number) => {
    const a = group(P.filter(v => v <= l)), b = group(P.filter(v => v > l));
    return { a, b, sw: a.X.length / N * a.v + b.X.length / N * b.v };
  };
  const all: [number, ReturnType<typeof stats>][] = [];
  for (let l = 2; l <= 8; l++) all.push([l, stats(l)]);
  const minSw = Math.min(...all.map(([, s]) => s.sw));
  const isMin = (s: { sw: number }) => Math.abs(s.sw - minSw) < 1e-9;
  const best = all.find(([, s]) => isMin(s))![0];

  $('#ex4-src').innerHTML = P.map(v =>
    `<span style="background:rgb(${v * 28},${v * 28},${v * 28});color:${v > 4 ? '#171717' : '#fafafa'}">${v}</span>`).join('');
  const squares = (X: number[], m: number) => X.map(v => `(${v}−${fmt(m, 1)})²`).join('+');
  const groupRows = (name: string, k: number, o: Group) => `
    <div><b>${name}:</b> ${o.X.join(', ')} → w<sub>${k}</sub> = ${o.X.length}/9</div>
    <div>μ<sub>${k}</sub> = (${o.X.join('+')}) / ${o.X.length} = ${fmt(o.m, 2)}</div>
    <div>σ<sub>${k}</sub>² = [${squares(o.X, o.m)}] / ${o.X.length} = ${fmt(o.ss, 2)} / ${o.X.length} = ${fmt(o.v, 3)}</div>`;

  const draw = () => {
    const l = +slider.value, s = stats(l);
    $('#ex4-lv').textContent = String(l);
    $('#ex4-lv2').textContent = String(l);
    $('#ex4-out').innerHTML = P.map(v => `<span class="${v <= l ? 'd' : 'b'}">${v}</span>`).join('');
    $('#ex4-calc').innerHTML = groupRows(t('t4.ex.dark'), 0, s.a) + '<div>&nbsp;</div>' +
      groupRows(t('t4.ex.light'), 1, s.b) + '<div>&nbsp;</div>' +
      `<div class="${isMin(s) ? 'r' : ''}">σ<sub>w</sub>² = ${s.a.X.length}/9·${fmt(s.a.v, 3)} + ${s.b.X.length}/9·${fmt(s.b.v, 3)} = <b>${fmt(s.sw, 3)}</b></div>`;
    $('#ex4-table').innerHTML =
      `<thead><tr><th>l</th><th>${t('t4.ex.dark')}</th><th>${t('t4.ex.light')}</th><th>σ<sub>w</sub>²</th><th></th></tr></thead><tbody>` +
      all.map(([k, st]) => `<tr class="${k === l ? 'hl' : ''}"><td>${k}</td><td>${st.a.X.join(' ')}</td><td>${st.b.X.join(' ')}</td><td>${fmt(st.sw, 3)}</td><td>${isMin(st) ? t('t4.ex.minimum') : ''}</td></tr>`).join('') +
      '</tbody>';
  };
  slider.addEventListener('input', draw);
  $('#ex4-best').addEventListener('click', () => { slider.value = String(best); draw(); });
  draw();
}

export async function init(): Promise<void> {
  initExample();
  const im = await loadImage('roses');
  const g = im.r, { w, h } = im, n = w * h;
  const H = histogram(g), O = otsu(H);
  putGray(canvas('#lab4-src'), g, w, h);

  // (a) global threshold
  const binary = new Uint8Array(n), slider = input('#lab4-l');
  const drawGlobal = () => {
    const l = +slider.value;
    $('#lab4-lv').textContent = String(l);
    for (let i = 0; i < n; i++) binary[i] = g[i] > l ? 255 : 0;
    putGray(canvas('#lab4-out'), binary, w, h);
    const s = classStats(H, l), sw = s.w0 * s.v0 + s.w1 * s.v1;
    $('#lab4-read').innerHTML =
      `<span>w<sub>0</sub> <b>${fmt(s.w0, 3)}</b></span><span>μ<sub>0</sub> <b>${fmt(s.m0, 1)}</b></span><span>σ<sub>0</sub>² <b>${fmt(s.v0, 0)}</b></span>` +
      `<span>w<sub>1</sub> <b>${fmt(s.w1, 3)}</b></span><span>μ<sub>1</sub> <b>${fmt(s.m1, 1)}</b></span><span>σ<sub>1</sub>² <b>${fmt(s.v1, 0)}</b></span>` +
      `<span>σ<sub>w</sub>² <b>${fmt(sw, 1)}</b></span>` +
      `<span>${l === O.T ? `<b style="color:var(--t2)">${t('t4.lab.isMin')}</b>` : t('t4.lab.minAt', { T: O.T, sw: fmt(O.sw[O.T], 1) })}</span>`;
    plot(canvas('#lab4-plot'), (ctx, W, Hh) => {
      const ym = capMax(H) * 0.25, f = frame(ctx, W, Hh, { ymax: ym });
      drawHist(ctx, f, H, token('--plot-bar'), ym);
      let mx = 0;
      O.sw.forEach(v => { if (Number.isFinite(v) && v > mx) mx = v; });
      drawLine(ctx, f, O.sw.map(v => v / mx * ym * 0.95), token('--t1'), 2);
      vline(ctx, f, O.T, token('--t1'), l === O.T ? null : 'min ' + O.T, [4, 3]);
      vline(ctx, f, l, token('--t4'), 'l = ' + l);
    });
  };
  slider.addEventListener('input', drawGlobal);
  $('#lab4-otsu').addEventListener('click', () => { slider.value = String(O.T); drawGlobal(); });
  drawGlobal();

  // (b) tri-class
  const tri = triclass(g);
  const stepBar = $('#lab4-step');
  stepBar.innerHTML = tri.steps.map((_, k) => `<button data-v="${k}">k = ${k}</button>`).join('') +
    `<button data-v="end" class="on">${t('t4.lab.result')}</button>`;
  const currentStep = () => $<HTMLButtonElement>('#lab4-step .on').dataset.v ?? 'end';
  const drawTri = (v: string) => {
    const cv = canvas('#lab4-tri');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d')!, img = ctx.createImageData(w, h), d = img.data;
    const [or, og, ob] = hexToRgb(token('--t3'));
    let caption: string;
    if (v === 'end') {
      for (let i = 0; i < n; i++) { d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = tri.result[i]; d[4 * i + 3] = 255; }
      const white = tri.result.reduce((a, b) => a + (b ? 1 : 0), 0) / n * 100;
      caption = t('t4.lab.triResult', { T: tri.steps[tri.steps.length - 1].T, pct: fmt(white, 1) });
    } else {
      const k = +v, snap = tri.snapshots[k];
      for (let i = 0; i < n; i++) {
        if (snap.tbd[i]) {
          d[4 * i] = or * 0.35 + g[i] * 0.65; d[4 * i + 1] = og * 0.35 + g[i] * 0.65; d[4 * i + 2] = ob * 0.35 + g[i] * 0.65;
        } else {
          d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = snap.fixed[i];
        }
        d[4 * i + 3] = 255;
      }
      caption = t('t4.lab.triStep', { k, count: fmtInt(tri.steps[k].count) });
    }
    ctx.putImageData(img, 0, 0);
    $('#lab4-tricap').textContent = caption;

    const k = v === 'end' ? tri.steps.length - 1 : +v;
    const s = tri.steps[k], dT = k ? Math.abs(s.T - tri.steps[k - 1].T) : null;
    $('#lab4-triread').innerHTML =
      `<span>T<sup>[${k}]</sup> <b>${s.T}</b></span><span>μ<sub>0</sub> <b>${fmt(s.m0, 1)}</b></span><span>μ<sub>1</sub> <b>${fmt(s.m1, 1)}</b></span>` +
      `<span>Δ <b>${dT === null ? '—' : dT}</b>${dT !== null && dT < 2 ? ' <b style="color:var(--t2)">&lt; 2 → stop</b>' : ''}</span>`;
    plot(canvas('#lab4-triplot'), (c2, W, Hh) => {
      const ym = capMax(s.h), f = frame(c2, W, Hh, { ymax: ym });
      c2.fillStyle = token('--t3');
      c2.globalAlpha = 0.16;
      c2.fillRect(f.X(s.m0), f.T, f.X(s.m1) - f.X(s.m0), Hh - f.T - f.B);
      c2.globalAlpha = 1;
      drawHist(c2, f, s.h, token('--plot-bar'), ym);
      vline(c2, f, s.m0, token('--t3'), null, [3, 3]);
      vline(c2, f, s.m1, token('--t3'), null, [3, 3]);
      vline(c2, f, s.T, token('--t4'), 'T = ' + s.T);
    });
  };
  segmented(stepBar, drawTri);
  drawTri('end');

  // (c) local
  let localDone = false;
  const drawLocal = () => {
    const r = +input('#lab4-win').value, size = 2 * r + 1, minC = +input('#lab4-minc').value;
    $('#lab4-winv').textContent = `${size}×${size}`;
    $('#lab4-mincv').textContent = String(minC);
    const t0 = performance.now();
    const res = localOtsu(g, w, h, r, O.T, input('#lab4-uni').checked, minC);
    putGray(canvas('#lab4-loc'), res.out, w, h);
    const cv = canvas('#lab4-tmap');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d')!, img = ctx.createImageData(w, h), d = img.data;
    const [rr, rg, rb] = hexToRgb(token('--t4'));
    let flat = 0, white = 0;
    for (let i = 0; i < n; i++) {
      if (res.flat[i]) { d[4 * i] = rr; d[4 * i + 1] = rg; d[4 * i + 2] = rb; flat++; } else d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = res.T[i];
      d[4 * i + 3] = 255;
      if (res.out[i]) white++;
    }
    ctx.putImageData(img, 0, 0);
    $('#lab4-locread').innerHTML = t('t4.lab.localRead', {
      size, px: size * size, flat: fmt(flat / n * 100, 1), white: fmt(white / n * 100, 1), ms: Math.round(performance.now() - t0),
    });
  };
  ['#lab4-win', '#lab4-minc', '#lab4-uni'].forEach(s => $(s).addEventListener('input', drawLocal));

  segmented($('#lab4-mode'), v => {
    (['a', 'b', 'c'] as const).forEach(x => { $(`#lab4-${x}`).hidden = x !== v; });
    if (v === 'c' && !localDone) { localDone = true; drawLocal(); }
    if (v === 'b') drawTri(currentStep());
    redrawPlots();
  });

  // The tri-class preview and the threshold map use theme colours.
  document.addEventListener('themechange', () => {
    drawTri(currentStep());
    if (localDone) drawLocal();
  });
}
