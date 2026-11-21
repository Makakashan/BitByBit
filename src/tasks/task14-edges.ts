// Task 14: edges in red with arithmetic (a), in cyan with logic (b).
import { $, input, canvas, segmented, pixelAt, hoverWithLock, clickedData } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { loadImage, putRGB, bin8, clamp, hexToRgb, type RGB } from '../core/image.js';

type Mode = 'a' | 'b';
type Channels = [Uint8Array, Uint8Array, Uint8Array];

interface ExampleStep { A: RGB[]; a: string; op: string; B: RGB[]; b: string; R: RGB[]; r: string }

// Step-by-step example on a 7x7 picture.
function initExample(): void {
  const N = 7, cells = [...Array(N * N).keys()];
  const inside = (i: number) => { const x = i % N, y = (i / N) | 0; return (x - 3) ** 2 + (y - 3) ** 2 <= 6.5; };
  const isEdge = (i: number) => {
    if (!inside(i)) return false;
    const x = i % N, y = (i / N) | 0;
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const X = x + dx, Y = y + dy;
      return X < 0 || Y < 0 || X >= N || Y >= N || !inside(Y * N + X);
    });
  };
  const E = cells.map(i => (isEdge(i) ? 255 : 0));
  const gray3 = cells.map((i): RGB => { const v = inside(i) ? 150 + (i * 37) % 50 : 50 + (i * 13) % 25; return [v, v, v]; });
  const color = cells.map((i): RGB => (inside(i) ? [180 + (i * 7) % 40, 90 + (i * 11) % 40, 200] : [40 + (i * 5) % 20, 30, 70 + (i * 3) % 20]));
  const combine = (A: RGB[], B: RGB[], f: (x: number, y: number) => number) =>
    A.map((a, i) => a.map((v, c) => f(v, B[i][c])) as RGB);
  const e3 = E.map((v): RGB => [v, v, v]);
  const red = E.map((v): RGB => [v, 0, 0]);
  const notE = E.map((v): RGB => [255 - v, 255 - v, 255 - v]);
  const cyan = E.map((): RGB => [0, 255, 255]);
  const a1 = combine(gray3, e3, (x, y) => clamp(x - y)), a2 = combine(a1, red, (x, y) => clamp(x + y));
  const b1 = combine(color, notE, (x, y) => x & y), b2 = combine(e3, cyan, (x, y) => x & y), b3 = combine(b1, b2, (x, y) => x | y);
  const STEPS: Record<Mode, ExampleStep[]> = {
    a: [
      { A: gray3, a: 't14.ex.bacteria', op: '−', B: e3, b: 't14.ex.edges', R: a1, r: 't14.ex.cut' },
      { A: a1, a: 't14.ex.after1', op: '+', B: red, b: 't14.ex.redEdges', R: a2, r: 't14.ex.red' },
    ],
    b: [
      { A: color, a: 't14.ex.bacteriaRgb', op: '∧', B: notE, b: 't14.ex.notEdges', R: b1, r: 't14.ex.cut' },
      { A: e3, a: 't14.ex.edges', op: '∧', B: cyan, b: '(0, 255, 255)', R: b2, r: 't14.ex.cyan' },
      { A: b1, a: 't14.ex.after1', op: '∨', B: b2, b: 't14.ex.after2', R: b3, r: 't14.ex.result' },
    ],
  };
  let mode: Mode = 'a', step = 0, sel = 3 * N + 1;
  const grid = (M: RGB[], cap: string) => `<figure><div class="ex-grid7">${M.map((c, i) =>
    `<span data-i="${i}" class="${i === sel ? 'sel' : ''}" style="background:rgb(${c})"></span>`).join('')}</div><figcaption>${t(cap)}</figcaption></figure>`;
  const stepBar = $('#ex14-step');
  const buildSteps = () => {
    stepBar.innerHTML = STEPS[mode].map((_, k) =>
      `<button data-v="${k}" class="${k === step ? 'on' : ''}">${t('t14.ex.step', { n: k + 1 })}</button>`).join('');
  };
  const draw = () => {
    const S = STEPS[mode][step];
    $('#ex14-eq').innerHTML = grid(S.A, S.a) + `<span class="op">${S.op}</span>` + grid(S.B, S.b) + '<span class="op">=</span>' + grid(S.R, S.r);
    const a = S.A[sel], b = S.B[sel], r = S.R[sel];
    $('#ex14-head').textContent = t(E[sel] ? 't14.ex.cellEdge' : 't14.ex.cell', { x: sel % N + 1, y: ((sel / N) | 0) + 1 });
    let html = `<div>(${a.join(', ')}) ${S.op} (${b.join(', ')}) = <span class="r">(${r.join(', ')})</span></div>`;
    if (S.op === '−' || S.op === '+') {
      const raw = a.map((v, c) => (S.op === '−' ? v - b[c] : v + b[c]));
      html += `<div style="color:var(--dim)">${a.map((v, c) => `${v} ${S.op} ${b[c]} = ${raw[c]}`).join(', ')}` +
        `${raw.some((v, c) => v !== r[c]) ? ' → ' + t('t14.ex.clipped') : ''}</div>`;
    } else {
      html += `<div style="color:var(--dim)">${t('t14.ex.bitwise')}</div><div>&nbsp;&nbsp;${bin8(a[1])}</div>` +
        `<div>${S.op} ${bin8(b[1])}</div><div class="r">= ${bin8(r[1])} = ${r[1]}</div>`;
    }
    $('#ex14-calc').innerHTML = html;
  };
  segmented($('#ex14-mode'), v => { mode = v as Mode; step = 0; buildSteps(); draw(); });
  stepBar.addEventListener('click', e => {
    const v = clickedData(e, 'v');
    if (v !== null) { step = +v; buildSteps(); draw(); }
  });
  $('#ex14-eq').addEventListener('click', e => {
    const v = clickedData(e, 'i');
    if (v !== null) { sel = +v; draw(); }
  });
  buildSteps();
  draw();
}

export async function init(): Promise<void> {
  initExample();
  const [gray, edges, color] = await Promise.all([loadImage('bacteria'), loadImage('bacteriaEdges'), loadImage('bacteriaRgb')]);
  const { w, h } = gray, n = w * h, g = gray.r, e = edges.r;
  const cv = canvas('#lab14-img'), zoom = canvas('#lab14-zoom');
  const state: { mode: Mode; step: string; px: [number, number]; col: RGB } = { mode: 'a', step: 'out', px: [249, 269], col: [0, 255, 255] };
  const STEPS: Record<Mode, [string, string][]> = {
    a: [['g', 't14.lab.g'], ['e', 't14.lab.e'], ['sub', 'g − e'], ['red', '(e, 0, 0)'], ['out', 't14.lab.result']],
    b: [['rgb', 't14.lab.rgb'], ['ne', '¬e'], ['and', 'RGB ∧ ¬e'], ['ec', 't14.lab.ec'], ['out', 't14.lab.result']],
  };
  const images: Record<Mode, Record<string, Channels>> = { a: {}, b: {} };

  const compute = () => {
    const [cr, cg, cb] = state.col, zero = new Uint8Array(n);
    const sub = g.map((v, i) => clamp(v - e[i]));
    images.a = { g: [g, g, g], e: [e, e, e], sub: [sub, sub, sub], red: [e, zero, zero], out: [sub.map((v, i) => clamp(v + e[i])), sub, sub] };
    const ne = e.map(v => 255 - v);
    const and = [color.r, color.g, color.b].map(ch => ch.map((v, i) => v & ne[i])) as Channels;
    const ec = [cr, cg, cb].map(c => e.map(v => v & c)) as Channels;
    images.b = { rgb: [color.r, color.g, color.b], ne: [ne, ne, ne], and, ec, out: and.map((ch, k) => ch.map((v, i) => v | ec[k][i])) as Channels };
  };

  const drawZoom = () => {
    const [px, py] = state.px, R = 16, S = 2 * R, CELL = 12, [r, gg, b] = images[state.mode][state.step];
    zoom.width = S * CELL; zoom.height = S * CELL;
    const ctx = zoom.getContext('2d')!;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const X = px - R + x, Y = py - R + y;
        let c = '#000';
        if (X >= 0 && Y >= 0 && X < w && Y < h) { const i = Y * w + X; c = `rgb(${r[i]},${gg[i]},${b[i]})`; }
        ctx.fillStyle = c;
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(R * CELL, R * CELL, CELL, CELL);
    ctx.strokeStyle = '#000000'; ctx.lineWidth = 1; ctx.strokeRect(R * CELL - 2, R * CELL - 2, CELL + 4, CELL + 4);

    const i = py * w + px;
    const cell = (v: number) => (state.mode === 'b' ? `${v} <span style="color:var(--dim)">${bin8(v)}</span>` : String(v));
    const head = t('t14.lab.pixel', { x: px, y: py }) + (e[i] ? ` · <span style="color:var(--t3)">${t('t14.lab.edge')}</span>` : '');
    $('#lab14-table').innerHTML = `<thead><tr><th>${head}</th><th>R</th><th>G</th><th>B</th><th></th></tr></thead><tbody>` +
      STEPS[state.mode].map(([key, name]) => {
        const [a, bb, c] = images[state.mode][key].map(ch => ch[i]);
        return `<tr${key === 'out' ? ' class="hl"' : ''}><td>${t(name)}</td><td>${cell(a)}</td><td>${cell(bb)}</td><td>${cell(c)}</td>` +
          `<td><span class="swatch" style="background:rgb(${a},${bb},${c})"></span></td></tr>`;
      }).join('') + '</tbody>';
  };

  const drawMain = () => {
    const [r, gg, b] = images[state.mode][state.step];
    putRGB(cv, r, gg, b, w, h);
    const step = STEPS[state.mode].find(s => s[0] === state.step);
    $('#lab14-cap').textContent = step ? t(step[1]) : '';
    drawZoom();
  };

  const setMode = (m: Mode) => {
    state.mode = m;
    state.step = 'out';
    $('#lab14-step').innerHTML = STEPS[m].map(([key, name]) => `<button data-v="${key}"${key === 'out' ? ' class="on"' : ''}>${t(name)}</button>`).join('');
    $('#lab14-colw').hidden = m !== 'b';
    drawMain();
  };

  segmented($('#lab14-mode'), v => setMode(v as Mode));
  segmented($('#lab14-step'), v => { state.step = v; drawMain(); });
  input('#lab14-col').addEventListener('input', ev => {
    state.col = hexToRgb((ev.target as HTMLInputElement).value);
    compute();
    drawMain();
  });
  hoverWithLock(cv, ev => { state.px = pixelAt(cv, ev); drawZoom(); }, $('#lab14-hint'),
    { free: 't14.lab.hint', locked: 'common.locked' });

  compute();
  setMode('a');
}
