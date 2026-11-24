import { $ } from './core/dom.js';
import { loadLang, applyTranslations, toggleLang, lang } from './core/i18n.js';
import { initTheme } from './core/theme.js';
import { startRouter } from './core/router.js';
import { showStarCount } from './core/github.js';
import { renderTaskList } from './home/task-list.js';

await loadLang();
applyTranslations();
document.documentElement.classList.remove('i18n-pending');

const langBtn = $('#lang');
langBtn.textContent = lang() === 'pl' ? 'EN' : 'PL';
langBtn.addEventListener('click', toggleLang);

initTheme();
renderTaskList();
startRouter();
showStarCount();
