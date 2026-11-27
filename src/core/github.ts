import { $ } from './dom.js';

// 3200 -> "3.2k"
const compact = (n: number): string =>
  new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n).toLowerCase();

/**
 * Star counter next to the GitHub button. stars.json is written by the Pages
 * workflow on every deploy, star and every 6 hours. Locally it does not exist,
 * so the counter simply stays hidden.
 */
export async function showStarCount(): Promise<void> {
  try {
    const res = await fetch('stars.json', { cache: 'no-cache' });
    if (!res.ok) return;
    const { stars } = (await res.json()) as { stars?: unknown };
    if (typeof stars !== 'number') return;
    const el = $('#star-count');
    el.textContent = compact(stars);
    el.hidden = false;
  } catch { /* missing file or offline */ }
}
