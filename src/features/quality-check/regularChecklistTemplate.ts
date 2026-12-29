// src/features/quality-check/regularChecklistTemplate.ts
// ============================================================================
// Checklist REGULAR (limpieza) original de Quality Check: las 6 áreas y sus
// tareas tal como salían en los reportes de octubre 2026. Sirve para volver a
// dejar el catálogo "como antes" desde Settings → Places ("Restore regular
// checklist") cuando las áreas o tareas se desordenaron.
//
// Los nombres van EXACTOS, con sus erratas ("Cowebs", "Dishwashwer"): así se
// reutilizan las tareas que ya existen en vez de crear duplicadas.
//
// Aquí solo hay datos y el plan (funciones puras); lo escribe
// services/regularChecklist.ts.
// ============================================================================
import type { Place, Task } from '../../types/index';
import { placeChecklistType } from '../../utils/qcCatalog';
import { CARPET_CHECKLIST_TEMPLATE } from './carpetChecklistTemplate';

interface RegularChecklistAreaTemplate {
  name: string;
  tasks: string[];
}

export const REGULAR_CHECKLIST_TEMPLATE: readonly RegularChecklistAreaTemplate[] = [
  { name: 'Porch', tasks: ['Mop/Sweep/Remove any debris'] },
  { name: 'Garage', tasks: ['Sweep/Cowebs remove'] },
  {
    name: 'Bathrooms',
    tasks: [
      'Floors', 'Baseboards', 'Light Fixture/AC Fans', 'Closet', 'Remove Cowebs', 'Mirror', 'Toilet',
      'Cabinet/Drawers', 'Tub/Shower', 'Counter', 'Blinds',
    ],
  },
  {
    name: 'Kitchen/Dining Room',
    tasks: [
      'Doors/Walls', 'Blinds', 'Stove/Oven', 'Dishwashwer', 'Remove Cowebs/Light Fixture/AC Fans', 'Cabinets',
      'Baseboards', 'Sink Faucet', 'floor', 'Refrigerator', 'Interior windows. Window Sills/rails',
    ],
  },
  {
    name: 'Rooms',
    tasks: [
      'Remove Cowebs/Light Fixture/AC Fans', 'Blinds', 'Interior Windows/Windows/Sills/Rails', 'Doors/Walls',
      'Closet', 'Floors', 'Baseboards',
    ],
  },
  {
    name: 'Exterior & Porch',
    tasks: ['Front entryway and porch swept', 'Patio, balcony, or deck swept', 'Accessible exterior light fixtures wiped'],
  },
];

const nameKey = (name: string): string => name.trim().toLowerCase();

/** Lo que hay que hacer con un área de la plantilla. */
export interface RegularAreaPlan {
  areaName: string;
  /** Área que ya existe con ese nombre en el checklist regular; null = se crea. */
  existingPlace: Place | null;
  /** Tareas de la plantilla que hay que crear, con su posición. */
  tasksToCreate: { name: string; sortOrder: number }[];
  /** Tareas que ya existen: se dejan activas y en su posición. */
  tasksToKeep: { task: Task; sortOrder: number }[];
  /** Tareas activas del área que no son de la plantilla: se archivan. */
  tasksToArchive: Task[];
}

export interface RegularChecklistRestorePlan {
  areas: RegularAreaPlan[];
  /** Áreas marcadas como regulares cuyo nombre es de la plantilla de Carpet
   *  (y no hay otra de Carpet con ese nombre): se vuelven a marcar como Carpet. */
  placesToMarkCarpet: Place[];
  /** Las demás áreas regulares con tareas activas que no son de la plantilla. */
  otherPlaces: { place: Place; activeTasks: Task[] }[];
}

/** Calcula, sin escribir nada, cómo dejar el checklist regular como la plantilla. */
export const planRegularChecklistRestore = (places: readonly Place[], tasks: readonly Task[]): RegularChecklistRestorePlan => {
  const regularPlaces = places.filter((place) => placeChecklistType(place) === 'normal');
  const templatePlaceIds = new Set<string>();

  const areas = REGULAR_CHECKLIST_TEMPLATE.map((area): RegularAreaPlan => {
    const existingPlace = regularPlaces.find((place) => nameKey(place.name) === nameKey(area.name)) ?? null;
    if (existingPlace) templatePlaceIds.add(existingPlace.id);
    const placeTasks = existingPlace ? tasks.filter((task) => task.placeId === existingPlace.id) : [];
    const keptTaskIds = new Set<string>();
    const tasksToCreate: RegularAreaPlan['tasksToCreate'] = [];
    const tasksToKeep: RegularAreaPlan['tasksToKeep'] = [];

    area.tasks.forEach((taskName, sortOrder) => {
      const sameNameTasks = placeTasks.filter((task) => nameKey(task.name) === nameKey(taskName) && !keptTaskIds.has(task.id));
      // Se prefiere la que sigue activa; si solo hay una archivada, se reactiva.
      const taskToKeep = sameNameTasks.find((task) => !task.archived) ?? sameNameTasks[0];
      if (taskToKeep) {
        keptTaskIds.add(taskToKeep.id);
        tasksToKeep.push({ task: taskToKeep, sortOrder });
      } else {
        tasksToCreate.push({ name: taskName, sortOrder });
      }
    });

    return {
      areaName: area.name,
      existingPlace,
      tasksToCreate,
      tasksToKeep,
      tasksToArchive: placeTasks.filter((task) => !task.archived && !keptTaskIds.has(task.id)),
    };
  });

  const carpetTemplateNames = new Set(CARPET_CHECKLIST_TEMPLATE.map((area) => nameKey(area.name)));
  const carpetPlaceNames = new Set(places.filter((place) => placeChecklistType(place) === 'carpet').map((place) => nameKey(place.name)));
  const nonTemplatePlaces = regularPlaces.filter((place) => !templatePlaceIds.has(place.id));
  const isMisplacedCarpetPlace = (place: Place) =>
    carpetTemplateNames.has(nameKey(place.name)) && !carpetPlaceNames.has(nameKey(place.name));

  return {
    areas,
    placesToMarkCarpet: nonTemplatePlaces.filter(isMisplacedCarpetPlace),
    otherPlaces: nonTemplatePlaces
      .filter((place) => !isMisplacedCarpetPlace(place))
      .map((place) => ({ place, activeTasks: tasks.filter((task) => task.placeId === place.id && !task.archived) }))
      .filter((otherPlace) => otherPlace.activeTasks.length > 0),
  };
};
