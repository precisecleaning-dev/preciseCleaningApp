// src/features/demo-data/components/DemoDataPanel.tsx
// ============================================================================
// Panel "Datos de prueba para las tiendas" (pestaña Data Import). Crea casas,
// tareas y proyectos de prueba para los empleados elegidos, de modo que el
// revisor de App Store / Google Play vea contenido en la app móvil, y los borra
// todos con un botón cuando la app ya está publicada.
// ============================================================================
import { useState } from 'react';
import { FlaskConical, Loader2, Trash2 } from 'lucide-react';
import DateInput from '../../../shared/components/DateInput';
import { useLiveData } from '../../../shared/data/liveCollections';
import { getNewHouseStatusId, statusesForBusiness } from '../../../shared/utils/businesses';
import { formatDate, todayIso } from '../../../utils/dateFormat';
import { addDays } from '../../houses/houseRecurrence';
import { useDemoData } from '../hooks/useDemoData';
import {
  DEFAULT_DEMO_DAYS, DEFAULT_HOUSES_PER_DAY, DEFAULT_PAST_DAYS, MAX_DEMO_DAYS, MAX_HOUSES_PER_DAY, MIN_DEMO_DAYS, MIN_HOUSES_PER_DAY,
  buildDemoDataPlan, countDemoDataPlan, normalizeDemoRequest, totalDemoRecords,
} from '../demoDataPlan';
import type { Actor, DemoDataRequest, SystemUser, TaskAssignee } from '../../../types/index';
import './DemoDataPanel.css';

/** Nombre del status de una casa que se está limpiando. */
const IN_PROGRESS_STATUS_NAME = /in\s*progress/i;

/** Cuántos servicios del catálogo se reparten entre las casas de prueba. */
const DEMO_SERVICE_COUNT = 3;

interface DemoDataPanelProps {
  currentUser: SystemUser | null;
}

const fullName = (user: Pick<SystemUser, 'firstName' | 'lastName' | 'email'>): string =>
  [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || user.email;

/** Cómo se lista un usuario: su email; sin email, su nombre. */
const userLabel = (user: Pick<SystemUser, 'firstName' | 'lastName' | 'email'>): string => user.email?.trim() || fullName(user);

const DemoDataPanel = ({ currentUser }: DemoDataPanelProps) => {
  const users = useLiveData('users');
  const statuses = useLiveData('statuses');
  const services = useLiveData('services');

  const actor: Actor | null = currentUser ? { id: currentUser.id, name: fullName(currentUser) } : null;
  const { counts, runningAction, message, createDemoData, deleteDemoData } = useDemoData(actor);

  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [startDate, setStartDate] = useState(() => addDays(todayIso(), -DEFAULT_PAST_DAYS));
  const [dayCount, setDayCount] = useState(DEFAULT_DEMO_DAYS);
  const [housesPerDay, setHousesPerDay] = useState(DEFAULT_HOUSES_PER_DAY);
  // null = el usuario aún no tocó los status: va marcado el de una casa nueva.
  const [chosenStatusIds, setChosenStatusIds] = useState<string[] | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  // Todos los usuarios activos, como en el resto de la app: activo = no está
  // 'Inactive' (incluye a los invitados que aún no entran). Se listan por email,
  // que es único: dos usuarios pueden llamarse igual.
  const activeUsers = users
    .filter((user) => user.status !== 'Inactive')
    .sort((first, second) => userLabel(first).localeCompare(userLabel(second)));
  const normalStatuses = statusesForBusiness(statuses, 'Normal');
  const defaultStatusId = getNewHouseStatusId(normalStatuses);
  const selectedStatusIds = chosenStatusIds ?? (defaultStatusId ? [defaultStatusId] : []);
  // En el orden del catálogo, sin los status que ya no existen.
  const statusIds = normalStatuses.filter((status) => selectedStatusIds.includes(status.id)).map((status) => status.id);

  const assignees: TaskAssignee[] = activeUsers
    .filter((user) => selectedUserIds.includes(user.id))
    .map((user) => ({ userId: user.id, userName: fullName(user) }));

  const request: DemoDataRequest = normalizeDemoRequest({
    assignees,
    dayCount,
    housesPerDay,
    serviceIds: services.slice(0, DEMO_SERVICE_COUNT).map((service) => service.id),
    startDate,
    statusIds,
    today: todayIso(),
    inProgressStatusId: normalStatuses.find((status) => IN_PROGRESS_STATUS_NAME.test(status.name) && statusIds.includes(status.id))?.id ?? null,
  });
  const plan = buildDemoDataPlan(request);
  const plannedCounts = countDemoDataPlan(plan, assignees.length);
  const paidHouseCount = plan.houses.filter((housePlan) => housePlan.isPaid).length;
  const finishedHouseCount = plan.houses.filter((housePlan) => housePlan.workState === 'finished').length;
  const inProgressHouseCount = plan.houses.filter((housePlan) => housePlan.workState === 'inProgress').length;
  const lastDate = addDays(request.startDate, request.dayCount - 1);

  const existingTotal = counts ? totalDemoRecords(counts) : 0;
  const isBusy = runningAction !== null;
  const canCreate = Boolean(actor) && assignees.length > 0 && statusIds.length > 0 && Boolean(startDate) && !isBusy;
  const existingSummary = counts
    ? `Ahora hay ${counts.houses} casas, ${counts.payments} pagos, ${counts.tasks} tareas, ${counts.projects} proyectos y ${counts.customers} clientes de prueba.`
    : 'No se pudo contar los datos de prueba que hay ahora.';

  const handleToggleUser = (userId: string) => {
    setSelectedUserIds((currentIds) =>
      (currentIds.includes(userId) ? currentIds.filter((currentId) => currentId !== userId) : [...currentIds, userId]));
  };

  const handleToggleStatus = (statusId: string) => {
    setChosenStatusIds(statusIds.includes(statusId) ? statusIds.filter((currentId) => currentId !== statusId) : [...statusIds, statusId]);
  };

  const handleCreate = async () => {
    setIsConfirmingDelete(false);
    await createDemoData(request);
  };

  const handleDelete = async () => {
    setIsConfirmingDelete(false);
    await deleteDemoData();
  };

  return (
    <section className="ddp-card di-card spaced">
      <div className="di-panel-title-row">
        <FlaskConical className="ddp-title-icon" size={16} />
        <h2 className="di-panel-title">Datos de prueba para las tiendas</h2>
      </div>
      <p className="di-panel-desc">
        Crea casas, tareas y proyectos de prueba para que el revisor de App Store y Google Play vea contenido en la app
        móvil. Se guardan junto a los datos reales y se ven como trabajo normal: nada en pantalla dice que son de
        prueba, así que avisa a la oficina y asígnalos solo a las cuentas de prueba. Cuando la app esté publicada,
        bórralos todos con el botón de abajo.
      </p>

      <div className="ddp-field">
        <span className="di-label">Empleado asignado a las casas, tareas y pagos (los verá en su app)</span>
        <div className="ddp-users">
          {activeUsers.map((user) => (
            <label className="ddp-user" key={user.id}>
              <input
                checked={selectedUserIds.includes(user.id)}
                disabled={isBusy}
                onChange={() => handleToggleUser(user.id)}
                type="checkbox"
              />
              <span>{userLabel(user)}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="ddp-grid">
        <div className="ddp-field">
          <label className="di-label" htmlFor="ddp-start-date">Primer día</label>
          <DateInput className="di-input" disabled={isBusy} id="ddp-start-date" onChange={setStartDate} value={startDate} />
        </div>
        <div className="ddp-field">
          <label className="di-label" htmlFor="ddp-day-count">Días</label>
          <input
            className="di-input"
            disabled={isBusy}
            id="ddp-day-count"
            max={MAX_DEMO_DAYS}
            min={MIN_DEMO_DAYS}
            onBlur={() => setDayCount(request.dayCount)}
            onChange={(event) => setDayCount(Number(event.target.value))}
            type="number"
            value={dayCount}
          />
        </div>
        <div className="ddp-field">
          <label className="di-label" htmlFor="ddp-houses-per-day">Casas por día (máximo {MAX_HOUSES_PER_DAY})</label>
          <input
            className="di-input"
            disabled={isBusy}
            id="ddp-houses-per-day"
            max={MAX_HOUSES_PER_DAY}
            min={MIN_HOUSES_PER_DAY}
            onBlur={() => setHousesPerDay(request.housesPerDay)}
            onChange={(event) => setHousesPerDay(Number(event.target.value))}
            type="number"
            value={housesPerDay}
          />
        </div>
      </div>

      <div className="ddp-field">
        <span className="di-label">Status de las casas (se reparten según el avance de cada casa)</span>
        <div className="ddp-users">
          {normalStatuses.map((status) => (
            <label className="ddp-user" key={status.id}>
              <input
                checked={statusIds.includes(status.id)}
                disabled={isBusy}
                onChange={() => handleToggleStatus(status.id)}
                type="checkbox"
              />
              <span>{status.name}</span>
            </label>
          ))}
        </div>
      </div>

      <p className="ddp-summary">
        Se crearán {plannedCounts.houses} casas, {plannedCounts.tasks} tareas, {plannedCounts.projects} proyectos
        y {plannedCounts.customers} clientes, del {formatDate(request.startDate)} al {formatDate(lastDate)}, sin
        domingos. En la app del empleado: {finishedHouseCount} terminadas ({paidHouseCount} con su pago en Paid),{' '}
        {inProgressHouseCount} en curso hoy y el resto por hacer.
      </p>

      <div className="ddp-actions">
        <button className="di-btn-primary" disabled={!canCreate} onClick={handleCreate} type="button">
          {runningAction === 'creating' ? <Loader2 className="ddp-spin" size={14} /> : <FlaskConical size={14} />}
          Crear datos de prueba
        </button>
      </div>

      <div className="ddp-existing">
        <p className="ddp-existing-text">{existingSummary}</p>
        {isConfirmingDelete ? (
          <div className="ddp-actions">
            <button className="ddp-btn-danger" disabled={isBusy} onClick={handleDelete} type="button">
              <Trash2 size={14} /> Sí, borrar los {existingTotal} registros de prueba
            </button>
            <button className="di-btn-secondary" disabled={isBusy} onClick={() => setIsConfirmingDelete(false)} type="button">
              Cancelar
            </button>
          </div>
        ) : (
          <button
            className="ddp-btn-danger outline"
            disabled={isBusy || existingTotal === 0}
            onClick={() => setIsConfirmingDelete(true)}
            type="button"
          >
            {runningAction === 'deleting' ? <Loader2 className="ddp-spin" size={14} /> : <Trash2 size={14} />}
            Borrar todos los datos de prueba
          </button>
        )}
      </div>

      {message && <p className={`ddp-message ${message.kind}`}>{message.text}</p>}
    </section>
  );
};

export default DemoDataPanel;
