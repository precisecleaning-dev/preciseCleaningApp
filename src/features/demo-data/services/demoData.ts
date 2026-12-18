// src/features/demo-data/services/demoData.ts
// ============================================================================
// Crea y borra los DATOS DE PRUEBA para la revisión de App Store y Google Play.
//
// Los registros van a las colecciones reales (customers, properties,
// task_projects, user_tasks) con `demoBatch: DEMO_BATCH`. Ese campo es lo único
// que los distingue: el borrado masivo busca por él y NUNCA toca un registro
// que no lo tenga.
//
// Por qué aquí SÍ se borran casas con delete (el resto de la app las manda a la
// papelera con moveHouseToTrash): estas casas no son trabajo real y no deben
// quedar en la papelera. Para no dejar huérfanos, junto con cada casa de prueba
// se borra lo que el revisor haya generado sobre ella (pagos, servicios
// cobrados, historial de status y reportes de Quality Check).
//
// Las casas llevan las marcas de inicio y fin del empleado (employeeStartedAt /
// employeeFinishedAt): la app móvil decide con ellas si una casa está sin
// empezar, en curso o terminada.
//
// Cada casa nace con un pago de nómina por empleado asignado: Paid si la casa es
// anterior a hoy (ya se trabajó) y Pending si no. Llevan `demoBatch` y se borran
// con su casa.
//
// Los contadores de los proyectos de prueba se escriben ya sumados, en el mismo
// batch que sus tareas (misma regla que userTasksService.createProjectWithTasks).
// ============================================================================
import {
  collection, doc, getCountFromServer, getDocs, query, where,
  type DocumentReference, type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from '../../../config/firebase';
import { COLLECTIONS } from '../../../lib/firebase/collections';
import { commitInChunks, commitOps, type BatchOp } from '../../../shared/data/batchWrites';
import { logActivity } from '../../../services/activityLogService';
import { buildNewProject } from '../../../services/taskProjectsService';
import { buildDemoDataPlan, countDemoDataPlan, normalizeDemoRequest, totalDemoRecords } from '../demoDataPlan';
import type { Actor, DemoDataCounts, DemoDataRequest, PayrollRecord, StoredUserTask } from '../../../types/index';

/** Valor de `demoBatch` de todo registro de prueba para las tiendas. */
export const DEMO_BATCH = 'store-review';

const DEMO_FIELD = 'demoBatch';
const LOG_MODULE = 'Data Import';
/** Máximo de valores de un `where(..., 'in', ...)` de Firestore. */
const IN_QUERY_LIMIT = 30;

/** Colecciones con registros ligados a una casa por `propertyId`. */
const HOUSE_RECORD_COLLECTIONS = [
  COLLECTIONS.payroll,
  COLLECTIONS.billingServices,
  COLLECTIONS.statusHistory,
  COLLECTIONS.qualityChecks,
] as const;

const demoTag = { [DEMO_FIELD]: DEMO_BATCH };
const demoQuery = (collectionName: string) => query(collection(db, collectionName), where(DEMO_FIELD, '==', DEMO_BATCH));
const newRef = (collectionName: string): DocumentReference => doc(collection(db, collectionName));

const countDemoDocs = async (collectionName: string): Promise<number> =>
  (await getCountFromServer(demoQuery(collectionName))).data().count;

const chunkList = <T>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_unused, chunkIndex) => items.slice(chunkIndex * size, (chunkIndex + 1) * size));

/** Registros que el revisor generó sobre las casas de prueba (pagos, servicios…). */
const getHouseRecordRefs = async (houseIds: readonly string[]): Promise<DocumentReference[]> => {
  const snapshots = await Promise.all(
    HOUSE_RECORD_COLLECTIONS.flatMap((collectionName) =>
      chunkList(houseIds, IN_QUERY_LIMIT).map((idChunk) =>
        getDocs(query(collection(db, collectionName), where('propertyId', 'in', idChunk))))),
  );
  return snapshots.flatMap((snapshot) => snapshot.docs.map((recordDoc) => recordDoc.ref));
};

export const demoDataService = {
  /** Cuántos registros de prueba hay ahora (consulta de conteo: no descarga documentos). */
  async count(): Promise<DemoDataCounts> {
    const [customers, houses, payments, projects, tasks] = await Promise.all([
      countDemoDocs(COLLECTIONS.customers),
      countDemoDocs(COLLECTIONS.properties),
      countDemoDocs(COLLECTIONS.payroll),
      countDemoDocs(COLLECTIONS.taskProjects),
      countDemoDocs(COLLECTIONS.userTasks),
    ]);
    return { customers, houses, payments, projects, tasks };
  },

  /** Crea clientes, casas, proyectos y tareas de prueba. Todo o nada por tanda de 500. */
  async create(rawRequest: DemoDataRequest, actor: Actor): Promise<DemoDataCounts> {
    const request = normalizeDemoRequest(rawRequest);
    if (request.assignees.length === 0) throw new Error('Elige al menos un empleado.');
    if (request.statusIds.length === 0) throw new Error('Elige al menos un status para las casas.');

    const plan = buildDemoDataPlan(request);
    const createdAt = new Date().toISOString();
    const customerRefs = plan.customers.map(() => newRef(COLLECTIONS.customers));
    const projectRefs = plan.projects.map(() => newRef(COLLECTIONS.taskProjects));

    const customerOps: BatchOp[] = plan.customers.map((customer, customerIndex) =>
      (batch) => batch.set(customerRefs[customerIndex], { ...customer, ...demoTag }));

    const houseRefs = plan.houses.map(() => newRef(COLLECTIONS.properties));
    // Marcas de inicio y fin como las deja la app móvil: con ellas la casa sale en
    // curso o terminada en la app del empleado. Hora = el horario de la casa.
    const worker = request.assignees[0];
    const localIso = (day: string, time: string): string => new Date(`${day}T${time}:00`).toISOString();
    const houseOps: BatchOp[] = plan.houses.map(({ customerIndex, house, workState }, houseIndex) => {
      const startMarks = workState === 'notStarted' ? {} : {
        employeeStartedAt: localIso(house.scheduleDate, house.timeIn),
        employeeStartedBy: worker.userName,
        employeeStartedById: worker.userId,
      };
      const finishMarks = workState !== 'finished' ? {} : {
        employeeFinishedAt: localIso(house.scheduleDate, house.timeOut),
        employeeFinishedBy: worker.userName,
        employeeFinishedById: worker.userId,
      };
      const houseData = { ...house, ...startMarks, ...finishMarks, client: customerRefs[customerIndex].id, ...demoTag };
      return (batch) => batch.set(houseRefs[houseIndex], houseData);
    });

    // Un pago por casa y empleado: Paid (fecha de pago = día de la casa) o Pending.
    const paymentOps: BatchOp[] = plan.houses.flatMap(({ house, isPaid, payAmount }, houseIndex) =>
      request.assignees.map((assignee): BatchOp => {
        const payment: Omit<PayrollRecord, 'id'> = {
          baseAmount: payAmount,
          date: house.scheduleDate,
          discountAmount: 0,
          discountNote: '',
          employeeId: assignee.userId,
          extraAmount: 0,
          extraNote: '',
          paidAt: isPaid ? house.scheduleDate : null,
          paidBy: isPaid ? actor.name : null,
          propertyId: houseRefs[houseIndex].id,
          status: isPaid ? 'Paid' : 'Pending',
          totalAmount: payAmount,
        };
        return (batch) => batch.set(newRef(COLLECTIONS.payroll), { ...payment, ...demoTag });
      }));

    const projectOps: BatchOp[] = plan.projects.map((project, projectIndex) => {
      const projectTasks = plan.tasks.filter((taskPlan) => taskPlan.projectIndex === projectIndex);
      const openTasks = projectTasks.filter((taskPlan) => !taskPlan.isDone);
      const counters = {
        doneCount: projectTasks.length - openTasks.length,
        openMinutes: openTasks.reduce((minutes, taskPlan) => minutes + taskPlan.task.durationMinutes, 0),
        taskCount: projectTasks.length,
      };
      const { id: _projectId, ...projectData } = buildNewProject(
        projectRefs[projectIndex].id,
        { ...project, ownerUserId: actor.id, ownerUserName: actor.name, status: 'active', teamId: null },
        actor,
        counters,
      );
      return (batch) => batch.set(projectRefs[projectIndex], { ...projectData, ...demoTag });
    });

    const taskOps: BatchOp[] = plan.tasks.map(({ isDone, projectIndex, task }) => {
      const taskData: StoredUserTask = {
        ...task,
        approval: null,
        assigneeUserIds: request.assignees.map((assignee) => assignee.userId),
        assignees: request.assignees,
        attachments: [],
        comments: [],
        createdAt,
        createdByUserId: actor.id,
        createdByUserName: actor.name,
        doneAt: isDone ? `${task.dueDate}T${task.dueTime}:00.000Z` : null,
        doneByUserId: isDone ? request.assignees[0].userId : null,
        priorityId: null,
        projectId: projectIndex === null ? null : projectRefs[projectIndex].id,
        projectTitle: projectIndex === null ? null : plan.projects[projectIndex].title,
        repeat: null,
        status: isDone ? 'done' : 'open',
      };
      return (batch) => batch.set(newRef(COLLECTIONS.userTasks), { ...taskData, ...demoTag });
    });

    // Primero clientes y proyectos: una casa o una tarea nunca queda apuntando a algo que no se creó.
    await commitOps([...customerOps, ...projectOps, ...houseOps, ...paymentOps, ...taskOps]);

    const created = countDemoDataPlan(plan, request.assignees.length);
    await logActivity({
      action: 'create',
      detail: `Store review test data: ${created.houses} houses, ${created.payments} payroll payments, ${created.tasks} tasks, ${created.projects} projects, ${created.customers} customers`,
      module: LOG_MODULE,
      targetLabel: 'Store review test data',
      user: actor,
    });
    return created;
  },

  /** Borra TODOS los registros de prueba y lo que cuelga de las casas de prueba. */
  async deleteAll(actor: Actor): Promise<DemoDataCounts> {
    const [paymentCount, customerDocs, houseDocs, projectDocs, taskDocs] = await Promise.all([
      countDemoDocs(COLLECTIONS.payroll),
      getDocs(demoQuery(COLLECTIONS.customers)),
      getDocs(demoQuery(COLLECTIONS.properties)),
      getDocs(demoQuery(COLLECTIONS.taskProjects)),
      getDocs(demoQuery(COLLECTIONS.userTasks)),
    ]);
    const refsOf = (snapshot: { docs: QueryDocumentSnapshot[] }) => snapshot.docs.map((demoDoc) => demoDoc.ref);
    const houseRecordRefs = await getHouseRecordRefs(houseDocs.docs.map((houseDoc) => houseDoc.id));

    // Orden: primero lo que depende de otro registro (tareas, registros de las casas, casas).
    const refsToDelete = [
      ...refsOf(taskDocs), ...houseRecordRefs, ...refsOf(houseDocs), ...refsOf(projectDocs), ...refsOf(customerDocs),
    ];
    const { failed, firstError } = await commitInChunks(refsToDelete, (batch, reference) => batch.delete(reference));
    if (failed.length > 0) throw firstError;

    const deleted: DemoDataCounts = {
      customers: customerDocs.size, houses: houseDocs.size, payments: paymentCount, projects: projectDocs.size, tasks: taskDocs.size,
    };
    if (totalDemoRecords(deleted) > 0) {
      await logActivity({
        action: 'delete',
        detail: `Store review test data: ${deleted.houses} houses, ${deleted.tasks} tasks, ${deleted.projects} projects, ${deleted.customers} customers`,
        module: LOG_MODULE,
        targetLabel: 'Store review test data',
        user: actor,
      });
    }
    return deleted;
  },
};
