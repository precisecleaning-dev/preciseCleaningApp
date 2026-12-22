// Sección de un Job Type en la vista Board del Pipeline: encabezado con su
// color, su propio filtro de status y sus trabajos en columnas por status (el
// mismo tablero del Pipeline). El filtro es de la sección: no toca a las demás.
import { useState, type CSSProperties } from 'react';
import type { JobType, Priority, Property, Status, Team } from '../../../types/index';
import { jobTypeColor } from '../../../shared/utils/jobTypes';
import { matchesRelation } from '../../../utils/relations';
import PipelineBoardView from '../../../components/PipelineBoardView';
import PipelineStatusFilter from './PipelineStatusFilter';
import './PipelineJobTypeSection.css';

interface PipelineJobTypeSectionProps {
  jobType: JobType;
  /** Trabajos de este Job Type (ya con los filtros de la pantalla). */
  properties: Property[];
  /** Status de este Job Type que el rol puede ver, en su orden. */
  statuses: Status[];
  teams: Team[];
  priorities: Priority[];
  getClientName: (idOrName?: string | null) => string;
  getPropertyJobTypes: (property: Property) => JobType[];
  onOpenPropertyDetail: (property: Property) => void;
  onStatusChange: (propertyId: string, statusId: string) => void;
  canChangeStatus: boolean;
  isOfficeNoteVisible: boolean;
}

const PipelineJobTypeSection = ({
  jobType, properties, statuses, teams, priorities, getClientName, getPropertyJobTypes,
  onOpenPropertyDetail, onStatusChange, canChangeStatus, isOfficeNoteVisible,
}: PipelineJobTypeSectionProps) => {
  const [selectedStatusId, setSelectedStatusId] = useState<string | null>(null);
  // El status elegido puede dejar de existir en este tipo (lo quitaron en Settings): vuelve a "All".
  const selectedStatus = statuses.find((status) => status.id === selectedStatusId) ?? null;

  // Solo los trabajos que caen en una columna de este tipo: son los que se ven y los que se cuentan.
  const sectionProperties = properties.filter((property) => statuses.some((status) => matchesRelation(status, property.statusId)));
  const visibleProperties = selectedStatus
    ? sectionProperties.filter((property) => matchesRelation(selectedStatus, property.statusId))
    : sectionProperties;
  const visibleStatuses = selectedStatus ? [selectedStatus] : statuses;

  const getStatusCount = (status: Status) =>
    sectionProperties.filter((property) => matchesRelation(status, property.statusId)).length;
  const handleSelectStatus = (status: Status | null) => setSelectedStatusId(status ? status.id : null);

  return (
    <section className="pjs-section" style={{ '--pjs-color': jobTypeColor(jobType) } as CSSProperties} aria-label={jobType.name}>
      <header className="pjs-header">
        <span className="pjs-dot" aria-hidden="true" />
        <h2 className="pjs-title">{jobType.name}</h2>
        <span className="pjs-count">{sectionProperties.length}</span>
        {jobType.description && <span className="pjs-description">{jobType.description}</span>}
      </header>
      <PipelineStatusFilter
        statuses={statuses}
        selectedStatusId={selectedStatus?.id ?? null}
        getStatusCount={getStatusCount}
        onSelectStatus={handleSelectStatus}
      />
      <div className="pjs-board">
        <PipelineBoardView
          properties={visibleProperties}
          statuses={visibleStatuses}
          teams={teams}
          priorities={priorities}
          getClientName={getClientName}
          getPropertyJobTypes={getPropertyJobTypes}
          onOpenPropertyDetail={onOpenPropertyDetail}
          onStatusChange={onStatusChange}
          canChangeStatus={canChangeStatus}
          isOfficeNoteVisible={isOfficeNoteVisible}
        />
      </div>
    </section>
  );
};

export default PipelineJobTypeSection;
