// src/types/demoData.ts
// ============================================================================
// Tipos de los DATOS DE PRUEBA para la revisión de App Store y Google Play
// (features/demo-data). Los registros se crean en las colecciones reales
// (customers, properties, task_projects, user_tasks) con el campo `demoBatch`,
// que es lo único que los distingue y lo que permite borrarlos todos de una vez.
// Se importan desde '../types/index' (index.ts los reexporta).
// ============================================================================
import type { Customer, Property, YmdDate } from './index';
import type { TaskAssignee, UserTask } from './userTasks';
import type { TaskProject } from './taskProjects';

/** Lo que se elige en el panel antes de crear los datos de prueba. */
export interface DemoDataRequest {
  startDate: YmdDate; //                primer día con casas y tareas
  today: YmdDate; //                    lo anterior a este día se crea ya trabajado: pago Paid y tarea hecha
  dayCount: number; //                  cuántos días seguidos
  housesPerDay: number; //              casas por día (el máximo: algunos días llevan una menos)
  assignees: TaskAssignee[]; //         empleados que verán las casas y las tareas
  statusIds: string[]; //               FK → settings_statuses marcados, en el orden del pipeline
  inProgressStatusId: string | null; // el status "In progress" si está entre los marcados (para la casa en curso)
  serviceIds: string[]; //              FK → settings_services: se reparten entre las casas
}

/** Cliente de prueba (aún sin id: lo pone Firestore al guardarlo). */
export type DemoCustomerPlan = Omit<Customer, 'id' | 'legacyId'>;

/** Avance de una casa de prueba en la app móvil: sin empezar, en curso o terminada. */
export type DemoWorkState = 'notStarted' | 'inProgress' | 'finished';

/** Casa de prueba: `client` se llena con el id del cliente de `customerIndex`. */
export interface DemoHousePlan {
  customerIndex: number; //             posición del cliente en DemoDataPlan.customers
  house: Omit<Property, 'id' | 'client'>;
  payAmount: number; //                 pago de nómina de la casa, a cada empleado asignado
  isPaid: boolean; //                   true = el pago se crea Paid (casa anterior a hoy); false = Pending
  workState: DemoWorkState; //          cómo la ve el empleado en su app (employeeStartedAt / employeeFinishedAt)
}

/** Proyecto de prueba, sin contadores (salen de sus tareas al guardarlo). */
export type DemoProjectPlan = Pick<TaskProject, 'title' | 'description' | 'startDate' | 'dueDate' | 'color'>;

/** Tarea de prueba: `projectIndex` = posición en DemoDataPlan.projects (null = sin proyecto). */
export interface DemoTaskPlan {
  projectIndex: number | null;
  task: Pick<UserTask, 'title' | 'dueDate' | 'dueTime' | 'durationMinutes'>;
  isDone: boolean; //                   true = se crea ya hecha (vencía antes de hoy)
}

/** Todo lo que se va a crear, ya calculado (sin tocar Firestore). */
export interface DemoDataPlan {
  customers: DemoCustomerPlan[];
  houses: DemoHousePlan[];
  projects: DemoProjectPlan[];
  tasks: DemoTaskPlan[];
}

/** Cuántos registros de prueba hay (o se crearon, o se borraron) por tipo. */
export interface DemoDataCounts {
  customers: number;
  houses: number;
  payments: number; //                  pagos de nómina de las casas de prueba
  projects: number;
  tasks: number;
}
