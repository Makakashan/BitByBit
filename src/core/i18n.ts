// Texts live in i18n/<lang>.json. Elements get them through data attributes:
//   data-i18n="key"        -> innerHTML
//   data-i18n-title="key"  -> title
//   data-i18n-aria="key"   -> aria-label

type Lang = 'en' | 'pl';
type Vars = Record<string, string | number>;

const LANGS: readonly Lang[] = ['en', 'pl'];
const LOCALES: Record<Lang, string> = { en: 'en-US', pl: 'pl-PL' };
const STORAGE_KEY = 'bitbybit-lang';

let current: Lang = 'en';
let dict: Record<string, string> = {};

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (LANGS.includes(saved as Lang)) return saved as Lang;
  } catch { /* storage blocked */ }
  return navigator.language.toLowerCase().startsWith('pl') ? 'pl' : 'en';
}

export async function loadLang(): Promise<void> {
  current = initialLang();
  const res = await fetch(`i18n/${current}.json`);
  dict = await res.json();
  document.documentElement.lang = current;
}

export const lang = (): Lang => current;
export const locale = (): string => LOCALES[current];

/** Translation with {name} placeholders. Missing keys are returned as-is to make them easy to spot. */
export function t(key: string, vars?: Vars): string {
  const s = dict[key];
  if (s === undefined) return key;
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export function applyTranslations(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach(el => { el.innerHTML = t(el.dataset.i18n ?? ''); });
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle ?? ''); });
  root.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria ?? '')); });
  document.title = t('meta.title');
}

/** Switching language reloads the page: every widget re-renders with the new texts. */
export function toggleLang(): void {
  const next: Lang = current === 'pl' ? 'en' : 'pl';
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* storage blocked */ }
  location.reload();
}
