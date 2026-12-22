import type { Customer, JobType, Property, Status } from '../../types/index';
import { CAVALRY_JOB_TYPE_ID, NORMAL_JOB_TYPE_ID } from './jobTypes';

/** Empresas que separan casas y status. Cavalry trabaja con sus propios clientes. */
export const BUSINESSES = ['Normal', 'Cavalry'] as const;
export type BusinessName = (typeof BUSINESSES)[number];

/** Tipo de cliente (Customers → Type) cuyas casas son de Cavalry. */
export const CAVALRY_CUSTOMER_TYPE = 'Cavalry';

/** Tipos de cliente de la empresa Normal. Cualquier tipo que no sea Cavalry
 *  también cuenta como Normal (p. ej. "Commercial", que se renombró a
 *  "Property manager" en 10/2026 y sigue en clientes viejos). */
export const NORMAL_CUSTOMER_TYPES = ['Private customer', 'Residential', 'Property manager'] as const;

/** Opciones de "Type" al crear o editar un cliente. */
export const CUSTOMER_TYPE_OPTIONS: readonly string[] = [...NORMAL_CUSTOMER_TYPES, CAVALRY_CUSTOMER_TYPE];

/**
 * Empresas de un status. Se guardan en `business` separadas por coma
 * ("Normal", "Cavalry" o "Normal, Cavalry"). Ese campo traía códigos de
 * AppSheet que nada usa: un status sin ninguna de las dos cuenta como Normal.
 */
export function statusBusinesses(business?: string): BusinessName[] {
  const parts = String(business || '').split(',').map((p) => p.trim().toLowerCase());
  const found = BUSINESSES.filter((b) => parts.includes(b.toLowerCase()));
  return found.length > 0 ? found : ['Normal'];
}

export const statusInBusiness = (status: Pick<Status, 'business'>, business: BusinessName): boolean =>
  statusBusinesses(status.business).includes(business);

/** Orden de un status en el tablero de una empresa: Cavalry tiene su propio Form Order; si no lo tiene, usa el de siempre. */
export function statusOrderIn(status: Pick<Status, 'order' | 'cavalryOrder'>, business: BusinessName): number {
  const own = business === 'Cavalry' ? status.cavalryOrder : undefined;
  return Number(own === undefined || own === null || own === '' ? status.order : own);
}

/** Status de una empresa, en el Form Order de esa empresa (tablero y formulario de la casa). */
export const statusesForBusiness = (statuses: Status[], business: BusinessName): Status[] =>
  statuses
    .filter((status) => statusInBusiness(status, business))
    .sort((firstStatus, secondStatus) => statusOrderIn(firstStatus, business) - statusOrderIn(secondStatus, business));

/**
 * Claves (id, id legacy y nombre, sin mayúsculas) de los clientes de Cavalry:
 * el `client` de una casa puede traer cualquiera de las tres. Si dos clientes
 * comparten una clave gana el primero, igual que al resolver el nombre
 * (customerNameIndex).
 */
export function cavalryClientKeys(customers: Customer[]): Set<string> {
  const owner = new Map<string, Customer>();
  for (const c of customers) {
    for (const k of [c.id, c.legacyId, c.name]) {
      const key = String(k || '').toLowerCase().trim();
      if (key && !owner.has(key)) owner.set(key, c);
    }
  }
  const keys = new Set<string>();
  owner.forEach((c, key) => {
    if (c.type === CAVALRY_CUSTOMER_TYPE) keys.add(key);
  });
  return keys;
}

export const houseBusiness = (house: Pick<Property, 'client'>, cavalryKeys: Set<string>): BusinessName =>
  cavalryKeys.has(String(house.client || '').toLowerCase().trim()) ? 'Cavalry' : 'Normal';

// ============================================================================
// JOB TYPES Y EMPRESAS (12/2026). Las pestañas de arriba de Houses son los Job
// Types del catálogo, y una casa aparece en las de SUS Service Types. La
// "empresa" (Normal / Cavalry) queda solo para los STATUS: Cavalry tiene su
// tablero y su orden, y todo otro tipo (Normal, Carpet y los nuevos) usa el de
// Normal. Facturación sigue yendo por el tipo del cliente (houseBusiness).
// ============================================================================

/**
 * Job Types de una casa (ids): sus Service Types. Una casa sin ninguno (todas
 * las de antes de que existiera el campo) cuenta como siempre: Cavalry si su
 * cliente es de Cavalry y Normal si no.
 */
export const houseJobTypeIds = (house: Pick<Property, 'client' | 'serviceTypes'>, cavalryKeys: Set<string>): string[] => {
  const serviceTypes = house.serviceTypes ?? [];
  if (serviceTypes.length > 0) return serviceTypes;
  return [houseBusiness(house, cavalryKeys) === 'Cavalry' ? CAVALRY_JOB_TYPE_ID : NORMAL_JOB_TYPE_ID];
};

/** Job Types de una casa ya resueltos contra el catálogo (para pintar su nombre
 *  y su color), en el orden del catálogo. Un tipo borrado del catálogo no sale. */
export const houseJobTypes = (
  house: Pick<Property, 'client' | 'serviceTypes'>, cavalryKeys: Set<string>, jobTypes: readonly JobType[],
): JobType[] => {
  const jobTypeIds = houseJobTypeIds(house, cavalryKeys);
  return jobTypes.filter((jobType) => jobTypeIds.includes(jobType.id));
};

/** Empresa cuyos status usa la pestaña de un Job Type: solo Cavalry tiene los suyos. */
export const statusBusinessOfJobType = (jobTypeId: string): BusinessName =>
  (jobTypeId === CAVALRY_JOB_TYPE_ID ? 'Cavalry' : 'Normal');

/** Empresa cuyos status ofrece el formulario de una casa: Cavalry si es uno de sus Job Types. */
export const houseStatusBusiness = (house: Pick<Property, 'client' | 'serviceTypes'>, cavalryKeys: Set<string>): BusinessName =>
  (houseJobTypeIds(house, cavalryKeys).includes(CAVALRY_JOB_TYPE_ID) ? 'Cavalry' : 'Normal');

// ============================================================================
// STATUS POR JOB TYPE (12/2026). Cada status elige en Settings → Status los Job
// Types en los que se usa. Se guardan sus ids en el mismo campo `business`,
// separados por coma: los ids de Normal y Cavalry son los valores de siempre
// ("Normal", "Cavalry"), así que no hay nada que migrar. Un Job Type sin
// ningún status marcado usa los de Normal.
// ============================================================================

/** Job Types (ids) de un status. Sin ninguno del catálogo (campo vacío o un
 *  código viejo de AppSheet) cuenta como Normal. */
export const statusJobTypeIds = (business: string | undefined, jobTypes: readonly JobType[]): string[] => {
  const savedIds = String(business || '').split(',').map((part) => part.trim().toLowerCase());
  const foundIds = jobTypes.map((jobType) => jobType.id).filter((jobTypeId) => savedIds.includes(jobTypeId.toLowerCase()));
  return foundIds.length > 0 ? foundIds : [NORMAL_JOB_TYPE_ID];
};

/**
 * Status de un Job Type, en su orden (Cavalry tiene su propio Form Order). Si
 * ese tipo no tiene ninguno marcado, los de Normal. Recibe TODOS los status:
 * filtrar antes por rol haría caer en los de Normal a quien no ve los propios.
 */
export const statusesForJobType = (statuses: readonly Status[], jobTypeId: string, jobTypes: readonly JobType[]): Status[] => {
  const statusesOf = (wantedJobTypeId: string) =>
    statuses.filter((status) => statusJobTypeIds(status.business, jobTypes).includes(wantedJobTypeId));
  const ownStatuses = statusesOf(jobTypeId);
  const jobTypeStatuses = ownStatuses.length > 0 ? ownStatuses : statusesOf(NORMAL_JOB_TYPE_ID);
  const orderBusiness = statusBusinessOfJobType(jobTypeId);
  return [...jobTypeStatuses].sort((firstStatus, secondStatus) =>
    statusOrderIn(firstStatus, orderBusiness) - statusOrderIn(secondStatus, orderBusiness));
};

/** Status de varios Job Types sin repetir: los del primero en su orden y
 *  después los que agregan los demás (pestaña "All", casa con varios tipos). */
export const statusesForJobTypes = (
  statuses: readonly Status[], jobTypeIds: readonly string[], jobTypes: readonly JobType[],
): Status[] => {
  const mergedStatuses: Status[] = [];
  jobTypeIds.forEach((jobTypeId) => {
    statusesForJobType(statuses, jobTypeId, jobTypes).forEach((status) => {
      if (!mergedStatuses.includes(status)) mergedStatuses.push(status);
    });
  });
  return mergedStatuses;
};

/** Status que ofrece el formulario de una casa: los de sus Job Types. Con
 *  Cavalry entre ellos van primero los de Cavalry, en su orden. */
export const statusesForHouse = (
  statuses: readonly Status[], house: Pick<Property, 'client' | 'serviceTypes'>, cavalryKeys: Set<string>, jobTypes: readonly JobType[],
): Status[] => {
  const houseTypeIds = houseJobTypeIds(house, cavalryKeys);
  const orderedTypeIds = houseTypeIds.includes(CAVALRY_JOB_TYPE_ID)
    ? [CAVALRY_JOB_TYPE_ID, ...houseTypeIds.filter((jobTypeId) => jobTypeId !== CAVALRY_JOB_TYPE_ID)]
    : houseTypeIds;
  return statusesForJobTypes(statuses, orderedTypeIds, jobTypes);
};

/** Nombre del status con el que nace una casa nueva ("Needs to be schedule", con o sin la "d" final). */
const NEW_HOUSE_STATUS_PATTERN = /^needs to be scheduled?$/i;

/**
 * Status inicial de una casa nueva (pedido de Omar, 12/2026): "Needs to be
 * schedule" de su empresa; si esa empresa no lo tiene, el primero de su lista.
 * Recibe los status de UNA empresa (`statusesForBusiness`).
 */
export const getNewHouseStatusId = (businessStatuses: readonly Status[]): string => {
  const needsScheduleStatus = businessStatuses.find((status) => NEW_HOUSE_STATUS_PATTERN.test(String(status.name ?? '').trim()));
  return needsScheduleStatus?.id ?? businessStatuses[0]?.id ?? '';
};
