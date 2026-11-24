import { $ } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { TASKS } from '../tasks/index.js';

export function renderTaskList(): void {
  $('#task-list').innerHTML = TASKS.map(({ id, no }) => `
    <a class="trow" href="#${id}">
      <span class="trow-no">${String(no).padStart(2, '0')}</span>
      <div><h3>${t(`cards.${id}.title`)}</h3><p>${t(`cards.${id}.text`)}</p><span class="trow-ans">${t(`cards.${id}.answer`)}</span></div>
      <span class="trow-go" aria-hidden="true">→</span>
    </a>`).join('');
}
