// src/features/client-portal/clientPortalModel.ts
// ============================================================================
// Reglas del Client Portal: traducen las casas de un cliente a lo que él ve
// (etapas simples, servicio, fecha, estado). Funciones puras, sin Firebase.
//
// ⚠️ PRIVACIDAD: de aquí solo salen datos aptos para el cliente. Las notas
//    (`note`, `generalNotes`, `officeNote`, notas del empleado) NO se exponen:
//    llevan payroll y códigos de lockbox.
//
// La etapa sale del NOMBRE del status interno (ver stageOfHouse). Es la regla
// de la versión de prueba; cuando se decida, pasa a configurarse en Settings.
// ============================================================================
import type {
  ClientPortalJob, ClientPortalStage, ClientPortalSummary, Customer, Property, Service, Status,
} from '../../types/index';
import { CARPET_JOB_TYPE_ID } from '../../shared/utils/jobTypes';
import { findCustomer } from '../../utils/customerDocs';
import { dateSortValue, formatDate } from '../../utils/dateFormat';
import { getRelationName } from '../../utils/relations';

/** Trabajos terminados y pagados se muestran hasta estos días después de su fecha. */
const DONE_VISIBLE_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

const DONE_STATUS_PATTERN = /invoice|done|complet|paid|closed/i;
const WORKING_STATUS_PATTERN = /progress|quality|recall|clean/i;

export const CLIENT_PORTAL_STAGE_LABELS: Record<ClientPortalStage, string> = {
  carpet: 'Carpet cleaning',
  cleaning: 'Cleaning',
  done: 'Done',
  requested: 'Requested',
  scheduled: 'Scheduled',
};

/** Inicio del día (hora local) de una fecha de referencia, en milisegundos. */
const startOfDay = (reference: Date): number =>
  new Date(reference.getFullYear(), reference.getMonth(), reference.getDate()).getTime();

/** Casas de un cliente: `client` de la casa puede ser el id, el id viejo de AppSheet o el nombre. */
export const housesOfCustomer = (properties: readonly Property[], customer: Customer, customers: Customer[]): Property[] =>
  properties.filter((house) => findCustomer(customers, house.client)?.id === customer.id);

const hasCarpetJob = (house: Property): boolean => (house.serviceTypes ?? []).includes(CARPET_JOB_TYPE_ID);
const isCarpetOnlyJob = (house: Property): boolean =>
  hasCarpetJob(house) && (house.serviceTypes ?? []).every((jobTypeId) => jobTypeId === CARPET_JOB_TYPE_ID);

/**
 * Etapa que ve el cliente:
 *  · status de facturación / terminado → done
 *  · status de trabajo (In Progress, Quality Check, Recall): si la fecha es
 *    futura y nadie empezó → scheduled; si no → cleaning (o carpet si el
 *    trabajo es solo de Carpet)
 *  · cualquier otro (Pending Assessment, Needs To Be Schedule…): con fecha →
 *    scheduled; sin fecha → requested
 */
export const stageOfHouse = (house: Property, statusName: string, today: Date): ClientPortalStage => {
  if (DONE_STATUS_PATTERN.test(statusName)) return 'done';
  const scheduleTime = dateSortValue(house.scheduleDate);
  const isFutureDate = scheduleTime >= startOfDay(today) + DAY_MS;
  if (WORKING_STATUS_PATTERN.test(statusName)) {
    if (isFutureDate && !house.employeeStartedAt) return 'scheduled';
    return isCarpetOnlyJob(house) ? 'carpet' : 'cleaning';
  }
  return scheduleTime > 0 ? 'scheduled' : 'requested';
};

/** Etapas de un trabajo, en orden: la de Carpet solo si lo incluye. */
const stepsOfHouse = (house: Property): ClientPortalStage[] => {
  if (isCarpetOnlyJob(house)) return ['requested', 'scheduled', 'carpet', 'done'];
  if (hasCarpetJob(house)) return ['requested', 'scheduled', 'cleaning', 'carpet', 'done'];
  return ['requested', 'scheduled', 'cleaning', 'done'];
};

const isPaidHouse = (house: Property): boolean => String(house.invoiceStatus || '').trim().toLowerCase() === 'paid';
const isInvoiceSentHouse = (house: Property): boolean => String(house.invoiceStatus || '').trim().toLowerCase() === 'pending';

const whenLabelOf = (house: Property, stage: ClientPortalStage, today: Date): string => {
  const scheduleTime = dateSortValue(house.scheduleDate);
  if (scheduleTime === 0) return 'Waiting for a date';
  const dateText = formatDate(house.scheduleDate);
  const todayStart = startOfDay(today);
  const isToday = scheduleTime >= todayStart && scheduleTime < todayStart + DAY_MS;
  if (stage === 'done') return `Cleaned ${dateText}`;
  if (isToday) return 'Today';
  if (stage === 'scheduled') return `Scheduled ${dateText}`;
  return dateText;
};

const badgeLabelOf = (house: Property, stage: ClientPortalStage): string => {
  if (stage !== 'done') return CLIENT_PORTAL_STAGE_LABELS[stage];
  if (isPaidHouse(house)) return 'Done · Paid';
  return isInvoiceSentHouse(house) ? 'Done · Invoice sent' : 'Done';
};

/** Orden de la lista: primero lo activo (lo más avanzado arriba), luego lo
 *  terminado sin pagar y al final lo pagado; dentro de cada grupo, lo más reciente. */
const listRank = (job: ClientPortalJob): number => {
  if (job.stage !== 'done') return 0;
  return job.isPaid ? 2 : 1;
};

/** Trabajos del cliente que se muestran en el portal, ya ordenados. */
export const buildClientPortalJobs = (
  houses: readonly Property[], statuses: Status[], services: Service[], today: Date,
): ClientPortalJob[] => {
  const oldestDoneTime = startOfDay(today) - DONE_VISIBLE_DAYS * DAY_MS;
  return houses
    .map((house): ClientPortalJob => {
      const stage = stageOfHouse(house, getRelationName(statuses, house.statusId, ''), today);
      const hasCarpet = hasCarpetJob(house);
      const serviceName = getRelationName(services, house.serviceId, 'Cleaning');
      return {
        house,
        stage,
        steps: stepsOfHouse(house),
        serviceLabel: hasCarpet && !isCarpetOnlyJob(house) ? `${serviceName} + Carpet` : serviceName,
        whenLabel: whenLabelOf(house, stage, today),
        badgeLabel: badgeLabelOf(house, stage),
        hasCarpet,
        isInvoiceOpen: stage === 'done' && isInvoiceSentHouse(house),
        isPaid: stage === 'done' && isPaidHouse(house),
      };
    })
    // Lo terminado y viejo no se lista, salvo que su factura siga abierta.
    .filter((job) => job.stage !== 'done' || job.isInvoiceOpen || dateSortValue(job.house.scheduleDate) >= oldestDoneTime)
    .sort((firstJob, secondJob) =>
      listRank(firstJob) - listRank(secondJob)
      || secondJob.steps.indexOf(secondJob.stage) - firstJob.steps.indexOf(firstJob.stage)
      || dateSortValue(secondJob.house.scheduleDate) - dateSortValue(firstJob.house.scheduleDate));
};

/** Los tres números de arriba. "Done this month" va por la fecha del trabajo. */
export const summarizeClientPortalJobs = (jobs: readonly ClientPortalJob[], today: Date): ClientPortalSummary => {
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
  const nextMonthStart = new Date(today.getFullYear(), today.getMonth() + 1, 1).getTime();
  const activeJobs = jobs.filter((job) => job.stage !== 'done');
  return {
    activeJobs: activeJobs.length,
    cleaningNow: activeJobs.filter((job) => job.stage === 'cleaning' || job.stage === 'carpet').length,
    scheduled: activeJobs.filter((job) => job.stage === 'scheduled').length,
    doneThisMonth: jobs.filter((job) => {
      const scheduleTime = dateSortValue(job.house.scheduleDate);
      return job.stage === 'done' && scheduleTime >= monthStart && scheduleTime < nextMonthStart;
    }).length,
    openInvoices: jobs.filter((job) => job.isInvoiceOpen).length,
  };
};

/** Fotos que puede ver el cliente: las de la casa menos las marcadas para no compartir. */
export const clientPortalPhotos = (house: Property, kind: 'before' | 'after'): string[] => {
  const photos = (kind === 'before' ? house.beforePhotos : house.afterPhotos) ?? [];
  const excludedPhotos = (kind === 'before' ? house.beforePhotosExcluded : house.afterPhotosExcluded) ?? [];
  return photos.filter((photoUrl) => !excludedPhotos.includes(photoUrl));
};
