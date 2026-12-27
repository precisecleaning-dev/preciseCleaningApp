// Panel de detalle de una propiedad en el Client Portal: etapa actual con su
// línea de avance, notas del equipo, historial de servicio y fotos antes /
// después. Presentacional; el botón de pedir servicio todavía no hace nada.
import { useState } from 'react';
import { Check } from 'lucide-react';
import type { ClientPortalJob, ClientPortalStage } from '../../../types/index';
import { formatDate } from '../../../utils/dateFormat';
import { CLIENT_PORTAL_STAGE_LABELS, clientPortalPhotos } from '../clientPortalModel';
import './ClientPortalJobDetail.css';

interface ClientPortalJobDetailProps {
  job: ClientPortalJob;
}

type PhotoKind = 'before' | 'after';

/** Título grande según la etapa. */
const STAGE_HEADLINES: Record<ClientPortalStage, string> = {
  carpet: 'Carpet cleaning in progress',
  cleaning: 'Cleaning in progress',
  done: 'Your unit is ready',
  requested: 'We received your request',
  scheduled: 'Your cleaning is scheduled',
};

const stageSubtitle = (job: ClientPortalJob): string => {
  if (job.isPaid) return 'Paid · thank you';
  if (job.isInvoiceOpen) return 'Invoice sent · waiting for payment';
  return job.whenLabel;
};

const ClientPortalJobDetail = ({ job }: ClientPortalJobDetailProps) => {
  const [photoKind, setPhotoKind] = useState<PhotoKind>('after');
  const currentStepIndex = job.steps.indexOf(job.stage);
  const photos = clientPortalPhotos(job.house, photoKind);
  const roomsText = job.house.rooms ? ` · ${job.house.rooms} bds` : '';
  const serviceDate = job.house.scheduleDate ? formatDate(job.house.scheduleDate) : '—';

  const handleShowBefore = () => setPhotoKind('before');
  const handleShowAfter = () => setPhotoKind('after');

  return (
    <aside className="cpd-panel" aria-label={job.house.address}>
      <h2 className="cpd-title">{job.house.address || 'No address'}</h2>
      <p className="cpd-sub">{job.serviceLabel}{roomsText}</p>

      <div className="cpd-hero">
        <span className="cpd-hero-kicker">{job.stage === 'done' ? 'All done' : CLIENT_PORTAL_STAGE_LABELS[job.stage]}</span>
        <span className="cpd-hero-title">{STAGE_HEADLINES[job.stage]}</span>
        <span className="cpd-hero-sub">{stageSubtitle(job)}</span>
        <ol className="cpd-steps">
          {job.steps.map((step, stepIndex) => {
            const isDone = stepIndex < currentStepIndex || job.stage === 'done';
            const isCurrent = stepIndex === currentStepIndex && job.stage !== 'done';
            return (
              <li key={step} className={`cpd-step${isDone ? ' done' : ''}${isCurrent ? ' current' : ''}`}>
                <span className="cpd-step-mark">{isDone && <Check size={14} />}</span>
                <span className="cpd-step-label">{CLIENT_PORTAL_STAGE_LABELS[step]}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <h3 className="cpd-heading">Notes from our team</h3>
      <p className="cpd-empty">No notes for this property yet.</p>

      <h3 className="cpd-heading">Service history</h3>
      <ul className="cpd-history">
        <li className="cpd-history-item">
          <span className="cpd-history-tag">Cleaning</span>
          <span className="cpd-history-name">{job.serviceLabel}</span>
          <span className="cpd-history-date">{serviceDate}</span>
        </li>
      </ul>

      <div className="cpd-photos-header">
        <h3 className="cpd-heading">Before &amp; after photos</h3>
        <div className="cpd-toggle" role="group" aria-label="Photos">
          <button type="button" aria-pressed={photoKind === 'before'} className={`cpd-toggle-option${photoKind === 'before' ? ' active' : ''}`} onClick={handleShowBefore}>Before</button>
          <button type="button" aria-pressed={photoKind === 'after'} className={`cpd-toggle-option${photoKind === 'after' ? ' active' : ''}`} onClick={handleShowAfter}>After</button>
        </div>
      </div>
      {photos.length > 0 ? (
        <div className="cpd-photos">
          {photos.map((photoUrl) => (
            <a key={photoUrl} className="cpd-photo" href={photoUrl} target="_blank" rel="noreferrer">
              <img className="cpd-photo-img" src={photoUrl} alt={`${photoKind} photo`} loading="lazy" />
            </a>
          ))}
        </div>
      ) : (
        <p className="cpd-empty">No {photoKind} photos yet.</p>
      )}

      <button type="button" className="cpd-request" disabled title="Coming soon">
        Request a service for this property · coming soon
      </button>
    </aside>
  );
};

export default ClientPortalJobDetail;
