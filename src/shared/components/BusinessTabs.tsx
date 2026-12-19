// src/shared/components/BusinessTabs.tsx
// Pestañas de arriba: una por Job Type del catálogo (Settings → Job Type), con
// su color. El tipo elegido es uno solo para toda la app (useJobTypeTab):
// cambiarlo aquí lo cambia en las demás pantallas.
import type { CSSProperties } from 'react';
import type { JobType } from '../../types/index';
import { setJobTypeTab } from '../hooks/useBusiness';
import { jobTypeColor } from '../utils/jobTypes';
import './BusinessTabs.css';

interface BusinessTabsProps {
  jobTypes: readonly JobType[];
  selectedJobTypeId: string;
  /** Elementos de cada Job Type en la pantalla (por id); sin conteo si no se pasa. */
  counts?: Record<string, number>;
}

export default function BusinessTabs({ jobTypes, selectedJobTypeId, counts }: BusinessTabsProps) {
  return (
    <div className="biz-tabs" role="tablist" aria-label="Job type">
      {jobTypes.map((jobType) => {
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
