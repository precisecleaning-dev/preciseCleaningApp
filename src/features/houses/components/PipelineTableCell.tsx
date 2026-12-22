// Celda de la vista Table del Pipeline: pinta el dato de una columna con los
// colores del catálogo (Job Type, status, equipo y prioridad). Presentacional.
import type { CSSProperties, MouseEvent as ReactMouseEvent } from 'react';
import type { JobType, PipelineTableColumnId, Property } from '../../../types/index';
import { formatDate } from '../../../utils/dateFormat';
import { jobTypeColor } from '../../../shared/utils/jobTypes';

/** Datos de una fila ya resueltos contra los catálogos. */
export interface PipelineTableRow {
  property: Property;
  jobTypes: JobType[];
  clientName: string;
  statusName: string;
  statusColor: string;
  teamName: string;
  teamColor: string;
  priorityName: string;
  priorityColor: string;
  serviceName: string;
}

interface PipelineTableCellProps {
  columnId: PipelineTableColumnId;
  row: PipelineTableRow;
  canChangeStatus: boolean;
  onRequestStatusChange: (property: Property) => void;
}

const EMPTY_VALUE = '—';

const PipelineTableCell = ({ columnId, row, canChangeStatus, onRequestStatusChange }: PipelineTableCellProps) => {
  const { property } = row;

  // El clic en el status cambia el status; no debe abrir el detalle de la casa.
  const handleRequestStatusChange = (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onRequestStatusChange(property);
  };

  switch (columnId) {
    case 'jobType':
      return (
        <span className="pb-job-tags">
          {row.jobTypes.map((jobType) => (
            <span key={jobType.id} className="pb-job-tag" style={{ '--job-color': jobTypeColor(jobType) } as CSSProperties}>
              {jobType.name}
            </span>
          ))}
        </span>
      );
    case 'client':
      return <span className="ptb-strong">{row.clientName}</span>;
    case 'address':
      return <span>{property.address || EMPTY_VALUE}</span>;
    case 'status':
      return (
        <button
          type="button"
          className="ptb-status"
          style={{ '--ptb-color': row.statusColor } as CSSProperties}
          disabled={!canChangeStatus}
          title={canChangeStatus ? 'Change status' : undefined}
          onClick={handleRequestStatusChange}
        >
          <span className="ptb-dot" aria-hidden="true" />
          {row.statusName}
        </button>
      );
    case 'scheduleDate':
      return <span>{property.scheduleDate ? formatDate(property.scheduleDate) : 'No date'}</span>;
    case 'receiveDate':
      return <span>{property.receiveDate ? formatDate(property.receiveDate) : EMPTY_VALUE}</span>;
    case 'team':
      return (
        <span className="ptb-colored" style={{ '--ptb-color': row.teamColor } as CSSProperties}>
          <span className="ptb-dot" aria-hidden="true" />
          {row.teamName}
        </span>
      );
    case 'priority':
      return (
        <span className="ptb-colored" style={{ '--ptb-color': row.priorityColor } as CSSProperties}>
          <span className="ptb-dot" aria-hidden="true" />
          {row.priorityName}
        </span>
      );
    case 'service':
      return <span>{row.serviceName}</span>;
    case 'rooms':
      return <span>{property.rooms || EMPTY_VALUE}</span>;
    case 'bathrooms':
      return <span>{property.bathrooms || EMPTY_VALUE}</span>;
    case 'invoiceStatus':
      return <span>{property.invoiceStatus || EMPTY_VALUE}</span>;
    case 'note':
      // Nota general (no la del empleado): la de la app o la importada de AppSheet.
      return <span className="ptb-note">{property.note || property.generalNotes || EMPTY_VALUE}</span>;
    case 'officeNote':
      return <span className="ptb-note">{property.officeNote || EMPTY_VALUE}</span>;
    default:
      return null;
  }
};

export default PipelineTableCell;
