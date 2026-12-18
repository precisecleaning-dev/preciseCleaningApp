// src/features/quality-check/services/carpetChecklist.ts
// ============================================================================
// Carga el checklist de Carpet (carpetChecklistTemplate.ts) en el catálogo:
// crea en settings_places las áreas con `checklist: 'carpet'` y en
// settings_tasks sus tareas con descripción, todo en un batch.
//
// Se puede pulsar más de una vez sin duplicar: un área de Carpet que ya existe
// con ese nombre se deja como está (con las tareas que tenga). Las áreas nuevas
// van al FINAL del orden manual, después de las que ya hay.
// ============================================================================
import { collection, doc } from 'firebase/firestore';
import { db } from '../../../config/firebase';
import { COLLECTIONS } from '../../../lib/firebase/collections';
import { commitOps, type BatchOp } from '../../../shared/data/batchWrites';
import { placesOfChecklist } from '../../../utils/qcCatalog';
import { CARPET_CHECKLIST_TEMPLATE } from '../carpetChecklistTemplate';
import type { Place, Task } from '../../../types/index';

/** Lo que se creó al cargar el checklist de Carpet. */
export interface CarpetChecklistLoadResult {
  createdAreaCount: number;
  createdTaskCount: number;
}

const normalizeName = (name: string): string => name.trim().toLowerCase();

/** Crea las áreas de Carpet de la plantilla que falten, con sus tareas. */
export const loadCarpetChecklist = async (existingPlaces: readonly Place[]): Promise<CarpetChecklistLoadResult> => {
  const existingCarpetNames = new Set(placesOfChecklist(existingPlaces, 'carpet').map((place) => normalizeName(place.name)));
  const missingAreas = CARPET_CHECKLIST_TEMPLATE.filter((area) => !existingCarpetNames.has(normalizeName(area.name)));
  const lastSortOrder = existingPlaces.reduce((highest, place) => Math.max(highest, place.sortOrder ?? -1), existingPlaces.length - 1);

  const operations: BatchOp[] = missingAreas.flatMap((area, areaIndex) => {
    const placeReference = doc(collection(db, COLLECTIONS.places));
    const placeData: Omit<Place, 'id'> = { checklist: 'carpet', name: area.name, sortOrder: lastSortOrder + 1 + areaIndex };
    const taskOperations: BatchOp[] = area.tasks.map((taskTemplate, taskIndex) => {
      const taskData: Omit<Task, 'id'> = {
        archived: false,
        description: taskTemplate.description,
        name: taskTemplate.name,
        placeId: placeReference.id,
        sortOrder: taskIndex,
      };
      return (batch) => batch.set(doc(collection(db, COLLECTIONS.tasks)), taskData);
    });
    return [(batch) => batch.set(placeReference, placeData), ...taskOperations];
  });

  await commitOps(operations);
  return {
    createdAreaCount: missingAreas.length,
    createdTaskCount: missingAreas.reduce((taskCount, area) => taskCount + area.tasks.length, 0),
  };
};
