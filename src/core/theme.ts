import { $ } from './dom.js';
import { redrawPlots } from './plot.js';

const STORAGE_KEY = 'bitbybit-theme';
const root = document.documentElement;

const isDark = (): boolean => (root.dataset.theme
  ? root.dataset.theme === 'dark'
  : !matchMedia('(prefers-color-scheme: light)').matches);

/** Canvas images that use theme colours listen to this event to repaint. */
function changed(): void {
  redrawPlots();
  document.dispatchEvent(new Event('themechange'));
}

export function initTheme(): void {
  // The saved theme is applied by an inline script in index.html before the first paint.
  $('#theme').addEventListener('click', () => {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    try { localStorage.setItem(STORAGE_KEY, root.dataset.theme); } catch { /* storage blocked */ }
    changed();
  });
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', changed);
}
