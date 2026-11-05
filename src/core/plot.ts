// Small canvas charts. Every plot keeps its draw callback so it can be redrawn
// on resize or theme change at the right device pixel ratio.
import { token } from './dom.js';
import type { Pixels } from './image.js';

type Draw = (ctx: CanvasRenderingContext2D, W: number, H: number) => void;

export interface Frame {
  X: (v: number) => number;
  Y: (v: number) => number;
  L: number; R: number; T: number; B: number; W: number; H: number;
}

interface FrameOptions {
  left?: number;
  top?: number;
  xmax?: number;
  ymax?: number;
  xticks?: number[];
  yticks?: number[];
}

const draws = new Map<HTMLCanvasElement, Draw>();
const observer = new ResizeObserver(entries => entries.forEach(e => render(e.target as HTMLCanvasElement)));

export function plot(cv: HTMLCanvasElement, draw: Draw): void {
  if (!draws.has(cv)) observer.observe(cv);
  draws.set(cv, draw);
  render(cv);
}

function render(cv: HTMLCanvasElement): void {
  const draw = draws.get(cv);
  if (!draw || !cv.clientWidth) return;
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  const ctx = cv.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  draw(ctx, W, H);
}

export const redrawPlots = (): void => draws.forEach((_, cv) => render(cv));

/** Axes with x in 0..xmax and y in 0..ymax. Returns the coordinate mappers. */
export function frame(ctx: CanvasRenderingContext2D, W: number, H: number, o: FrameOptions = {}): Frame {
  const L = o.left ?? 8, R = 8, T = o.top ?? 8, B = 20;
  const xmax = o.xmax ?? 255, ymax = o.ymax ?? 1;
  const X = (v: number) => L + (v / xmax) * (W - L - R);
  const Y = (v: number) => T + (1 - v / ymax) * (H - T - B);
  ctx.strokeStyle = token('--plot-grid');
  ctx.lineWidth = 1;
  ctx.font = '10px ' + token('--mono');
  ctx.fillStyle = token('--dim');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  (o.xticks ?? [0, 64, 128, 192, 255]).forEach(t => {
    const x = Math.round(X(t)) + 0.5;
    ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, H - B); ctx.stroke();
    ctx.fillText(String(t), Math.min(Math.max(x, 10), W - 12), H - B + 5);
  });
  (o.yticks ?? []).forEach(t => {
    const y = Math.round(Y(t)) + 0.5;
    ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(W - R, y); ctx.stroke();
  });
  ctx.strokeStyle = token('--line');
  ctx.beginPath(); ctx.moveTo(L, H - B + 0.5); ctx.lineTo(W - R, H - B + 0.5); ctx.stroke();
  return { X, Y, L, R, T, B, W, H };
}

/** Y limit that ignores one or two extreme spikes (e.g. a pure white background). */
export function capMax(h: Pixels): number {
  const s = Array.from(h).sort((a, b) => b - a);
  return Math.max(1, Math.min(s[0], s[2] * 1.15));
}

export function drawHist(ctx: CanvasRenderingContext2D, f: Frame, h: Pixels, color: string, ymax: number): void {
  ctx.fillStyle = color;
  const bw = Math.max(1, f.X(1) - f.X(0));
  for (let i = 0; i < 256; i++) {
    if (!h[i]) continue;
    const y = f.Y(Math.min(h[i], ymax));
    ctx.fillRect(f.X(i) - bw / 2, y, bw * 0.9 + 0.3, f.Y(0) - y);
  }
}

export function drawLine(ctx: CanvasRenderingContext2D, f: Frame, arr: Pixels, color: string, width = 1.6, n = 256): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  let started = false;
  for (let i = 0; i < n; i++) {
    const v = arr[i];
    if (!Number.isFinite(v)) { started = false; continue; }
    const x = f.X(i), y = f.Y(v);
    if (started) ctx.lineTo(x, y); else { ctx.moveTo(x, y); started = true; }
  }
  ctx.stroke();
}

export function vline(ctx: CanvasRenderingContext2D, f: Frame, x: number, color: string, label?: string | null, dash?: number[]): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  if (dash) ctx.setLineDash(dash);
  const px = Math.round(f.X(x)) + 0.5;
  ctx.beginPath(); ctx.moveTo(px, f.T); ctx.lineTo(px, f.H - f.B); ctx.stroke();
  ctx.restore();
  if (!label) return;
  ctx.font = '11px ' + token('--mono');
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  const right = px > f.W - 80;
  ctx.textAlign = right ? 'right' : 'left';
  ctx.fillText(label, px + (right ? -5 : 5), f.T + 2);
}
