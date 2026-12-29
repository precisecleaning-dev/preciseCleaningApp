// src/features/quality-check/services/regularChecklist.ts
// ============================================================================
// Aplica el plan de "Restore regular checklist" (regularChecklistTemplate.ts ·
// planRegularChecklistRestore) en settings_places / settings_tasks, en un batch:
//   · crea las áreas y tareas de la plantilla que falten
//   · reactiva y reordena las tareas de la plantilla que ya existen
//   · archiva las tareas que sobran en esas áreas
//   · vuelve a marcar como Carpet las áreas de Carpet que quedaron como regulares
//   · si se pide, archiva las tareas de las demás áreas regulares
// Nada se borra: archivar conserva el nombre para los reportes viejos.
// ============================================================================
import { collection, doc } from 'firebase/firestore';
import { db } from '../../../config/firebase';
import { COLLECTIONS } from '../../../lib/firebase/collections';
import { commitOps, type BatchOp } from '../../../shared/data/batchWrites';
import type { RegularChecklistRestorePlan } from '../regularChecklistTemplate';
import type { Place, Task } from '../../../types/index';

const taskReference = (taskId: string) => doc(db, COLLECTIONS.tasks, taskId);

export const restoreRegularChecklist = async (
  plan: RegularChecklistRestorePlan, existingPlaces: readonly Place[], shouldClearOtherPlaces: boolean,
): Promise<void> => {
  const lastSortOrder = existingPlaces.reduce((highest, place) => Math.max(highest, place.sortOrder ?? -1), existingPlaces.length - 1);
  let createdAreaCount = 0;

  const operations: BatchOp[] = plan.areas.flatMap((area) => {
    const areaOperations: BatchOp[] = [];
    let placeId = area.existingPlace?.id;
    if (!placeId) {
      const placeReference = doc(collection(db, COLLECTIONS.places));
      const placeData: Omit<Place, 'id'> = { checklist: 'normal', name: area.areaName, sortOrder: lastSortOrder + 1 + createdAreaCount };
      createdAreaCount += 1;
      placeId = placeReference.id;
      areaOperations.push((batch) => batch.set(placeReference, placeData));
    }
    const areaPlaceId = placeId;
    area.tasksToCreate.forEach((taskToCreate) => {
      const taskData: Omit<Task, 'id'> = { archived: false, name: taskToCreate.name, placeId: areaPlaceId, sortOrder: taskToCreate.sortOrder };
      areaOperations.push((batch) => batch.set(doc(collection(db, COLLECTIONS.tasks)), taskData));
    });
    area.tasksToKeep.forEach(({ task, sortOrder }) => {
      areaOperations.push((batch) => batch.update(taskReference(task.id), { archived: false, sortOrder }));
    });
    area.tasksToArchive.forEach((task) => {
      areaOperations.push((batch) => batch.update(taskReference(task.id), { archived: true }));
    });
    return areaOperations;
  });

  plan.placesToMarkCarpet.forEach((place) => {
    operations.push((batch) => batch.update(doc(db, COLLECTIONS.places, place.id), { checklist: 'carpet' }));
  });
  if (shouldClearOtherPlaces) {
    plan.otherPlaces.forEach((otherPlace) => {
      otherPlace.activeTasks.forEach((task) => {
        operations.push((batch) => batch.update(taskReference(task.id), { archived: true }));
      });
    });
  }

  await commitOps(operations);
};
