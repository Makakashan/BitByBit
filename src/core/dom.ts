import { locale, t } from './i18n.js';

/** Required element: throws if the markup does not have it. */
export function $<T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`Missing element: ${sel}`);
  return el;
}

/** Optional element. */
export const find = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T | null =>
  root.querySelector<T>(sel);

export const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T[] =>
  [...root.querySelectorAll<T>(sel)];

export const input = (sel: string): HTMLInputElement => $<HTMLInputElement>(sel);
export const canvas = (sel: string): HTMLCanvasElement => $<HTMLCanvasElement>(sel);

/** CSS custom property of the current theme. */
export const token = (name: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Fixed number of decimals in the current language (comma in Polish, dot in English). */
export const fmt = (v: number, digits = 2): string =>
  v.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Integer with thousands separators in the current language. */
export const fmtInt = (v: number): string => Math.round(v).toLocaleString(locale());

/** Segmented control: marks the clicked button and passes its data-v to the handler. */
export function segmented(el: HTMLElement, onChange: (value: string) => void): void {
  el.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    $$('button', el).forEach(x => x.classList.toggle('on', x === b));
    onChange(b.dataset.v ?? '');
  });
}

/** Selects a segmented button programmatically without firing the handler. */
export function selectSegment(el: HTMLElement, value: string): void {
  $$('button', el).forEach(x => x.classList.toggle('on', x.dataset.v === value));
}

/** data-* value of the closest clicked element that has it. */
export function clickedData(e: Event, key: string): string | null {
  const el = (e.target as Element).closest<HTMLElement>(`[data-${key}]`);
  return el?.dataset[key] ?? null;
}

/** Image pixel under the pointer for a canvas scaled with CSS. */
export function pixelAt(cv: HTMLCanvasElement, ev: MouseEvent): [number, number] {
  const r = cv.getBoundingClientRect();
  const x = Math.floor((ev.clientX - r.left) / r.width * cv.width);
  const y = Math.floor((ev.clientY - r.top) / r.height * cv.height);
  return [Math.max(0, Math.min(cv.width - 1, x)), Math.max(0, Math.min(cv.height - 1, y))];
}

/** Hover follows the pointer, click locks the point so the page can be scrolled. */
export function hoverWithLock(
  cv: HTMLCanvasElement,
  onPoint: (ev: MouseEvent) => void,
  hint: HTMLElement,
  keys: { free: string; locked: string },
): void {
  let locked = false;
  cv.addEventListener('mousemove', ev => { if (!locked) onPoint(ev); });
  cv.addEventListener('click', ev => {
    locked = !locked;
    if (locked) onPoint(ev);
    hint.innerHTML = t(locked ? keys.locked : keys.free);
  });
}
