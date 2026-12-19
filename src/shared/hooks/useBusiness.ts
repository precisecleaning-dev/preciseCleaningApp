import { useSyncExternalStore } from 'react';
import { statusBusinessOfJobType, type BusinessName } from '../utils/businesses';
import { NORMAL_JOB_TYPE_ID } from '../utils/jobTypes';

// El Job Type elegido en las pestañas de arriba (Normal, Cavalry, Carpet y los
// creados en Settings → Job Type): uno solo para toda la app y recordado en
// este navegador. Se guarda su id; si ese tipo se borró del catálogo, quien
// pinta las pestañas vuelve a Normal (useJobTypeTab no conoce el catálogo).
const STORAGE_KEY = 'pc.business';

function readSaved(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || NORMAL_JOB_TYPE_ID;
  } catch {
    return NORMAL_JOB_TYPE_ID;
  }
}

let current: string = readSaved();
const listeners = new Set<() => void>();

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
};
const getCurrent = () => current;

/** Id del Job Type de la pestaña elegida. */
export function useJobTypeTab(): string {
  return useSyncExternalStore(subscribe, getCurrent);
}

/** Empresa (Normal / Cavalry) cuyos status usa la pestaña elegida. */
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
