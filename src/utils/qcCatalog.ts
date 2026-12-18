// src/utils/qcCatalog.ts
// ============================================================================
// Áreas y tareas del checklist (settings_places / settings_tasks) tal como las
// usan Quality Check y el checklist de Houses: orden manual de las áreas y
// tareas activas (las archivadas solo sirven para leer reportes viejos).
// ============================================================================
import type { Place, QcChecklistType, Task } from '../types/index';

/** Orden manual (`sortOrder`); las áreas sin orden van al final, por nombre. */
export const comparePlacesByOrder = (firstPlace: Place, secondPlace: Place): number => {
  const firstOrder = firstPlace.sortOrder ?? Number.MAX_SAFE_INTEGER;
  const secondOrder = secondPlace.sortOrder ?? Number.MAX_SAFE_INTEGER;
  return firstOrder - secondOrder || firstPlace.name.localeCompare(secondPlace.name);
};

/** Copia de las áreas en el orden del checklist. */
export const sortPlacesByOrder = (places: Place[]): Place[] => [...places].sort(comparePlacesByOrder);

/** Orden de las tareas dentro de un área: `sortOrder`; las que no tienen, al final por nombre. */
export const compareTasksByOrder = (
  firstTask: Pick<Task, 'name' | 'sortOrder'>, secondTask: Pick<Task, 'name' | 'sortOrder'>,
): number => {
  const firstOrder = firstTask.sortOrder ?? Number.MAX_SAFE_INTEGER;
  const secondOrder = secondTask.sortOrder ?? Number.MAX_SAFE_INTEGER;
  return firstOrder - secondOrder || firstTask.name.localeCompare(secondTask.name);
};

/** Checklist de un área: 'carpet' solo si lo dice; cualquier otra cosa es 'normal'. */
export const placeChecklistType = (place: Pick<Place, 'checklist'>): QcChecklistType =>
  (place.checklist === 'carpet' ? 'carpet' : 'normal');

/** Las áreas de un checklist (normal o Carpet), en el orden en que llegan. */
export const placesOfChecklist = (places: readonly Place[], checklistType: QcChecklistType): Place[] =>
  places.filter((place) => placeChecklistType(place) === checklistType);

export const QC_CHECKLIST_OPTIONS: ReadonlyArray<{ id: QcChecklistType; name: string }> = [
  { id: 'normal', name: 'Normal' },
  { id: 'carpet', name: 'Carpet' },
];

/** ¿La tarea sigue en el checklist? (no está archivada) */
export const isActiveTask = (task: Task): boolean => task.archived !== true;

// "Edit checklist" en Quality Check: ids para usePendingById mientras se guarda
// un cambio (los botones de ese elemento se deshabilitan hasta que termina).
/** Cambio de orden de las áreas: uno a la vez (el intercambio usa la lista completa). */
export const CHECKLIST_ORDER_PENDING_ID = 'checklist-order';
/** "+ Add task" de un área. Renombrar y quitar usan el id de la tarea. */
export const addTaskPendingId = (sectionId: string): string => `add-task:${sectionId}`;
