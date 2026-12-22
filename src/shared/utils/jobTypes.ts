// src/shared/utils/jobTypes.ts
// ============================================================================
// TIPOS DE TRABAJO (Settings → Job Type, colección settings_job_types).
//
// Son las pestañas de arriba de Houses y los botones "Service Type" del
// formulario de la casa. Antes eran tres valores fijos en el código; desde
// 12/2026 salen de un catálogo que se administra en Settings (pedido de Omar).
//
// TIPOS DE SISTEMA: Carpet, Normal y Cavalry existen SIEMPRE, estén o no en
// Firestore, porque hay reglas que dependen de ellos (QC de Carpet, tablero y
// clientes de Cavalry, y "Normal" como tipo de toda casa vieja sin tipo). Su id
// es su nombre de siempre: es el valor que ya guardan las casas en
// `serviceTypes`, así que no hay nada que migrar. Se les puede cambiar el
// nombre, el color y la descripción (eso crea su documento con ese id), pero no
// borrarlos. El nombre es solo la etiqueta que se muestra: las reglas van
// siempre por el id, así que renombrar "Carpet" no rompe su QC.
//
// Un tipo nuevo tiene id automático de Firestore, y las casas guardan ese id:
// renombrarlo no rompe nada.
// ============================================================================
import type { JobType } from '../../types/index';

export const CARPET_JOB_TYPE_ID = 'Carpet';
export const NORMAL_JOB_TYPE_ID = 'Normal';
export const CAVALRY_JOB_TYPE_ID = 'Cavalry';
/** Pestaña "All" (todas las casas): no es un Job Type del catálogo ni se guarda en ninguna casa. */
export const ALL_JOB_TYPES_TAB_ID = '__all__';

/** Color de un tipo sin color guardado (el azul de las pestañas de siempre). */
export const DEFAULT_JOB_TYPE_COLOR = '#1d4ed8';

/** Tipos de sistema, en el orden en que salen: primero estos, luego los nuevos. */
export const SYSTEM_JOB_TYPES: readonly JobType[] = [
  { color: DEFAULT_JOB_TYPE_COLOR, description: 'Regular cleaning jobs.', id: NORMAL_JOB_TYPE_ID, name: 'Normal' },
  { color: '#7c3aed', description: 'Jobs for Cavalry customers. Uses the Cavalry status board.', id: CAVALRY_JOB_TYPE_ID, name: 'Cavalry' },
  { color: '#d97706', description: 'Carpet cleaning jobs. Uses the Carpet Quality Check checklist.', id: CARPET_JOB_TYPE_ID, name: 'Carpet' },
];

export const isSystemJobType = (jobTypeId: string): boolean =>
  SYSTEM_JOB_TYPES.some((systemType) => systemType.id === jobTypeId);

/**
 * Lista completa de tipos de trabajo: los de sistema (con el nombre, el color y
 * la descripción guardados, si los cambiaron) y después los creados en Settings,
 * por nombre. `catalog` = documentos de settings_job_types.
 */
export const resolveJobTypes = (catalog: readonly JobType[]): JobType[] => {
  const savedById = new Map(catalog.map((jobType) => [jobType.id, jobType]));
  const systemTypes = SYSTEM_JOB_TYPES.map((systemType) => {
    const saved = savedById.get(systemType.id);
    return {
      ...systemType,
      name: String(saved?.name ?? '').trim() || systemType.name,
      color: saved?.color || systemType.color,
      description: saved?.description ?? systemType.description,
    };
  });
  const customTypes = catalog
    .filter((jobType) => !isSystemJobType(jobType.id) && String(jobType.name ?? '').trim() !== '')
    .sort((firstType, secondType) => firstType.name.localeCompare(secondType.name));
  return [...systemTypes, ...customTypes];
};

/** Nombre de un tipo para mostrar; un id que ya no existe en el catálogo sale tal cual. */
export const jobTypeName = (jobTypeId: string, jobTypes: readonly JobType[]): string =>
  jobTypes.find((jobType) => jobType.id === jobTypeId)?.name ?? jobTypeId;

export const jobTypeColor = (jobType: Pick<JobType, 'color'>): string => jobType.color || DEFAULT_JOB_TYPE_COLOR;
