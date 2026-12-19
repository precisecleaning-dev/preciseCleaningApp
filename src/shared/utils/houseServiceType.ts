// src/shared/utils/houseServiceType.ts
// Tipos de servicio de una casa ("Service Type" del formulario, se pueden
// elegir varios) y las reglas que dependen de ellos. Los tipos salen del
// catálogo Job Type (shared/utils/jobTypes.ts); la casa guarda sus ids.
import type { HouseServiceType, JobType, Property } from '../../types/index';
import { CARPET_JOB_TYPE_ID, jobTypeName } from './jobTypes';

/**
 * La lista con `serviceType` agregado o quitado, en el orden del catálogo. Un
 * tipo marcado que ya no está en el catálogo (se borró) se conserva al final:
 * guardar la casa no debe quitarle un tipo que nadie tocó.
 */
export const toggleServiceType = (
  selectedTypes: readonly HouseServiceType[] | undefined,
  serviceType: HouseServiceType,
  jobTypes: readonly JobType[],
): HouseServiceType[] => {
  const currentTypes = selectedTypes ?? [];
  const nextTypes = currentTypes.includes(serviceType)
    ? currentTypes.filter((type) => type !== serviceType)
    : [...currentTypes, serviceType];
  const catalogIds = jobTypes.map((jobType) => jobType.id);
  return [
    ...catalogIds.filter((jobTypeId) => nextTypes.includes(jobTypeId)),
    ...nextTypes.filter((type) => !catalogIds.includes(type)),
  ];
};

/** "Carpet, Normal" para mostrar (nombres del catálogo); '' si no tiene ninguno. */
export const formatServiceTypes = (house: Pick<Property, 'serviceTypes'>, jobTypes: readonly JobType[]): string =>
  (house.serviceTypes ?? []).map((serviceType) => jobTypeName(serviceType, jobTypes)).join(', ');

export const isCarpetJob = (house: Pick<Property, 'serviceTypes'>): boolean =>
  house.serviceTypes?.includes(CARPET_JOB_TYPE_ID) ?? false;

/** ¿Algún servicio cobrado es de carpet ("Carpet Cleaning", "Carpet & Tile"…)? */
export const hasCarpetBilledService = (
  billedServices: readonly { serviceId: string }[],
  getServiceName: (serviceId: string) => string,
): boolean => billedServices.some((billedService) => /carpet/i.test(getServiceName(billedService.serviceId)));

/** Trabajo con Carpet sin ningún servicio cobrado de carpet: se avisa (no bloquea). */
export const isCarpetServiceMissing = (
  house: Pick<Property, 'serviceTypes'>,
  billedServices: readonly { serviceId: string }[],
  getServiceName: (serviceId: string) => string,
): boolean => isCarpetJob(house) && !hasCarpetBilledService(billedServices, getServiceName);
