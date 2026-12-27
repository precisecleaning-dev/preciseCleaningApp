// Fila de una propiedad en el Client Portal: dirección, servicio, fecha, barra
// de avance por etapas y etiqueta de estado. Presentacional.
import { Home } from 'lucide-react';
import type { ClientPortalJob } from '../../../types/index';
import './ClientPortalJobRow.css';

interface ClientPortalJobRowProps {
  job: ClientPortalJob;
  isSelected: boolean;
  onSelectJob: (job: ClientPortalJob) => void;
}

const ClientPortalJobRow = ({ job, isSelected, onSelectJob }: ClientPortalJobRowProps) => {
  const currentStepIndex = job.steps.indexOf(job.stage);
  const roomsText = job.house.rooms ? ` · ${job.house.rooms} bds` : '';

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      className={`cpr-row${isSelected ? ' selected' : ''}`}
      onClick={() => onSelectJob(job)}
    >
      <span className="cpr-icon" aria-hidden="true"><Home size={18} /></span>
      <span className="cpr-main">
        <span className="cpr-address">{job.house.address || 'No address'}</span>
        <span className="cpr-meta">{job.serviceLabel}{roomsText} · {job.whenLabel}</span>
        <span className="cpr-progress" aria-hidden="true">
          {job.steps.map((step, stepIndex) => {
            const isDone = stepIndex < currentStepIndex || job.stage === 'done';
            const isCurrent = stepIndex === currentStepIndex && job.stage !== 'done';
            return <span key={step} className={`cpr-segment${isDone ? ' done' : ''}${isCurrent ? ' current' : ''}`} />;
          })}
        </span>
      </span>
      <span className={`cpr-badge stage-${job.stage}${job.isPaid ? ' paid' : ''}${job.isInvoiceOpen ? ' invoice' : ''}`}>
        <span className="cpr-badge-dot" aria-hidden="true" />
        {job.badgeLabel}
      </span>
    </button>
  );
};

export default ClientPortalJobRow;
