// src/features/demo-data/demoDataPlan.ts
// ============================================================================
// Calcula QUÉ datos de prueba se crean para la revisión de las tiendas. Son
// funciones puras: no tocan Firestore (eso lo hace services/demoData.ts).
//
// Los textos van en inglés porque los lee el revisor en la app móvil, y se ven
// como trabajo normal (pedido de 12/2026): NADA en el nombre, la dirección o las
// notas dice que es de prueba. Lo único que los distingue es el campo oculto
// `demoBatch`. Los clientes y las calles son inventados; no usar nombres de
// clientes reales aquí.
// ============================================================================
import { addDays } from '../houses/houseRecurrence';
import type {
  DemoCustomerPlan, DemoDataCounts, DemoDataPlan, DemoDataRequest, DemoHousePlan, DemoProjectPlan, DemoTaskPlan, DemoWorkState,
} from '../../types/index';

export const MIN_DEMO_DAYS = 1;
export const MAX_DEMO_DAYS = 30;
export const DEFAULT_DEMO_DAYS = 17;
/** Días hacia atrás en que empieza por defecto: así nacen casas ya trabajadas y pagadas. */
export const DEFAULT_PAST_DAYS = 7;
export const MIN_HOUSES_PER_DAY = 1;
// Un equipo limpia pocas casas al día: con más, la app del empleado deja de ser creíble.
export const MAX_HOUSES_PER_DAY = 6;
export const DEFAULT_HOUSES_PER_DAY = 3;
/** Uno de cada tantos días de trabajo lleva una casa menos. */
const LIGHTER_DAY_EVERY = 3;
/** Días entre que entra la casa (Receive Date) y su visita. */
const RECEIVED_DAYS_BEFORE = 3;

const DEMO_CUSTOMERS: readonly DemoCustomerPlan[] = [
  { name: 'Lakeview Property Management', type: 'Property manager' },
  { name: 'Cedar Park Rentals', type: 'Property manager' },
  { name: 'Hillcrest Realty Group', type: 'Property manager' },
  { name: 'Karen Whitfield', type: 'Private customer' },
];

/** Calles inventadas: con el número forman la dirección de cada casa. */
const DEMO_STREETS: readonly string[] = [
  'Marlowe Ridge Dr, Killeen, TX 76542',
  'Pecan Hollow Ln, Killeen, TX 76549',
  'Calloway Bend Ct, Harker Heights, TX 76548',
  'Stonewater Trl, Killeen, TX 76543',
  'Briar Meadow Dr, Copperas Cove, TX 76522',
  'Juniper Crest Way, Killeen, TX 76541',
  'Alder Springs Rd, Belton, TX 76513',
  'Wren Hollow Dr, Nolanville, TX 76559',
  'Sagebrush Pass, Harker Heights, TX 76548',
  'Copper Canyon Ct, Killeen, TX 76542',
];
const FIRST_HOUSE_NUMBER = 1204;
const HOUSE_NUMBER_STEP = 113;

/** Dirección de la casa n: recorre las calles y cambia el número en cada vuelta. */
const demoAddress = (houseNumber: number): string =>
  `${FIRST_HOUSE_NUMBER + houseNumber * HOUSE_NUMBER_STEP} ${DEMO_STREETS[houseNumber % DEMO_STREETS.length]}`;

/** Notas de oficina y para el equipo, como las de una casa normal. */
const DEMO_HOUSE_NOTES: ReadonlyArray<{ note: string; employeeNote: string }> = [
  { note: 'Move-out clean. Tenant already out.', employeeNote: 'Lockbox on the front door. Focus on kitchen and bathrooms.' },
  { note: 'Make-ready for a new tenant next week.', employeeNote: 'Key under the mat. Check inside the oven and the fridge.' },
  { note: 'Owner will walk the house after the clean.', employeeNote: 'Garage code at the office. Wipe baseboards and blinds.' },
  { note: 'Vacant unit. Utilities are on.', employeeNote: 'Use the side door. Take before and after photos.' },
  { note: 'Light clean before the showing.', employeeNote: 'Front door unlocked by the manager. Vacuum all rooms.' },
];

/** Horario de cada casa del día (la primera, la segunda…). */
const DEMO_TIME_SLOTS: ReadonlyArray<{ timeIn: string; timeOut: string }> = [
  { timeIn: '08:00', timeOut: '10:00' },
  { timeIn: '10:30', timeOut: '12:30' },
  { timeIn: '13:00', timeOut: '15:00' },
  { timeIn: '15:30', timeOut: '17:30' },
  { timeIn: '18:00', timeOut: '19:30' },
];

const DEMO_ROOM_OPTIONS: ReadonlyArray<{ rooms: string; bathrooms: string }> = [
  { rooms: '2', bathrooms: '1' },
  { rooms: '3', bathrooms: '2' },
  { rooms: '4', bathrooms: '2' },
];

/** Tareas sueltas: DAILY_TASK_COUNT por día, en este orden (se repite al acabarse). */
const DAILY_TASK_COUNT = 2;
const DEMO_DAILY_TASKS: ReadonlyArray<{ title: string; dueTime: string; durationMinutes: number }> = [
  { title: 'Check supplies before the first house', dueTime: '07:30', durationMinutes: 15 },
  { title: 'Upload before and after photos', dueTime: '16:00', durationMinutes: 20 },
  { title: 'Confirm tomorrow schedule with the office', dueTime: '17:00', durationMinutes: 10 },
  { title: 'Report any damage found today', dueTime: '16:30', durationMinutes: 15 },
  { title: 'Refill the cleaning kit', dueTime: '08:00', durationMinutes: 30 },
];

const DEMO_PROJECTS: ReadonlyArray<{ title: string; description: string; color: string | null; taskTitles: readonly string[] }> = [
  {
    title: 'Move-out season prep',
    description: 'Get the teams and the supplies ready for the busy move-out weeks.',
    color: null,
    taskTitles: ['Review the move-out checklist', 'Count vacuum bags and filters', 'Label the new spray bottles', 'Walk through the training video'],
  },
  {
    title: 'Supplies restock',
    description: 'Monthly restock of cleaning supplies for every team.',
    color: null,
    taskTitles: ['List the missing supplies', 'Pick up the order', 'Store the supplies in the van'],
  },
  {
    title: 'New hire onboarding',
    description: 'Training steps for the cleaners who start this month.',
    color: null,
    taskTitles: ['Hand out uniforms and badges', 'Shadow a team for one day', 'Go over the quality checklist', 'First solo house with a lead'],
  },
];

const PROJECT_TASK_TIME = '09:00';
const PROJECT_TASK_MINUTES = 30;

/** Pago de nómina por casa (a cada empleado asignado), en dólares. */
const DEMO_PAY_AMOUNTS: readonly number[] = [35, 40, 45, 50, 60];

const itemAt = <T>(items: readonly T[], position: number): T => items[position % items.length];

const clampWhole = (value: number, minimum: number, maximum: number): number =>
  Math.min(maximum, Math.max(minimum, Math.round(Number(value) || minimum)));

/** El pedido con los números dentro de los límites del panel. */
export const normalizeDemoRequest = (request: DemoDataRequest): DemoDataRequest => ({
  ...request,
  dayCount: clampWhole(request.dayCount, MIN_DEMO_DAYS, MAX_DEMO_DAYS),
  housesPerDay: clampWhole(request.housesPerDay, MIN_HOUSES_PER_DAY, MAX_HOUSES_PER_DAY),
});

/** ¿El día cae en domingo? (no se trabaja: ese día no lleva casas ni tareas sueltas). */
const isSunday = (day: string): boolean => new Date(`${day}T12:00:00Z`).getUTCDay() === 0;

/** Días del pedido en que se trabaja: todos menos los domingos. */
const workDaysOf = (request: DemoDataRequest): string[] =>
  Array.from({ length: request.dayCount }, (_unused, dayIndex) => addDays(request.startDate, dayIndex))
    .filter((day) => !isSunday(day));

/** Casas de un día: el máximo pedido, y uno de cada tres días una menos (ningún equipo
 *  limpia exactamente lo mismo todos los días). */
const houseCountForDay = (housesPerDay: number, workDayIndex: number): number =>
  Math.max(MIN_HOUSES_PER_DAY, housesPerDay - (workDayIndex % LIGHTER_DAY_EVERY === 1 ? 1 : 0));

/** Avance de la casa como lo ve el empleado. Antes de hoy: terminada. Hoy: la
 *  primera ya terminada, la siguiente en curso y el resto sin empezar (con una
 *  sola casa hoy, esa está en curso). Después de hoy: sin empezar. */
const workStateFor = (day: string, today: string, slotIndex: number, dayHouseCount: number): DemoWorkState => {
  if (day < today) return 'finished';
  if (day > today) return 'notStarted';
  const inProgressSlot = dayHouseCount > 1 ? 1 : 0;
  if (slotIndex < inProgressSlot) return 'finished';
  return slotIndex === inProgressSlot ? 'inProgress' : 'notStarted';
};

/** Status de la casa según su avance, con los status marcados en el orden del
 *  pipeline: sin empezar → el primero; en curso → "In progress" si se marcó (si
 *  no, el segundo); terminada → los que van DESPUÉS del de en curso, las más
 *  antiguas en el último. Con un solo status marcado, todas van a ese. */
const statusForHouse = (request: DemoDataRequest, workState: DemoWorkState, finishedAge: number): string => {
  const { statusIds } = request;
  const markedInProgressIndex = request.inProgressStatusId ? statusIds.indexOf(request.inProgressStatusId) : -1;
  const inProgressIndex = markedInProgressIndex >= 0 ? markedInProgressIndex : Math.min(1, statusIds.length - 1);
  if (workState === 'notStarted') return statusIds[0];
  if (workState === 'inProgress') return statusIds[inProgressIndex];
  const laterStatusIds = statusIds.slice(inProgressIndex + 1);
  const finishedStatusIds = laterStatusIds.length > 0 ? laterStatusIds : [statusIds[statusIds.length - 1]];
  // finishedAge: 0 = la casa terminada más antigua … 1 = la más reciente.
  const stepsFromEnd = Math.min(finishedStatusIds.length - 1, Math.floor(finishedAge * finishedStatusIds.length));
  return finishedStatusIds[finishedStatusIds.length - 1 - stepsFromEnd];
};

/** Casas del pedido: pocas por día, sin domingos, con su avance y su pago. */
const buildHouses = (request: DemoDataRequest): DemoHousePlan[] => {
  if (request.statusIds.length === 0) return [];
  const assignedWorkers = request.assignees.map((assignee) => assignee.userId);
  const workDays = workDaysOf(request);
  const pastWorkDayCount = workDays.filter((day) => day < request.today).length;
  const houses: DemoHousePlan[] = [];
  workDays.forEach((scheduleDate, workDayIndex) => {
    const dayHouseCount = houseCountForDay(request.housesPerDay, workDayIndex);
    for (let slotIndex = 0; slotIndex < dayHouseCount; slotIndex += 1) {
      const houseNumber = houses.length;
      const workState = workStateFor(scheduleDate, request.today, slotIndex, dayHouseCount);
      const finishedAge = pastWorkDayCount > 0 ? Math.min(1, workDayIndex / pastWorkDayCount) : 1;
      houses.push({
        customerIndex: houseNumber % DEMO_CUSTOMERS.length,
        isPaid: scheduleDate < request.today,
        payAmount: itemAt(DEMO_PAY_AMOUNTS, houseNumber),
        workState,
        house: {
          address: demoAddress(houseNumber),
          assignedWorkers,
          invoiceStatus: 'Needs Invoice',
          priorityId: '',
          receiveDate: addDays(scheduleDate, -RECEIVED_DAYS_BEFORE),
          scheduleDate,
          serviceId: request.serviceIds.length > 0 ? itemAt(request.serviceIds, houseNumber) : '',
          serviceTypes: [],
          statusId: statusForHouse(request, workState, finishedAge),
          teamId: '',
          ...itemAt(DEMO_HOUSE_NOTES, houseNumber),
          ...itemAt(DEMO_ROOM_OPTIONS, houseNumber),
          ...itemAt(DEMO_TIME_SLOTS, slotIndex),
        },
      });
    }
  });
  return houses;
};

const buildProjects = (request: DemoDataRequest): DemoProjectPlan[] =>
  DEMO_PROJECTS.map((project) => ({
    color: project.color,
    description: project.description,
    dueDate: addDays(request.startDate, request.dayCount - 1),
    startDate: request.startDate,
    title: project.title,
  }));

const buildTasks = (request: DemoDataRequest): DemoTaskPlan[] => {
  // Una tarea que vencía antes de hoy se crea ya hecha.
  const workDays = workDaysOf(request);
  const dailyTasks: DemoTaskPlan[] = Array.from({ length: workDays.length * DAILY_TASK_COUNT }, (_unused, taskNumber) => {
    const dueDate = workDays[Math.floor(taskNumber / DAILY_TASK_COUNT)];
    return { isDone: dueDate < request.today, projectIndex: null, task: { ...itemAt(DEMO_DAILY_TASKS, taskNumber), dueDate } };
  });
  // Las tareas de cada proyecto se reparten a lo largo de los días pedidos.
  const projectTasks: DemoTaskPlan[] = DEMO_PROJECTS.flatMap((project, projectIndex) =>
    project.taskTitles.map((title, taskIndex) => {
      const dueDate = addDays(request.startDate, Math.floor((taskIndex * request.dayCount) / project.taskTitles.length));
      return {
        isDone: dueDate < request.today,
        projectIndex,
        task: { dueDate, dueTime: PROJECT_TASK_TIME, durationMinutes: PROJECT_TASK_MINUTES, title },
      };
    }));
  return [...dailyTasks, ...projectTasks];
};

/** Todo lo que se crearía con ese pedido. */
export const buildDemoDataPlan = (rawRequest: DemoDataRequest): DemoDataPlan => {
  const request = normalizeDemoRequest(rawRequest);
  return {
    customers: [...DEMO_CUSTOMERS],
    houses: buildHouses(request),
    projects: buildProjects(request),
    tasks: buildTasks(request),
  };
};

/** Cuántos registros crea el plan; `assigneeCount` = empleados (un pago por casa y empleado). */
export const countDemoDataPlan = (plan: DemoDataPlan, assigneeCount: number): DemoDataCounts => ({
  customers: plan.customers.length,
  houses: plan.houses.length,
  payments: plan.houses.length * assigneeCount,
  projects: plan.projects.length,
  tasks: plan.tasks.length,
});

export const totalDemoRecords = (counts: DemoDataCounts): number =>
  counts.customers + counts.houses + counts.payments + counts.projects + counts.tasks;
