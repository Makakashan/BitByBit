// Task registry: order of the list, tabs and pager. Modules load on first visit.
export interface TaskModule {
  init(): Promise<void>;
}

export interface Task {
  id: string;
  no: number;
  load: () => Promise<TaskModule>;
}

export const TASKS: Task[] = [
  { id: 'task4', no: 4, load: () => import('./task04-otsu.js') },
  { id: 'task7', no: 7, load: () => import('./task07-equalization.js') },
  { id: 'task9', no: 9, load: () => import('./task09-colormap.js') },
  { id: 'task10', no: 10, load: () => import('./task10-shroud.js') },
  { id: 'task14', no: 14, load: () => import('./task14-edges.js') },
  { id: 'task17', no: 17, load: () => import('./task17-windowing.js') },
  { id: 'task19', no: 19, load: () => import('./task19-steganography.js') },
];
