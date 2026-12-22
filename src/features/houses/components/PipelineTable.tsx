// Vista Table del Pipeline: los mismos trabajos del tablero en una tabla, con
// las columnas elegidas (y en el orden elegido) y los colores del catálogo. El
// borde izquierdo de cada fila es el color de su primer Job Type.
// Presentacional: recibe datos y callbacks por props (no toca Firebase).
import { useState, type CSSProperties } from 'react';
import type {
  JobType, PipelineTableColumnId, Priority, Property, Service, Status, Team,
} from '../../../types/index';
import { dateSortValue } from '../../../utils/dateFormat';
import { getRelationColor, getRelationName } from '../../../utils/relations';
import { jobTypeColor } from '../../../shared/utils/jobTypes';
import StatusChangeModal, { type StatusModalConfig } from '../../../components/StatusChangeModal';
import { pipelineTableColumnLabel } from '../pipelineTableColumns';
import PipelineTableCell, { type PipelineTableRow } from './PipelineTableCell';
import './PipelineTable.css';

interface PipelineTableProps {
  properties: Property[];
  /** Columnas visibles, en su orden. */
  columnIds: readonly PipelineTableColumnId[];
  statuses: Status[];
  teams: Team[];
  priorities: Priority[];
  services: Service[];
  getClientName: (idOrName?: string | null) => string;
  getPropertyJobTypes: (property: Property) => JobType[];
  onOpenPropertyDetail: (property: Property) => void;
  onStatusChange: (propertyId: string, statusId: string) => void;
  canChangeStatus: boolean;
  /** Las notas de oficina solo se muestran si el rol puede verlas. */
  isOfficeNoteVisible: boolean;
}

const DEFAULT_COLOR = '#64748b';

/** Más reciente primero: scheduleDate o, si no tiene, receiveDate (igual que el tablero). */
const compareByDateDescending = (firstProperty: Property, secondProperty: Property) =>
  dateSortValue(secondProperty.scheduleDate || secondProperty.receiveDate)
  - dateSortValue(firstProperty.scheduleDate || firstProperty.receiveDate);

const PipelineTable = ({
  properties, columnIds, statuses, teams, priorities, services, getClientName, getPropertyJobTypes,
  onOpenPropertyDetail, onStatusChange, canChangeStatus, isOfficeNoteVisible,
}: PipelineTableProps) => {
  // Modal central de cambio de status (null = cerrado), el mismo del tablero.
  const [statusModalConfig, setStatusModalConfig] = useState<StatusModalConfig | null>(null);

  const visibleColumnIds = columnIds.filter((columnId) => columnId !== 'officeNote' || isOfficeNoteVisible);

  const rows: PipelineTableRow[] = [...properties].sort(compareByDateDescending).map((property) => ({
    property,
    jobTypes: getPropertyJobTypes(property),
    clientName: getClientName(property.client),
    statusName: getRelationName(statuses, property.statusId, 'Unassigned'),
    statusColor: getRelationColor(statuses, property.statusId) ?? DEFAULT_COLOR,
    teamName: getRelationName(teams, property.teamId, 'Unassigned'),
    teamColor: getRelationColor(teams, property.teamId) ?? DEFAULT_COLOR,
    priorityName: getRelationName(priorities, property.priorityId, '—'),
    priorityColor: getRelationColor(priorities, property.priorityId) ?? DEFAULT_COLOR,
    serviceName: getRelationName(services, property.serviceId, '—'),
  }));

  const handleRequestStatusChange = (property: Property) => setStatusModalConfig({
    currentId: property.statusId,
    onSelect: (statusId) => onStatusChange(property.id, statusId),
    title: getClientName(property.client),
    subtitle: property.address,
  });
  const handleCloseStatusModal = () => setStatusModalConfig(null);

  if (rows.length === 0) return <p className="hv-board-empty">No jobs to show.</p>;

  return (
    <div className="ptb-wrap">
      <table className="ptb-table">
        <thead>
          <tr>
            {visibleColumnIds.map((columnId) => (
              <th key={columnId} className="ptb-th">{pipelineTableColumnLabel(columnId)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.property.id}
              className={`ptb-row${row.jobTypes.length > 0 ? ' has-job-type' : ''}`}
              style={row.jobTypes.length > 0 ? ({ '--job-color': jobTypeColor(row.jobTypes[0]) } as CSSProperties) : undefined}
              onClick={() => onOpenPropertyDetail(row.property)}
            >
              {visibleColumnIds.map((columnId) => (
                <td key={columnId} className={`ptb-td col-${columnId}`} data-label={pipelineTableColumnLabel(columnId)}>
                  <PipelineTableCell
                    columnId={columnId}
                    row={row}
                    canChangeStatus={canChangeStatus}
                    onRequestStatusChange={handleRequestStatusChange}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {statusModalConfig && (
        <StatusChangeModal config={statusModalConfig} statuses={statuses} onClose={handleCloseStatusModal} />
      )}
    </div>
  );
};

export default PipelineTable;
