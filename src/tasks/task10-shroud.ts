// Task 10: Shroud of Turin - inversion, clipping with stretching, gamma.
import { $, $$, input, canvas, fmt, token, segmented, clickedData } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { loadImage, putGray, histogram, mean, round, clamp, type Pixels } from '../core/image.js';
import { plot, frame, capMax, drawHist } from '../core/plot.js';

const LO = 79, HI = 137, GAMMA = 1.5;

// Step-by-step example: 10 shroud pixels moving along the 0..255 axis.
function initExample(): void {
  const P = [95, 120, 128, 135, 142, 150, 158, 166, 175, 188];
  const inverted = P.map(v => 255 - v);
  const stretched = inverted.map(v => clamp(Math.round((v - LO) * 255 / (HI - LO))));
  const stages = [P, inverted, stretched, stretched.map(v => Math.round(255 * Math.pow(v / 255, GAMMA)))];

  const axis = $('#ex10-axis');
  axis.innerHTML = [0, 64, 128, 192, 255].map(v => `<span class="tk" style="left:${v / 2.55}%">${v}</span>`).join('') +
    `<span class="cut" style="left:${LO / 2.55}%"><span>${LO}</span></span><span class="cut" style="left:${HI / 2.55}%"><span>${HI}</span></span>` +
    P.map((_, i) => `<span class="px" data-i="${i}"></span>`).join('');
  const pixels = $$('.px', axis), cuts = $$('.cut', axis);
  const shade = (v: number) => `background:rgb(${v},${v},${v});color:${v > 127 ? '#171717' : '#fafafa'}`;
  let k = 0, sel = 1;

  const draw = () => {
    const V = stages[k];
    // Stack pixels that would overlap on the axis.
    const order = V.map((_, i) => i).sort((a, b) => V[a] - V[b]);
    const row: number[] = [], lastInRow: number[] = [];
    order.forEach(i => {
      let r = 0;
      while (lastInRow[r] !== undefined && V[i] - lastInRow[r] < 14) r++;
      row[i] = r;
      lastInRow[r] = V[i];
    });
    pixels.forEach((el, i) => {
      el.style.cssText = `left:${V[i] / 2.55}%;bottom:${8 + row[i] * 38}px;${shade(V[i])}`;
      el.textContent = String(V[i]);
      el.classList.toggle('sel', i === sel);
    });
    cuts.forEach(c => { c.style.opacity = k === 1 ? '1' : '0'; });
    $('#ex10-cap').textContent = t(`t10.ex.cap${k}`);
    $('#ex10-row').innerHTML = V.map((v, i) => `<span data-i="${i}" class="${i === sel ? 'sel' : ''}" style="${shade(v)}">${v}</span>`).join('');

    const [a, b, c, d] = stages.map(s => s[sel]), raw = (b - LO) * 255 / (HI - LO);
    const clip = raw <= 0 ? `${b} &lt; ${LO} → 0` : raw >= 255 ? `${b} &gt; ${HI} → 255`
      : `(${b} − ${LO}) · 255 / ${HI - LO} = ${fmt(raw, 1)} → ${c}`;
    const done = (s: number) => (k >= s ? ' class="r"' : '');
    $('#ex10-calc').innerHTML =
      `<div>${t('t10.ex.input')}: ${a}</div>` +
      `<div${done(1)}>1. 255 − ${a} = ${b}</div>` +
      `<div${done(2)}>2. ${clip}</div>` +
      `<div${done(3)}>3. 255 · (${c}/255)<sup>${fmt(GAMMA, 1)}</sup> = ${fmt(255 * Math.pow(c / 255, GAMMA), 1)} → ${d}</div>`;
  };
  segmented($('#ex10-mode'), v => { k = +v; draw(); });
  const pick = (e: Event) => {
    const v = clickedData(e, 'i');
    if (v !== null) { sel = +v; draw(); }
  };
  axis.addEventListener('click', pick);
  $('#ex10-row').addEventListener('click', pick);
  draw();
}

function percentile(a: Pixels, p: number): number {
  const s = Float64Array.from(a).sort();
  const idx = p / 100 * (s.length - 1), lo = Math.floor(idx), fr = idx - lo;
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * fr;
}

function range(a: Pixels): [number, number] {
  let mn = 255, mx = 0;
  for (let i = 0; i < a.length; i++) { if (a[i] < mn) mn = a[i]; if (a[i] > mx) mx = a[i]; }
  return [mn, mx];
}

export async function init(): Promise<void> {
  initExample();
  const im = await loadImage('shroud');
  const g0 = im.r, { w, h } = im;
  $('#lab10-figs').innerHTML = [0, 1, 2, 3].map(i => `
    <div class="fig"><canvas class="img" id="lab10-c${i}"></canvas>
      <canvas class="plot" id="lab10-h${i}" style="aspect-ratio:2.4"></canvas>
      <span class="cap" id="lab10-cap${i}"></span></div>`).join('');

  const show = (i: number, a: Uint8Array, title: string) => {
    putGray(canvas(`#lab10-c${i}`), a, w, h);
    const hh = histogram(a);
    plot(canvas(`#lab10-h${i}`), (ctx, W, HH) => {
      const ym = capMax(hh), f = frame(ctx, W, HH, { ymax: ym, xticks: [0, 128, 255] });
      drawHist(ctx, f, hh, token('--plot-bar'), ym);
    });
    const [mn, mx] = range(a);
    $(`#lab10-cap${i}`).innerHTML = t('t10.lab.cap', { title, min: mn, max: mx, mean: fmt(mean(a), 1) });
  };

  const gammaSlider = input('#lab10-g'), modeSelect = $<HTMLSelectElement>('#lab10-m3');
  const update = () => {
    const invert = input('#lab10-inv').checked, clipPct = +input('#lab10-clip').value / 10;
    const mode = modeSelect.value, gamma = +gammaSlider.value / 100;
    $('#lab10-clipv').textContent = fmt(clipPct, 1);
    $('#lab10-gv').textContent = fmt(gamma, 2);
    gammaSlider.disabled = mode !== 'gamma';

    show(0, g0, t('t10.lab.input'));
    const a1 = invert ? g0.map(v => 255 - v) : g0;
    show(1, a1, t(invert ? 't10.lab.invert' : 't10.lab.invertOff'));
    const lo = Math.round(percentile(a1, clipPct)), hi = Math.round(percentile(a1, 100 - clipPct));
    const a2 = a1.map(v => clamp(round((v - lo) * 255 / Math.max(1, hi - lo))));
    show(2, a2, t('t10.lab.clip', { lo, hi }));

    let a3 = a2, title3 = t('t10.lab.none');
    if (mode === 'gamma') {
      a3 = a2.map(v => round(255 * Math.pow(v / 255, gamma)));
      title3 = t('t10.lab.gamma', { gamma: fmt(gamma, 2) });
    } else if (mode === 'eq') {
      const hh = histogram(a2), lut = new Uint8Array(256);
      let acc = 0;
      for (let i = 0; i < 256; i++) { acc += hh[i]; lut[i] = round(255 * acc / a2.length); }
      a3 = a2.map(v => lut[v]);
      title3 = t('t10.lab.eq');
    }
    show(3, a3, title3);

    const contrast = (a: Pixels) => { const [mn, mx] = range(a); return (mx - mn) / 255; };
    $('#lab10-read').innerHTML = t('t10.lab.read', {
      c0: fmt(contrast(g0), 2), c2: fmt(contrast(a2), 2), pct: fmt(clipPct, 1), lo, hi,
    });
  };
  ['#lab10-inv', '#lab10-clip', '#lab10-m3', '#lab10-g'].forEach(s => $(s).addEventListener('input', update));
  update();
}
