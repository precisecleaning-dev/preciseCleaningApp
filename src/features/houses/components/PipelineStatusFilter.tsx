// Filtro de status del Pipeline: un botón "All" y uno por status, con su color
// del catálogo y cuántos trabajos tiene. Presentacional: quien lo usa guarda
// el status elegido (null = todos).
import type { CSSProperties } from 'react';
import type { Status } from '../../../types/index';
import './PipelineStatusFilter.css';

interface PipelineStatusFilterProps {
  statuses: readonly Status[];
  /** Id del status elegido; null = todos. */
  selectedStatusId: string | null;
  getStatusCount: (status: Status) => number;
  /** Recibe el status tocado, o null al tocar "All". */
  onSelectStatus: (status: Status | null) => void;
}

const PipelineStatusFilter = ({ statuses, selectedStatusId, getStatusCount, onSelectStatus }: PipelineStatusFilterProps) => {
  const handleSelectAll = () => onSelectStatus(null);

  return (
    <div className="psf-bar" role="group" aria-label="Status filter">
      <button
        type="button"
        aria-pressed={selectedStatusId === null}
        className={`psf-chip${selectedStatusId === null ? ' active' : ''}`}
        onClick={handleSelectAll}
      >
        All
      </button>
      {statuses.map((status) => {
        const isSelected = status.id === selectedStatusId;
        return (
          <button
            key={status.id}
            type="button"
            aria-pressed={isSelected}
            className={`psf-chip${isSelected ? ' active' : ''}`}
            style={{ '--psf-color': status.color || '#64748b' } as CSSProperties}
            onClick={() => onSelectStatus(isSelected ? null : status)}
          >
            <span className="psf-chip-dot" aria-hidden="true" />
            {status.name}
            <span className="psf-chip-count">{getStatusCount(status)}</span>
          </button>
        );
      })}
    </div>
  );
};

export default PipelineStatusFilter;
