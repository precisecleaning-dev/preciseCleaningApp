// src/shared/hooks/useJobTypeTabs.ts
// Lo que necesita una pantalla que se divide por Job Type (Pipeline, Quality
// Check): la lista de tipos del catálogo para pintar las pestañas y la pestaña
// elegida, que es "All" (todas las casas) o un Job Type. La pestaña guardada
// puede ser de un tipo que ya se borró del catálogo: en ese caso vuelve a "All".
import { useLiveData } from '../data/liveCollections';
import { ALL_JOB_TYPES_TAB_ID, resolveJobTypes } from '../utils/jobTypes';
import { useJobTypeTab } from './useBusiness';
import type { JobType } from '../../types/index';

interface JobTypeTabs {
  jobTypes: JobType[];
  /** Id de la pestaña elegida: un Job Type del catálogo o ALL_JOB_TYPES_TAB_ID. */
  jobTypeTab: string;
  /** La pestaña elegida es "All": no se filtra por Job Type. */
  isAllJobTypesTab: boolean;
}

export const useJobTypeTabs = (): JobTypeTabs => {
  const jobTypes = resolveJobTypes(useLiveData('jobTypes'));
  const savedJobTypeTab = useJobTypeTab();
  const jobTypeTab = jobTypes.some((jobType) => jobType.id === savedJobTypeTab) ? savedJobTypeTab : ALL_JOB_TYPES_TAB_ID;
  return { jobTypes, jobTypeTab, isAllJobTypesTab: jobTypeTab === ALL_JOB_TYPES_TAB_ID };
};
