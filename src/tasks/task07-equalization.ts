// Task 7: cumulative histogram, equalization and hyperbolization of Metropolis.
import { $, $$, input, canvas, fmt, fmtInt, token, segmented, selectSegment, pixelAt, clickedData } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { putGray, putRGB, histogram } from '../core/image.js';
import { plot, frame, capMax, drawHist, drawLine, vline } from '../core/plot.js';
import { metropolis, hyperLut } from './metropolis.js';

type ExampleMode = 'src' | 'eq' | 'hy';
type LabMode = 'src' | 'eq' | 'hyp';

// Step-by-step example: 10 pixels with gray levels 0..9.
function initExample(): void {
  const P = [1, 1, 1, 2, 2, 2, 2, 3, 3, 8], N = P.length, L = 9;
  const h: number[] = Array(L + 1).fill(0);
  P.forEach(v => h[v]++);
  const hs: number[] = [];
  h.reduce((acc, v, i) => (hs[i] = acc + v), 0);
  const Hs = hs.map(v => v / N);
  const eq = Hs.map(v => Math.round(L * v));
  const hy = Hs.map(v => Math.round(L * Math.pow(v, 1.5)));
  const mapping: Record<ExampleMode, (g: number) => number> = { src: g => g, eq: g => eq[g], hy: g => hy[g] };
  const shade = (v: number) => `background:rgb(${v * 28},${v * 28},${v * 28});color:${v > 4 ? '#171717' : '#fafafa'}`;

  const hist = $('#ex7-hist'), cum = $('#ex7-cum');
  const axis = Array.from({ length: L + 1 }, (_, i) => `<span class="ax" style="left:${i * 10}%">${i}</span>`).join('');
  // Stack position of each pixel inside its histogram bin.
  const rank = P.map((v, i) => P.slice(0, i).filter(u => u === v).length);
  hist.innerHTML = axis + P.map(() => '<span class="px"></span>').join('');
  const pixels = $$('.px', hist);
  cum.innerHTML = axis + hs.map((v, i) =>
    `<span class="bar" data-g="${i}" style="left:calc(${i * 10}% + 3px);height:${v / N * 160}px"></span>` +
    `<span class="bl" style="left:${i * 10}%;bottom:${v / N * 160 + 4}px">${v}</span>`).join('');

  let mode: ExampleMode = 'src', sel = 2;
  const draw = () => {
    const f = mapping[mode], g = sel;
    pixels.forEach((el, i) => {
      const v = f(P[i]);
      el.style.cssText = `left:calc(${v * 10}% + 3px);bottom:${rank[i] * 38}px;${shade(v)}`;
      el.textContent = String(v);
      el.dataset.g = String(P[i]);
      el.classList.toggle('sel', P[i] === g);
    });
    $('#ex7-row').innerHTML = P.map(v =>
      `<span data-g="${v}" style="${shade(f(v))}${v === g ? ';box-shadow:0 0 0 2px var(--t3)' : ''}">${f(v)}</span>`).join('');
    $('#ex7-cap').textContent = t(`t7.ex.cap.${mode}`);
    $$('.bar', cum).forEach(b => b.classList.toggle('sel', Number(b.dataset.g) === g));
    $('#ex7-gv').textContent = String(g);
    $('#ex7-calc').innerHTML =
      `<div>${t('t7.ex.hs', { g, n: hs[g] })}</div>` +
      `<div>H<sub>s</sub>(${g}) = ${hs[g]} / ${N} = ${fmt(Hs[g], 1)}</div><div>&nbsp;</div>` +
      `<div class="r">(b) 9 · ${fmt(Hs[g], 1)} = ${fmt(L * Hs[g], 2)} → ${eq[g]}</div>` +
      `<div class="r">(c) 9 · ${fmt(Hs[g], 1)}<sup>${fmt(1.5, 1)}</sup> = ${fmt(L * Math.pow(Hs[g], 1.5), 2)} → ${hy[g]}</div>`;
    $('#ex7-table').innerHTML =
      '<thead><tr><th>g</th><th>h(g)</th><th>h<sub>s</sub>(g)</th><th>H<sub>s</sub>(g)</th><th>(b) H<sub>equal</sub></th><th>(c) H<sub>hyper</sub></th></tr></thead><tbody>' +
      h.map((_, i) => `<tr data-g="${i}" class="${i === g ? 'hl' : ''}"><td>${i}</td><td>${h[i]}</td><td>${hs[i]}</td><td>${fmt(Hs[i], 1)}</td><td>${eq[i]}</td><td>${hy[i]}</td></tr>`).join('') +
      '</tbody>';
  };
  segmented($('#ex7-mode'), v => { mode = v as ExampleMode; draw(); });
  const pick = (e: Event) => {
    const v = clickedData(e, 'g');
    if (v !== null) { sel = +v; draw(); }
  };
  [$('#ex7-table'), cum, hist, $('#ex7-row')].forEach(el => el.addEventListener('click', pick));
  draw();
}

export async function init(): Promise<void> {
  initExample();
  const { g, w, h, MN, H, hs, Hs, Heq } = await metropolis();
  const n = g.length, cv = canvas('#lab7-img'), view = $('#lab7-view');
  const gSlider = input('#lab7-g'), aSlider = input('#lab7-a');
  let mode: LabMode = 'src';

  const update = () => {
    const av = +aSlider.value, alpha = av === -33 ? -1 / 3 : av / 100, power = 1 / (alpha + 1);
    const gsel = +gSlider.value;
    $('#lab7-av').textContent = av === -33 ? '−1/3' : fmt(alpha, 2);
    $('#lab7-gv').textContent = String(gsel);
    const Hh = hyperLut(Hs, alpha);
    const lut = mode === 'eq' ? Heq : mode === 'hyp' ? Hh : null;
    const out = lut ? Uint8Array.from(g, v => lut[v]) : g;

    if (input('#lab7-mark').checked) {
      // Pixels with brightness g (in the original) in orange, the rest as shown.
      const R = new Uint8Array(n), G = new Uint8Array(n), B = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        if (g[i] === gsel) { R[i] = 255; G[i] = 150; B[i] = 40; } else { R[i] = G[i] = B[i] = out[i]; }
      }
      putRGB(cv, R, G, B, w, h);
    } else {
      putGray(cv, out, w, h);
    }

    const shownHist = lut ? histogram(out) : H;
    $('#lab7-cap').textContent = t(`t7.lab.cap.${mode}`, { alpha: fmt(alpha, 2), power: fmt(power, 2) });
    $('#lab7-read').innerHTML =
      `<span>g <b>${gsel}</b></span><span>h(g) <b>${fmtInt(H[gsel])}</b></span><span>h<sub>s</sub>(g) <b>${fmtInt(hs[gsel])}</b></span>` +
      `<span>H<sub>s</sub>(g) <b>${fmt(Hs[gsel], 5)}</b></span>` +
      `<span>255·H<sub>s</sub> = <b>${fmt(255 * Hs[gsel], 2)}</b> → H<sub>equal</sub> <b style="color:var(--t1)">${Heq[gsel]}</b></span>` +
      `<span>255·H<sub>s</sub><sup>${fmt(power, 2)}</sup> = <b>${fmt(255 * Math.pow(Hs[gsel], power), 2)}</b> → H<sub>hyper</sub> <b style="color:var(--t3)">${Hh[gsel]}</b></span>`;

    plot(canvas('#lab7-hist'), (ctx, W, HH) => {
      const ym = capMax(shownHist), f = frame(ctx, W, HH, { ymax: ym });
      drawHist(ctx, f, shownHist, token('--plot-bar'), ym);
    });
    plot(canvas('#lab7-cum'), (ctx, W, HH) => {
      const f = frame(ctx, W, HH, { ymax: MN, yticks: [MN / 2, MN] });
      drawLine(ctx, f, hs, token('--t1'), 2);
      ctx.fillStyle = token('--t4');
      ctx.beginPath(); ctx.arc(f.X(gsel), f.Y(hs[gsel]), 4, 0, 7); ctx.fill();
      ctx.font = '11px ' + token('--mono');
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = token('--dim');
      ctx.fillText(`MN = ${fmtInt(MN)}`, f.L + 4, f.T + 2);
    });
    plot(canvas('#lab7-curve'), (ctx, W, HH) => {
      const f = frame(ctx, W, HH, { ymax: 255, yticks: [64, 128, 192] });
      drawLine(ctx, f, Array.from({ length: 256 }, (_, i) => i), token('--faint'), 1);
      drawLine(ctx, f, Heq, token('--t1'), 2);
      drawLine(ctx, f, Hh, token('--t3'), 2);
      vline(ctx, f, gsel, token('--dim'), 'g = ' + gsel, [3, 3]);
    });
  };

  [gSlider, input('#lab7-mark')].forEach(el => el.addEventListener('input', update));
  // Alpha only matters for hyperbolization, so moving it switches the view there.
  aSlider.addEventListener('input', () => {
    if (mode !== 'hyp') { mode = 'hyp'; selectSegment(view, 'hyp'); }
    update();
  });
  $$<HTMLButtonElement>('#lab7-presets button').forEach(b =>
    b.addEventListener('click', () => { gSlider.value = b.dataset.g ?? '30'; update(); }));
  segmented(view, v => { mode = v as LabMode; update(); });
  cv.addEventListener('click', e => { const [x, y] = pixelAt(cv, e); gSlider.value = String(g[y * w + x]); update(); });
  update();
}
