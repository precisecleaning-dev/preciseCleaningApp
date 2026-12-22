// src/features/quality-check/qcForm.ts
// ============================================================================
// ⭐ Datos del panel de Quality Check (diseño nuevo, 10/2026).
//
// El checklist sigue saliendo de las áreas y tareas de Settings y se guarda en
// `qcData[placeId].tasks[taskId] = 'Yes' | 'No'` (Pass = Yes, Fail = No), igual
// que antes: el % (computeQCScore), el PDF y los reportes viejos no cambian.
// Cada área tiene su nota (`qcData[placeId].notes`, campo al final del área);
// marcar Fail le agrega la línea "Fail <tarea>" en el momento.
//
// Lo que el diseño agrega sin área propia se guarda en dos "áreas" internas de
// `qcData`, para reutilizar la subida de fotos, la cola sin conexión y el
// editor de fotos que ya funcionan por área:
//   · GENERAL_SLOT  → fotos de la inspección. Sale en el PDF como el área
//                     "General" (con la "Notes for the team" de los reportes
//                     viejos, de antes de las notas por área).
//   · OFFICE_SLOT   → "Photos for office" (solo oficina, nunca en el PDF).
// Los demás campos van en el documento de `quality_checks` (QcExtras).
// ============================================================================
import type { HouseServiceType, Place, QcChecklistType, QcFormData } from '../../types/index';
import { placeChecklistType } from '../../utils/qcCatalog';

export const GENERAL_SLOT = '__general';
export const OFFICE_SLOT = '__office';
export const GENERAL_SLOT_NAME = 'General';
export const OFFICE_SLOT_NAME = 'Office';

export type QcOutcome = 'invoice' | 'recall';

/** Campos del panel que se guardan en el documento del QC. */
export interface QcExtras {
  inspectorId: string;
  inspectorName: string;
  /** Fecha de la inspección, AAAA-MM-DD (se muestra MM/DD/AAAA). */
  date: string;
  /** "Notes for client" — solo oficina; va en el email al property manager. */
  clientNotes: string;
  /** Abrir el email al property manager al guardar. */
  notifyManager: boolean;
  /** Resultado elegido; null = solo guardar avance. */
  outcome: QcOutcome | null;
  /** Con RECALL: la casa pasa a Recall (re-clean) y la factura queda retenida. */
  reclean: boolean;
}

/** Una tarea de un área del checklist. */
export interface QcSectionTask {
  id: string;
  name: string;
  /** Qué se revisa; sale bajo el nombre. '' o sin valor = no se muestra. */
  description?: string;
}

/** Un área del checklist (Porch, Rooms…) con sus tareas activas. */
export interface QcSection {
  id: string;
  name: string;
  tasks: QcSectionTask[];
  /** Sus tareas se pueden marcar N/A (checklist de Carpet). */
  allowsNotApplicable?: boolean;
}

/** Respuesta de una tarea: Pass = 'Yes', Fail = 'No' y, en el checklist de
 *  Carpet, 'N/A' (no aplica: no cuenta para el puntaje). */
export type QcAnswer = 'Yes' | 'No' | 'N/A';
export const NOT_APPLICABLE_ANSWER: QcAnswer = 'N/A';

/** Checklists que se ofrecen en una casa según su Service Type. El normal (de
 *  limpieza) se ofrece SIEMPRE; el de Carpet, además, si la casa tiene "Carpet".
 *  Con los dos, el inspector elige: una casa marcada solo como Carpet también
 *  puede necesitar el QC de limpieza. El primero de la lista es el que sale
 *  elegido: Carpet si es el único tipo de la casa, el normal en los demás casos.
 *  `availableTypes` = los que tienen áreas con tareas: un checklist sin cargar
 *  no se ofrece (queda el normal). */
export function checklistTypesForHouse(
  serviceTypes: readonly HouseServiceType[] | undefined,
  availableTypes: ReadonlySet<QcChecklistType>,
): QcChecklistType[] {
  const houseTypes = serviceTypes ?? [];
  const wantsCarpet = houseTypes.includes('Carpet') && availableTypes.has('carpet');
  if (!wantsCarpet) return ['normal'];
  if (!availableTypes.has('normal')) return ['carpet'];
  const isCarpetOnly = houseTypes.every((serviceType) => serviceType === 'Carpet');
  return isCarpetOnly ? ['carpet', 'normal'] : ['normal', 'carpet'];
}

/** Checklist de un QC que se reabre: el guardado; si es de antes de que se
 *  guardara, el de Carpet solo si tiene respuestas en un área de Carpet. */
export function checklistTypeOfSavedQc(
  savedType: QcChecklistType | undefined, qcData: QcFormData, places: readonly Place[],
): QcChecklistType {
  if (savedType) return savedType;
  const hasCarpetAnswers = places.some((place) =>
    placeChecklistType(place) === 'carpet' && Object.keys(qcData[place.id]?.tasks ?? {}).length > 0);
  return hasCarpetAnswers ? 'carpet' : 'normal';
}

/** Línea que marcar Fail agrega a la nota del área: "Fail Baseboards". */
export const failNoteLine = (taskName: string): string => `Fail ${taskName}`;

/** Antes las tareas en "No" se anotaban AL GUARDAR en una sola línea con este
 *  prefijo. Al abrir un QC viejo se cambia por líneas "Fail <tarea>". */
const LEGACY_FAILED_TASKS_PREFIX = '⚠ Marcado "No": ';

const toNoteLines = (notes: string): string[] => (notes ? notes.split('\n') : []);

/** Nota del área cuando una tarea pasa a Fail (agrega su línea al final, si no
 *  estaba) o deja de estarlo (quita esa línea; lo escrito a mano no se toca).
 *  La línea se reconoce por el NOMBRE de la tarea: si un área tiene dos tareas
 *  con el mismo nombre (posible con "Edit checklist") y las dos fallan, comparten
 *  una sola línea, y al desmarcar una se borra aunque la otra siga en Fail. */
export function syncFailNoteLine(notes: string, taskName: string, isFailed: boolean): string {
  const failLine = failNoteLine(taskName);
  const noteLines = toNoteLines(notes);
  if (isFailed) {
    return noteLines.includes(failLine) ? notes : [...noteLines, failLine].join('\n');
  }
  const failLineIndex = noteLines.indexOf(failLine);
  if (failLineIndex === -1) return notes;
  return noteLines.filter((_noteLine, lineIndex) => lineIndex !== failLineIndex).join('\n');
}

/** Nota de un área al abrir un QC: sin la línea vieja "⚠ Marcado "No": …" y
 *  con una línea "Fail <tarea>" por cada tarea en Fail que no la tenga. */
export function withFailNoteLines(notes: string, failedTaskNames: string[]): string {
  const notesWithoutLegacyLine = toNoteLines(notes)
    .filter((noteLine) => !noteLine.startsWith(LEGACY_FAILED_TASKS_PREFIX))
    .join('\n');
  return failedTaskNames.reduce(
    (currentNotes, failedTaskName) => syncFailNoteLine(currentNotes, failedTaskName, true),
    notesWithoutLegacyLine,
  );
}

/** Tareas en Fail de un área, en el orden del checklist: el de `taskNameById`,
 *  que sale del catálogo de tareas (las mismas que arman las áreas del panel).
 *  Así las líneas "Fail …" que se agregan al abrir un QC viejo no quedan en el
 *  orden en que se guardaron las respuestas. */
export const getFailedTaskNames = (
  placeAnswers: Record<string, string>,
  taskNameById: ReadonlyMap<string, string>,
): string[] => [...taskNameById]
  .filter(([taskId]) => placeAnswers[taskId] === 'No')
  .map(([, taskName]) => taskName);

/** qcData de un QC que se abre: la nota de cada área con sus líneas
 *  "Fail <tarea>" (withFailNoteLines). Las áreas sin tareas no cambian. */
export function qcDataWithFailNotes(qcData: QcFormData, taskNameById: ReadonlyMap<string, string>): QcFormData {
  return Object.fromEntries(Object.entries(qcData).map(([placeId, placeData]) => {
    const placeAnswers: Record<string, string> | undefined = placeData?.tasks;
    if (!placeAnswers) return [placeId, placeData];
    const failedTaskNames = getFailedTaskNames(placeAnswers, taskNameById);
    return [placeId, { ...placeData, notes: withFailNoteLines(String(placeData.notes ?? ''), failedTaskNames) }];
  }));
}

/** Conteo del checklist: aprobadas, falladas, respondidas (Pass + Fail), las
 *  marcadas N/A y el total de tareas que SÍ aplican (sin las N/A). */
export function checklistTotals(sections: QcSection[], answers: Record<string, Record<string, string> | undefined>) {
  let passed = 0, failed = 0, notApplicable = 0, taskCount = 0;
  const failedNames: string[] = [];
  sections.forEach((s) => {
    s.tasks.forEach((t) => {
      taskCount++;
      const v = answers[s.id]?.[t.id];
      if (v === 'Yes') passed++;
      else if (v === 'No') { failed++; failedNames.push(t.name); }
      else if (v === NOT_APPLICABLE_ANSWER) notApplicable++;
    });
  });
  return { passed, failed, notApplicable, answered: passed + failed, total: taskCount - notApplicable, failedNames };
}
