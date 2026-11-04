// Image loading and pixel helpers. Channels are kept as separate Uint8Arrays.

const SOURCES = {
  roses: 'assets/img/roses.png',
  metropolis: 'assets/img/metropolis-8bit.png',
  shroud: 'assets/img/shroud.png',
  bacteria: 'assets/img/bacteria.png',
  bacteriaEdges: 'assets/img/bacteria-edges.png',
  bacteriaRgb: 'assets/img/bacteria-rgb.png',
  birds: 'assets/img/birds.png',
  room: 'assets/img/room.png',
} as const;

export type ImageKey = keyof typeof SOURCES;
export type Pixels = ArrayLike<number>;
export type RGB = [number, number, number];

export interface RasterImage {
  w: number;
  h: number;
  r: Uint8Array;
  g: Uint8Array;
  b: Uint8Array;
}

const cache = new Map<ImageKey, Promise<RasterImage>>();

export function loadImage(key: ImageKey): Promise<RasterImage> {
  let promise = cache.get(key);
  if (!promise) {
    promise = new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas');
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        const ctx = c.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(im, 0, 0);
        const d = ctx.getImageData(0, 0, c.width, c.height).data;
        const n = c.width * c.height;
        const r = new Uint8Array(n), g = new Uint8Array(n), b = new Uint8Array(n);
        for (let i = 0; i < n; i++) { r[i] = d[4 * i]; g[i] = d[4 * i + 1]; b[i] = d[4 * i + 2]; }
        resolve({ w: c.width, h: c.height, r, g, b });
      };
      im.onerror = reject;
      im.src = SOURCES[key];
    });
    cache.set(key, promise);
  }
  return promise;
}

export function putGray(cv: HTMLCanvasElement, a: Pixels, w: number, h: number, scale = 1): void {
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!, img = ctx.createImageData(w, h), d = img.data;
  for (let i = 0, n = w * h; i < n; i++) {
    const v = a[i] * scale;
    d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = v;
    d[4 * i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

export function putRGB(cv: HTMLCanvasElement, r: Pixels, g: Pixels, b: Pixels, w: number, h: number): void {
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!, img = ctx.createImageData(w, h), d = img.data;
  for (let i = 0, n = w * h; i < n; i++) {
    d[4 * i] = r[i]; d[4 * i + 1] = g[i]; d[4 * i + 2] = b[i]; d[4 * i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

export function histogram(a: Pixels): Float64Array {
  const h = new Float64Array(256);
  for (let i = 0; i < a.length; i++) h[a[i]]++;
  return h;
}

export function mean(a: Pixels): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i];
  return s / a.length;
}

/** Round half up, like ImageJ. */
export const round = (v: number): number => Math.floor(v + 0.5);
export const clamp = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v);

/** "1011 1101" */
export function bin8(v: number): string {
  const s = v.toString(2).padStart(8, '0');
  return s.slice(0, 4) + ' ' + s.slice(4);
}

/** "#f0a34a" -> [240, 163, 74] */
export const hexToRgb = (s: string): RGB =>
  [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

/** Piecewise-linear lookup table through the given [x, y] points. */
export function lutFrom(points: readonly (readonly [number, number])[]): Uint8Array {
  const out = new Uint8Array(256);
  for (let x = 0; x < 256; x++) {
    let k = 0;
    while (k < points.length - 2 && x > points[k + 1][0]) k++;
    const [x0, y0] = points[k], [x1, y1] = points[k + 1];
    out[x] = round(y0 + (y1 - y0) * (x - x0) / (x1 - x0));
  }
  return out;
}
