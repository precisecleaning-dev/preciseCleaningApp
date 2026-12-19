// src/shared/components/BusinessTabs.tsx
// Pestañas de arriba: primero "All" (todas las casas) y luego una por Job Type
// del catálogo (Settings → Job Type), con su color. La pestaña elegida es una
// sola para toda la app (useJobTypeTab): cambiarla aquí la cambia en las demás
// pantallas. Con conteos, un Job Type en 0 no se pinta (salvo que sea el
// elegido: si no, la persona quedaría en una pestaña que no ve).
import type { CSSProperties } from 'react';
import type { JobType } from '../../types/index';
import { setJobTypeTab } from '../hooks/useBusiness';
import { ALL_JOB_TYPES_TAB_ID, jobTypeColor } from '../utils/jobTypes';
import './BusinessTabs.css';

interface BusinessTabsProps {
  jobTypes: readonly JobType[];
  /** Id del Job Type elegido, o ALL_JOB_TYPES_TAB_ID para "All". */
  selectedJobTypeId: string;
  /** Elementos de cada Job Type en la pantalla (por id); sin conteo si no se pasa. */
  counts?: Record<string, number>;
  /** Total de la pestaña "All" (una casa con varios tipos cuenta una vez). */
  allCount?: number;
}

export default function BusinessTabs({ jobTypes, selectedJobTypeId, counts, allCount }: BusinessTabsProps) {
  const isAllSelected = selectedJobTypeId === ALL_JOB_TYPES_TAB_ID;
  const visibleJobTypes = counts
    ? jobTypes.filter((jobType) => (counts[jobType.id] ?? 0) > 0 || jobType.id === selectedJobTypeId)
    : jobTypes;

  const handleSelectAll = () => setJobTypeTab(ALL_JOB_TYPES_TAB_ID);

  return (
    <div className="biz-tabs" role="tablist" aria-label="Job type">
      <button
        type="button"
        role="tab"
        aria-selected={isAllSelected}
        className={`biz-tab${isAllSelected ? ' active' : ''}`}
        onClick={handleSelectAll}
      >
        All
        {counts && allCount !== undefined && <span className="biz-tab-count">{allCount}</span>}
      </button>
      {visibleJobTypes.map((jobType) => {
        const isSelected = jobType.id === selectedJobTypeId;
        return (
          <button
            key={jobType.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            className={`biz-tab${isSelected ? ' active' : ''}`}
            style={{ '--biz-color': jobTypeColor(jobType) } as CSSProperties}
            title={jobType.description || undefined}
            onClick={() => setJobTypeTab(jobType.id)}
          >
            <span className="biz-tab-dot" aria-hidden="true" />
            {jobType.name}
            {counts && <span className="biz-tab-count">{counts[jobType.id] ?? 0}</span>}
          </button>
        );
      })}
    </div>
  );
}
