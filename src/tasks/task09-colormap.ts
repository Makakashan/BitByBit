// Task 9: contrast through colour - three non-monotonic functions R(g), G(g), B(g).
import { $, $$, input, canvas, token, hoverWithLock, pixelAt, clickedData } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { putGray, putRGB, histogram, lutFrom, type Pixels } from '../core/image.js';
import { plot, frame, drawLine, vline } from '../core/plot.js';
import { MAP_R, MAP_G, MAP_B } from './colormap-points.js';
import { metropolis, hyperLut } from './metropolis.js';

type Channel = 'R' | 'G' | 'B';
const CHANNELS: readonly Channel[] = ['R', 'G', 'B'];
const LUT: Record<Channel, Uint8Array> = { R: lutFrom(MAP_R), G: lutFrom(MAP_G), B: lutFrom(MAP_B) };
const POINTS = { R: MAP_R, G: MAP_G, B: MAP_B };
const CHANNEL_COLOR: Record<Channel, string> = { R: '--ch-r', G: '--ch-g', B: '--ch-b' };

const rgbOf = (v: number) => `rgb(${LUT.R[v]},${LUT.G[v]},${LUT.B[v]})`;
const inkOn = (v: number) => (0.3 * LUT.R[v] + 0.59 * LUT.G[v] + 0.11 * LUT.B[v] > 140 ? '#171717' : '#fafafa');
const grayInk = (v: number) => (v > 127 ? '#171717' : '#fafafa');

/** "95…159: rising 0 → 255" for the segment of channel k that contains g. */
function segmentNote(k: Channel, g: number): string {
  const P = POINTS[k];
  let i = 0;
  while (i < P.length - 2 && g > P[i + 1][0]) i++;
  const [x0, y0] = P[i], [x1, y1] = P[i + 1];
  const kind = y0 === y1 ? 'flat' : y0 < y1 ? 'up' : 'down';
  return `${x0}…${x1}: ${t(`t9.ex.${kind}`, { a: y0, b: y1 })}`;
}

function initExample(): void {
  const STEPS = [0, 31, 63, 95, 127, 159, 191, 223, 255], slider = input('#ex9-g');
  const swatch = (bg: string, ink: string, text: string | number) => `<div class="sw" style="background:${bg};color:${ink}">${text}</div>`;
  const draw = () => {
    const g = +slider.value, g2 = Math.min(255, g + 20);
    $('#ex9-gv').textContent = String(g);
    $('#ex9-gray').innerHTML = STEPS.map(v =>
      `<span data-g="${v}" class="${v === g ? 'sel' : ''}" style="background:rgb(${v},${v},${v});color:${grayInk(v)}">${v}</span>`).join('');
    $('#ex9-color').innerHTML = STEPS.map(v =>
      `<span data-g="${v}" class="${v === g ? 'sel' : ''}" style="background:${rgbOf(v)};color:${inkOn(v)}">${v}</span>`).join('');
    $('#ex9-in').style.background = `rgb(${g},${g},${g})`;
    $('#ex9-out').style.background = rgbOf(g);
    $('#ex9-bars').innerHTML = CHANNELS.map(k => `
      <div class="ex-mix-bar"><b style="color:var(${CHANNEL_COLOR[k]})">${k}</b>
        <div class="tr"><div class="fl" style="width:${LUT[k][g] / 2.55}%;background:var(${CHANNEL_COLOR[k]})"></div></div>
        <span>${LUT[k][g]}</span><span class="note">${segmentNote(k, g)}</span></div>`).join('');
    $('#ex9-pair').innerHTML = `<span class="h">${t('t9.ex.pair')}</span>
      <span>${t('t9.ex.gray')}</span>${swatch(`rgb(${g},${g},${g})`, grayInk(g), g)}${swatch(`rgb(${g2},${g2},${g2})`, grayInk(g2), g2)}
      <span>${t('t9.ex.color')}</span>${swatch(rgbOf(g), inkOn(g), `${LUT.R[g]}, ${LUT.G[g]}, ${LUT.B[g]}`)}${swatch(rgbOf(g2), inkOn(g2), `${LUT.R[g2]}, ${LUT.G[g2]}, ${LUT.B[g2]}`)}`;
  };
  slider.addEventListener('input', draw);
  const pick = (e: Event) => {
    const v = clickedData(e, 'g');
    if (v !== null) { slider.value = v; draw(); }
  };
  $$('#ex9-gray, #ex9-color').forEach(el => el.addEventListener('click', pick));
  draw();
}

export async function init(): Promise<void> {
  initExample();
  const { g, w, h, Hs, Heq } = await metropolis();
  const Hh = hyperLut(Hs, -1 / 3);
  const source = $<HTMLSelectElement>('#lab9-src'), cin = canvas('#lab9-in'), cout = canvas('#lab9-out');
  let gin: Uint8Array = g, cursor: number | null = null;

  const drawLut = () => plot(canvas('#lab9-lut'), (ctx, W, HH) => {
    const f = frame(ctx, W, HH, { ymax: 255, yticks: [128, 255], xticks: [0, 31, 95, 159, 223, 255] });
    const barH = 12, y0 = f.H - f.B - barH;
    for (let i = 0; i < 256; i++) {
      ctx.fillStyle = rgbOf(i);
      ctx.fillRect(f.X(i) - 0.5, y0, f.X(1) - f.X(0) + 1, barH);
    }
    CHANNELS.forEach(k => drawLine(ctx, f, LUT[k], token(CHANNEL_COLOR[k]), 2));
    if (cursor !== null) vline(ctx, f, cursor, token('--fg'), 'g = ' + cursor, [3, 3]);
  });

  const update = () => {
    gin = source.value === 'eq' ? g.map(v => Heq[v]) : source.value === 'hyp' ? g.map(v => Hh[v]) : g;
    putGray(cin, gin, w, h);
    const R = gin.map(v => LUT.R[v]), G = gin.map(v => LUT.G[v]), B = gin.map(v => LUT.B[v]);
    putRGB(cout, R, G, B, w, h);
    const channelHists: [Pixels, string][] = [[histogram(R), '--ch-r'], [histogram(G), '--ch-g'], [histogram(B), '--ch-b']];
    plot(canvas('#lab9-hist'), (ctx, W, HH) => {
      // Ignore the tall bars at 0 and 255 (flat parts of the functions) when scaling.
      const ym = channelHists.flatMap(([hh]) => Array.from(hh)).sort((a, b) => b - a)[6] * 1.2;
      const f = frame(ctx, W, HH, { ymax: ym });
      ctx.globalAlpha = 0.85;
      channelHists.forEach(([hh, c]) => drawLine(ctx, f, Array.from(hh, v => Math.min(v, ym)), token(c), 1.4));
      ctx.globalAlpha = 1;
    });
    drawLut();
  };

  const showPoint = (e: MouseEvent) => {
    const [x, y] = pixelAt(cout, e), v = gin[y * w + x];
    cursor = v;
    $('#lab9-read').innerHTML = t('t9.lab.read', { x, y, g: v, r: LUT.R[v], gg: LUT.G[v], b: LUT.B[v] }) +
      `<span class="swatch" style="background:${rgbOf(v)}"></span>`;
    drawLut();
  };
  hoverWithLock(cout, showPoint, $('#lab9-hint'), { free: 't9.lab.hint', locked: 'common.locked' });

  source.addEventListener('change', update);
  $('#lab9-read').innerHTML = `<span>${t('t9.lab.readEmpty')}</span>`;
  update();
}
