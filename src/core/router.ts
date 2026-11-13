// Hash router: #start or #taskN. Each task module is imported and initialised once.
import { $$, find } from './dom.js';
import { t } from './i18n.js';
import { redrawPlots } from './plot.js';
import { TASKS, type Task } from '../tasks/index.js';

const started = new Set<string>();

function renderPagers(): void {
  const link = (tk: Task, back: boolean): string => {
    const label = `${tk.no}. ${t(`tabs.${tk.id}`)}`;
    return `<a href="#${tk.id}">${back ? '← ' + label : label + ' →'}</a>`;
  };
  TASKS.forEach((task, i) => {
    const pager = find(`#view-${task.id} .pager`);
    if (!pager) return;
    const prev = TASKS[i - 1], next = TASKS[i + 1];
    pager.innerHTML =
      (prev ? link(prev, true) : `<a href="#start">← ${t('pager.all')}</a>`) +
      (next ? link(next, false) : `<a href="#start">${t('pager.all')} →</a>`);
  });
}

function route(): void {
  let id = location.hash.slice(1);
  if (!find(`#view-${id}`)) id = 'start';
  $$('.view').forEach(v => v.classList.toggle('hidden-v', v.id !== `view-${id}`));
  // Task tabs are redundant on the start page, which lists the tasks itself.
  document.body.classList.toggle('on-start', id === 'start');
  $$<HTMLAnchorElement>('#tabs a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === `#${id}`));
  find(`#tabs a[href="#${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  window.scrollTo(0, 0);

  const task = TASKS.find(tk => tk.id === id);
  if (task && !started.has(id)) {
    started.add(id);
    task.load()
      .then(mod => mod.init())
      .then(redrawPlots)
      .catch(err => console.error(err));
  } else {
    requestAnimationFrame(redrawPlots);
  }
}

export function startRouter(): void {
  renderPagers();
  window.addEventListener('hashchange', route);
  route();
}
