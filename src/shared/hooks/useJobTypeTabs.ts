// src/shared/hooks/useJobTypeTabs.ts
// Lo que necesita una pantalla que se divide por Job Type (Pipeline, Quality
// Check): la lista de tipos del catálogo para pintar las pestañas y el tipo
// elegido. La pestaña guardada puede ser de un tipo que ya se borró del
// catálogo: en ese caso vuelve a Normal.
import { useLiveData } from '../data/liveCollections';
import { NORMAL_JOB_TYPE_ID, resolveJobTypes } from '../utils/jobTypes';
import { useJobTypeTab } from './useBusiness';
import type { JobType } from '../../types/index';

interface JobTypeTabs {
  jobTypes: JobType[];
  /** Id del Job Type de la pestaña elegida (siempre uno del catálogo). */
  jobTypeTab: string;
}

export const useJobTypeTabs = (): JobTypeTabs => {
  const jobTypes = resolveJobTypes(useLiveData('jobTypes'));
  const savedJobTypeTab = useJobTypeTab();
  const jobTypeTab = jobTypes.some((jobType) => jobType.id === savedJobTypeTab) ? savedJobTypeTab : NORMAL_JOB_TYPE_ID;
  return { jobTypes, jobTypeTab };
};
