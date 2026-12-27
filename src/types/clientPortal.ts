// src/types/clientPortal.ts
// Tipos del Client Portal (features/client-portal): lo que ve un cliente
// (property manager) de sus propiedades. Son datos ya traducidos al lenguaje
// del cliente: nunca llevan notas internas, payroll ni códigos de acceso.
import type { Property } from './index';

/** Etapas que ve el cliente, en orden. "carpet" solo existe en trabajos con Carpet. */
export type ClientPortalStage = 'requested' | 'scheduled' | 'cleaning' | 'carpet' | 'done';

/** Un trabajo (casa) tal como se le muestra al cliente. */
export interface ClientPortalJob {
  house: Property;
  /** Etapa actual. */
  stage: ClientPortalStage;
  /** Etapas de este trabajo, en orden (con o sin "carpet"). */
  steps: ClientPortalStage[];
  /** Servicio en palabras del cliente: "Full", "Full + Carpet"… */
  serviceLabel: string;
  /** Cuándo: "Today", "Scheduled 10/13/2026", "Cleaned 10/02/2026"… */
  whenLabel: string;
  /** Etiqueta de estado: "Cleaning", "Done · Invoice sent", "Done · Paid"… */
  badgeLabel: string;
  hasCarpet: boolean;
  /** Terminado y con factura enviada sin pagar. */
  isInvoiceOpen: boolean;
  isPaid: boolean;
}

/** Los tres números de arriba del portal. */
export interface ClientPortalSummary {
  activeJobs: number;
  cleaningNow: number;
  scheduled: number;
  doneThisMonth: number;
  openInvoices: number;
}
