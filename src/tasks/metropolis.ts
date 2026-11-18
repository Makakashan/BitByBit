// Metropolis (8-bit) and its cumulative histogram, shared by tasks 7 and 9.
import { loadImage, histogram, round } from '../core/image.js';

export interface Metropolis {
  g: Uint8Array;
  w: number;
  h: number;
  MN: number;
  H: Float64Array;
  hs: Float64Array;
  Hs: Float64Array;
  Heq: Float64Array;
}

let data: Promise<Metropolis> | null = null;

export function metropolis(): Promise<Metropolis> {
  data ??= loadImage('metropolis').then(im => {
    const g = im.r, MN = im.w * im.h, H = histogram(g), hs = new Float64Array(256);
    let acc = 0;
    for (let i = 0; i < 256; i++) { acc += H[i]; hs[i] = acc; }
    const Hs = hs.map(v => v / MN);
    const Heq = Hs.map(v => round(255 * v));
    return { g, w: im.w, h: im.h, MN, H, hs, Hs, Heq };
  });
  return data;
}

/** Hyperbolization LUT: 255 * Hs^(1 / (alpha + 1)). */
export const hyperLut = (Hs: Float64Array, alpha: number): Float64Array =>
  Hs.map(v => round(255 * Math.pow(v, 1 / (alpha + 1))));
