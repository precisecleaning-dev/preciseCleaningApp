import { useSyncExternalStore } from 'react';
import { statusBusinessOfJobType, type BusinessName } from '../utils/businesses';
import { ALL_JOB_TYPES_TAB_ID } from '../utils/jobTypes';

// La pestaña elegida arriba ("All" o un Job Type: Normal, Cavalry, Carpet y los
// creados en Settings → Job Type): una sola para toda la app y recordada en
// este navegador. Se guarda su id; sin nada guardado arranca en "All", y si ese
// tipo se borró del catálogo, quien pinta las pestañas vuelve a "All"
// (useJobTypeTab no conoce el catálogo).
const STORAGE_KEY = 'pc.business';

function readSaved(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || ALL_JOB_TYPES_TAB_ID;
  } catch {
    return ALL_JOB_TYPES_TAB_ID;
  }
}

let current: string = readSaved();
const listeners = new Set<() => void>();

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
};
const getCurrent = () => current;

/** Id de la pestaña elegida: un Job Type o ALL_JOB_TYPES_TAB_ID. */
export function useJobTypeTab(): string {
  return useSyncExternalStore(subscribe, getCurrent);
}

/** Empresa (Normal / Cavalry) cuyos status usa la pestaña elegida ("All" cuenta como Normal). */
export function useBusiness(): BusinessName {
  return statusBusinessOfJobType(useJobTypeTab());
}

export function setJobTypeTab(next: string): void {
  if (next === current) return;
  current = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // sin localStorage: se queda solo para esta sesión
  }
  listeners.forEach((notify) => notify());
}
