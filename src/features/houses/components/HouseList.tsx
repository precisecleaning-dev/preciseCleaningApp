// ⭐ OVERVIEW / PIPELINE — la página de Houses: encabezado, filtros, periodo,
//    indicadores y la lista (tabla unificada o tarjetas, o el tablero), con su
//    propio estado de filtros. El detalle, el formulario y el cambio de status
//    los abre HousesView (props on*). Extraído de HousesView.
import { useCallback, useDeferredValue, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle, Briefcase, ChevronRight, Clock, CloudOff, FileSpreadsheet, FileText, Filter, Plus, Search, ShieldCheck,
  Settings2, Wrench,
} from "lucide-react";
import type { PipelineLayout, PipelineTableColumnId, Property, Status, SystemUser, UploadedOperationsSheet } from "../../../types/index";
import { propertiesService } from "../../../services/propertiesService";
import { logActivity } from "../../../services/activityLogService";
import { resolveCustomerName } from "../../../utils/customerDocs";
import { dateSortValue } from "../../../utils/dateFormat";
import { getRelationName } from "../../../utils/relations";
import { inPeriod, periodRange } from "../../../utils/periods";
import { useStoredPeriod } from "../../../shared/hooks/useStoredPeriod";
import { useJobFinancials } from "../../../utils/jobFinancials";
import { qcCounts, qcInfoFor, useQcRecords } from "../../../utils/jobQuality";
import { buildUnifiedGroups, type UnifiedGroup } from "../../../utils/unifiedRows";
import { useRecallHouses } from "../../../utils/jobRecall";
import { isRecallText } from "../../../utils/recallStatus";
import { usePendingById } from "../../../shared/hooks/usePendingById";
import { PHONE_QUERY, useMediaQuery } from "../../../shared/hooks/useMediaQuery";
import { useStableCallback } from "../../../shared/hooks/useStableCallback";
import MenuButton from "../../../shared/components/MenuButton";
import PeriodBar from "../../../components/PeriodBar";
import KpiGrid from "../../../components/KpiGrid";
import UnifiedJobsTable from "../../../components/UnifiedJobsTable";
import PipelineBoardView from "../../../components/PipelineBoardView";
import PipelineStatusFilter from "./PipelineStatusFilter";
import PipelineJobTypeSection from "./PipelineJobTypeSection";
import PipelineLayoutSwitch from "./PipelineLayoutSwitch";
import PipelineTable from "./PipelineTable";
import PipelineTableColumnsModal from "./PipelineTableColumnsModal";
import { usePipelineTableColumns } from "../hooks/usePipelineTableColumns";
import { usePipelineLayout } from "../hooks/usePipelineLayout";
import PipelineKpiCard from "../../../components/PipelineKpiCard";
import HistoryWindowNotice from "../../../components/HistoryWindowNotice";
import type { StatusModalConfig } from "../../../components/StatusChangeModal";
import { changeHouseStatus } from "../services/houseStatus";
import { findStatusInIndex, useHouseCatalogs } from "../hooks/useHouseCatalogs";
import type { HouseAccess } from "../hooks/useHouseAccess";
import type { FormVisibilityConfig } from "../houseFieldConfig";
import JobCard from "./JobCard";
import StatusPillSelector from "./StatusPillSelector";
import PropertyDateFixTool from "./PropertyDateFixTool";
import MyHistoryModal from "./MyHistoryModal";
import RepairClientsModal from "./RepairClientsModal";
import OperationsSheetDialog from "./OperationsSheetDialog";
import VirtualItems from "../../../shared/components/VirtualItems";
import BusinessTabs from "../../../shared/components/BusinessTabs";
import { useJobTypeTabs } from "../../../shared/hooks/useJobTypeTabs";
import {
  cavalryClientKeys, houseJobTypeIds, houseJobTypes, statusBusinessOfJobType, statusesForJobType, statusesForJobTypes,
} from "../../../shared/utils/businesses";

// ⭐ Valor del filtro para "casas sin status" (no choca con ningún nombre real)
const NO_STATUS_FILTER = "__NO_STATUS__";
/** Vistas que ofrece el Pipeline. */
const PIPELINE_LAYOUTS: readonly PipelineLayout[] = ["table", "pipeline", "board"];

// ⭐ PERF: la lista de trabajos se pinta por bloques. Renderizar miles de
//    filas de golpe era lo que hacía sentir la vista lenta al abrir.
const JOBS_PAGE_SIZE = 50;

// Dentro del mismo día, por hora de entrada (agenda del día).
const timeSortValue = (t?: string) => {
  const s = String(t || "").trim();
  const m = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return 24 * 60;
  let h = Number(m[1]) % (m[3] ? 12 : 24);
  if (m[3] && /PM/i.test(m[3])) h += 12;
  return h * 60 + Number(m[2]);
};

// ⭐ Orden por fecha (scheduleDate) DESCENDENTE: de la más reciente a la más antigua.
//    Sin fecha => al final. Tolerante a formatos mixtos (ISO y DD/MM). Con
//    `byTime`, el mismo día va por hora de entrada.
// Las claves se calculan una vez por casa: convertir la fecha en cada comparación
// del sort era lo que más pesaba al pasar a Year (~3,600 casas).
const sortByDateDesc = (list: Property[], byTime = false) =>
  list
    .map((p) => ({ p, day: dateSortValue(p.scheduleDate), time: byTime ? timeSortValue(p.timeIn) : 0 }))
    .sort((a, b) => b.day - a.day || a.time - b.time)
    .map((x) => x.p);

interface HouseListProps {
  viewMode: "table" | "board";
  properties: Property[];
  currentUser?: SystemUser | null;
  isSuperAdmin?: boolean;
  access: HouseAccess;
  /** Para recalcular la lista cuando cambia "Configure Fields". */
  formConfig: FormVisibilityConfig;
  onOpenMenu: () => void;
  isOnline: boolean;
  pendingTotal: number;
  draftsCount: number;
  onOpenDrafts: () => void;
  onNewJob: () => void;
  onOpenDetail: (house: Property) => void;
  onEdit: (house: Property) => void;
  onDelete: (house: Property) => void;
  onPhotosFromCard: (house: Property, which: "before" | "after") => void;
  onRequestStatus: (cfg: StatusModalConfig) => void;
}

const HouseList = ({
  viewMode, properties, currentUser, isSuperAdmin, access, formConfig, onOpenMenu, isOnline, pendingTotal,
  draftsCount, onOpenDrafts, onNewJob, onOpenDetail, onEdit, onDelete, onPhotosFromCard, onRequestStatus,
}: HouseListProps) => {
  const {
    statuses, statusesLoaded, teams, priorities, services, customersList, customersLoaded, statusIndex, findStatusOf,
    getClientName, isHiddenPipelineStatus, logLabel,
  } = useHouseCatalogs();
  const {
    canAdd, canEdit, canDelete, userScope, allowedStatusIds, photosUnlockedFor, isFieldRO, isVisible,
    isElementVisible, isStatusVisibleForRole, canSeeOfficeNotes,
  } = access;
  // ⭐ PERF: clave estable del arreglo para las dependencias de los useMemo.
  const allowedStatusKey = allowedStatusIds.join(",");

  const [activeFilter, setActiveFilter] = useState("All");
  // Pestañas de arriba = Job Types del catálogo. Una casa aparece en las de sus
  // Service Types (sin ninguno: Cavalry por su cliente, o Normal). Por ahora
  // solo separan el tablero (Pipeline). Sus columnas son los status de la
  // empresa de esa pestaña: Cavalry tiene los suyos y el resto usa los de Normal.
  // La primera pestaña, "All", muestra todas las casas con los status de todas.
  const { jobTypes, jobTypeTab, isAllJobTypesTab } = useJobTypeTabs();
  const business = statusBusinessOfJobType(jobTypeTab);
  const separateBusiness = viewMode === "board";
  const cavalryKeys = useMemo(() => cavalryClientKeys(customersList), [customersList]);
  // Al cambiar de pestaña se quita el filtro de la tarjeta KPI: ese status puede no existir en la otra.
  const [filterJobTypeTab, setFilterJobTypeTab] = useState(jobTypeTab);
  if (filterJobTypeTab !== jobTypeTab) {
    setFilterJobTypeTab(jobTypeTab);
    setActiveFilter("All");
  }
  // Vista del Pipeline: "table" (tabla), "pipeline" (columnas por status, la de
  // siempre) o "board" (una sección por Job Type, cada una con su filtro de status).
  const [pipelineLayout, setPipelineLayout] = usePipelineLayout(PIPELINE_LAYOUTS);
  const isBoardLayout = viewMode === "board" && pipelineLayout === "board";
  const isTableLayout = viewMode === "board" && pipelineLayout === "table";
  // Columnas de la vista Table: cada usuario guarda las suyas ("Columns").
  const { columnIds: tableColumnIds, saveColumnIds: saveTableColumnIds } = usePipelineTableColumns(currentUser?.id, isTableLayout);
  const [isColumnsModalOpen, setIsColumnsModalOpen] = useState(false);
  const [isSavingColumns, setIsSavingColumns] = useState(false);
  const handleOpenColumnsModal = () => setIsColumnsModalOpen(true);
  const handleCloseColumnsModal = () => setIsColumnsModalOpen(false);
  const handleSaveTableColumns = async (nextColumnIds: PipelineTableColumnId[]) => {
    setIsSavingColumns(true);
    const wasSavedForUser = await saveTableColumnIds(nextColumnIds);
    setIsSavingColumns(false);
    setIsColumnsModalOpen(false);
    if (!wasSavedForUser) alert("The columns were saved on this browser only. They could not be saved to your user.");
  };
  // Al cambiar de vista se quita el filtro de status: en Board cada sección tiene el suyo.
  const handleSelectPipelineLayout = (nextLayout: PipelineLayout) => {
    setPipelineLayout(nextLayout);
    setActiveFilter("All");
  };
  const [houseFilter, setHouseFilter] = useState("All");
  const [invoiceFilter, setInvoiceFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  // ⭐ La caja de búsqueda responde al instante; el filtrado de miles de casas
  //    va un paso atrás, sin bloquear el teclado (React 19 useDeferredValue).
  const deferredSearch = useDeferredValue(searchTerm);
  const [priorityFilter, setPriorityFilter] = useState("All");

  // Cambios rápidos de una fila (status, equipo, billing): no bloquean las demás.
  const { pending: pendingRows, run: runRow } = usePendingById();
  // La tabla se pinta en cuanto llegan los statuses; el resto de los catálogos
  // sigue cargando en segundo plano (igual que antes).
  const isLoading = !statusesLoaded;

  // ⭐ REPARADOR DE VÍNCULOS: casas cuyo `client` no resuelve a ningún
  //    cliente (la auto-limpieza vieja borró la llave legacy). Se agrupan por
  //    id huérfano y se reasignan en lote al cliente correcto.
  const [isRepairOpen, setIsRepairOpen] = useState(false);
  const orphanClientGroups = useMemo(() => {
    if (customersList.length === 0) return [];
    const groups = new Map<string, { count: number; sample: string }>();
    for (const p of properties) {
      const key = String(p.client || "").trim();
      if (!key) continue;
      if (resolveCustomerName(customersList, key, "")) continue;
      const g = groups.get(key) || { count: 0, sample: "" };
      g.count += 1;
      if (!g.sample) g.sample = String(p.address || (p as Property & { note?: string }).note || "");
      groups.set(key, g);
    }
    return Array.from(groups.entries()).map(([id, g]) => ({ id, ...g }));
  }, [properties, customersList]);

  // ⭐ Filtra una lista de casas quitando las de status ocultos para el rol.
  const filterByVisibleStatus = <T extends Property>(list: T[]): T[] =>
    list.filter((prop) => {
      const st = findStatusOf(prop);
      return st ? isStatusVisibleForRole(st.id) : true;
    });

  // ⭐ MI HISTORIAL (features/houses/components/MyHistoryModal).
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  // ⭐ Pipeline → Excel: exportar la hoja Daily Operations y compararla con la app.
  const [isOperationsSheetOpen, setIsOperationsSheetOpen] = useState(false);
  // El Excel subido (y el filtro de la comparación) vive aquí y no en el
  // diálogo: al abrir un trabajo desde la comparación ("Open") el diálogo se
  // cierra, y al volver sigue el mismo archivo con el mismo filtro.
  const [uploadedOperationsSheet, setUploadedOperationsSheet] = useState<UploadedOperationsSheet | null>(null);

  // ⭐ PERF: este componente solo se monta en la página completa de Houses;
  //    en modo 'modals-only' (encima de Quality Check, Payroll, Invoices,
  //    Owner/Manager…) no se filtran ni agrupan las ~3,600 casas.
  const scopedProperties = useMemo(
    () =>
      properties.filter((prop) => {
        if (userScope !== "All") {
          if (!currentUser) return false;
          const isAssigned = prop.assignedWorkers?.includes(currentUser.id);
          const isSameTeam =
            currentUser.teamId && prop.teamId === currentUser.teamId;
          if (!isAssigned && !isSameTeam) return false;
        }

        // ⭐ Las casas SIN status asignado viven en su propio modulo ("No
        //    Status") y no aparecen en Overview ni en el tablero.
        //
        //    IMPORTANTE (bug de casas "desaparecidas"): esta exclusion SOLO se
        //    aplica si el catalogo de statuses ya cargo. Mientras `statuses`
        //    esta vacio —primer render, o si el onSnapshot falla por permisos—
        //    ninguna casa resuelve su status y la vista entera se vaciaba.
        //    Ante la duda se MUESTRA la casa: es preferible ver una casa de mas
        //    que perder trabajo agendado.
        if (statuses.length > 0 && !findStatusOf(prop)) return false;

        if (!isSuperAdmin && allowedStatusIds.length > 0) {
          const matchById = allowedStatusIds.includes(prop.statusId);
          const propStatus = findStatusOf(prop);
          const matchByName = propStatus
            ? allowedStatusIds.includes(propStatus.id)
            : false;
          if (!matchById && !matchByName) return false;
        }

        return true;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [properties, userScope, currentUser, isSuperAdmin, allowedStatusKey, statusIndex, statuses.length],
  );
  const propertiesWithScope = useMemo(
    () => (separateBusiness && !isAllJobTypesTab
      ? scopedProperties.filter((p) => houseJobTypeIds(p, cavalryKeys).includes(jobTypeTab))
      : scopedProperties),
    [scopedProperties, separateBusiness, isAllJobTypesTab, cavalryKeys, jobTypeTab],
  );
  // Columnas del tablero: status visibles para el rol y de la empresa elegida,
  // en el Form Order de esa empresa. Sin clientes todavía no se sabe qué casa
  // es de quién: el tablero espera.
  const boardLoading = !statusesLoaded || !customersLoaded;
  //    Cada Job Type usa los status que lo marcan en Settings → Status (sin
  //    ninguno, los de Normal). En "All" salen los de todos: los de Normal en
  //    su orden y después los que agregan los demás tipos.
  const jobTypeStatuses = isAllJobTypesTab
    ? statusesForJobTypes(statuses, jobTypes.map((jobType) => jobType.id), jobTypes)
    : statusesForJobType(statuses, jobTypeTab, jobTypes);
  const boardStatuses = boardLoading ? [] : jobTypeStatuses.filter((status) => isStatusVisibleForRole(status.id));
  // Casas de cada Job Type en su tablero, para el conteo de las pestañas. Una
  // casa con varios tipos cuenta en cada una de sus pestañas.
  const emptyBoardMessage = isAllJobTypesTab
    ? "Todavía no hay status para mostrar."
    : `Ningún status es de ${business} todavía. Márcalos en Settings → Status.`;
  // "All" cuenta cada casa del tablero una sola vez.
  const { businessCounts, allJobTypesCount } = useMemo(() => {
    const counts: Record<string, number> = {};
    let allCount = 0;
    if (!separateBusiness || boardLoading) return { businessCounts: counts, allJobTypesCount: allCount };
    const statusIdsByJobType = new Map(jobTypes.map((jobType) =>
      [jobType.id, new Set(statusesForJobType(statuses, jobType.id, jobTypes).map((status) => status.id))] as const));
    for (const p of scopedProperties) {
      const st = findStatusOf(p);
      if (!st || isHiddenPipelineStatus(p, true) || !isStatusVisibleForRole(st.id)) continue;
      allCount += 1;
      for (const jobTypeId of houseJobTypeIds(p, cavalryKeys)) {
        if (statusIdsByJobType.get(jobTypeId)?.has(st.id)) counts[jobTypeId] = (counts[jobTypeId] ?? 0) + 1;
      }
    }
    return { businessCounts: counts, allJobTypesCount: allCount };
    // findStatusOf e isHiddenPipelineStatus cambian con statusIndex; isStatusVisibleForRole, con el rol y formConfig
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [separateBusiness, boardLoading, scopedProperties, cavalryKeys, statusIndex, jobTypes, formConfig, currentUser?.roleId, isSuperAdmin]);
  // Casas por status (tarjetas KPI del tablero), en un solo recorrido. Se cuenta
  // por el status RESUELTO (findStatusInIndex: id o nombre, sin mayúsculas ni
  // espacios de más), la misma regla que usan el tablero y la pastilla.
  const statusCounts = useMemo(() => {
    const countByStatusId = new Map<string, number>();
    propertiesWithScope.forEach((property) => {
      const propertyStatusId = findStatusInIndex(statusIndex, property.statusId)?.id;
      if (propertyStatusId) countByStatusId.set(propertyStatusId, (countByStatusId.get(propertyStatusId) ?? 0) + 1);
    });
    return countByStatusId;
  }, [propertiesWithScope, statusIndex]);

  const uniqueHouses = useMemo(
    () =>
      Array.from(
        new Set(
          propertiesWithScope
            .filter((p) => !isHiddenPipelineStatus(p))
            .map((p) => `${p.client || "Unknown"}|${p.address || "Unknown"}`),
        ),
      )
        .map((str) => {
          const [client, address] = str.split("|");
          return { client, address };
        })
        .sort((a, b) => a.client.localeCompare(b.client)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [propertiesWithScope, statusIndex],
  );

  // ⭐ Filtros compartidos (status, casa, invoice, prioridad, búsqueda) para
  //    la tabla y el tablero.
  const passesListFilters = (p: Property) => {
    const st = findStatusOf(p);

    let passStatus = true;
    if (activeFilter === NO_STATUS_FILTER) passStatus = !st;
    else if (activeFilter !== "All") passStatus = st?.name === activeFilter;

    let passHouse = true;
    if (houseFilter !== "All")
      passHouse =
        `${p.client || "Unknown"}|${p.address || "Unknown"}` === houseFilter;

    let passInvoice = true;
    if (invoiceFilter !== "All")
      passInvoice = p.invoiceStatus === invoiceFilter;

    let passStatusFilter = true;
    if (statusFilter !== "All") {
      // Por el status resuelto (id o nombre, sin mayúsculas ni espacios de más).
      passStatusFilter = st?.id === statusFilter;
    }

    let passPriority = true;
    if (priorityFilter !== "All") {
      const prObj = priorities.find((pp) => pp.id === priorityFilter);
      passPriority =
        p.priorityId === priorityFilter ||
        (!!prObj && p.priorityId === prObj.name);
    }

    let passSearch = true;
    if (deferredSearch.trim()) {
      const q = deferredSearch.toLowerCase().trim();
      const addressMatch = (p.address || "").toLowerCase().includes(q);
      const clientName = getClientName(p.client);
      const clientMatch = clientName.toLowerCase().includes(q);
      // ⭐ Buscar también en las NOTAS: nota general, nota del empleado y
      //    generalNotes (registros importados de AppSheet).
      const pNotes = p as Property & { generalNotes?: string | null };
      const noteMatch = [
        pNotes.note,
        pNotes.employeeNote,
        pNotes.generalNotes,
      ].some((n) =>
        String(n || "")
          .toLowerCase()
          .includes(q),
      );
      // ⭐ El número de unidad/apto también es buscable
      const unitMatch = String(p.unit || "")
        .toLowerCase()
        .includes(q);
      passSearch = addressMatch || clientMatch || noteMatch || unitMatch;
    }

    return (
      passStatus &&
      passHouse &&
      passInvoice &&
      passStatusFilter &&
      passPriority &&
      passSearch
    );
  };

  // ⭐ OVERVIEW UNIFICADO — diseño "Precise Cleaning – Unified Jobs View".
  //    Operaciones, Quality Check, cobro y finanzas en UNA tabla. A diferencia
  //    de la antigua "Daily Jobs", aquí SÍ entran los trabajos en Quality Check
  //    e Invoice (el diseño muestra trabajos completados, pagados, con QC…).
  //    Quedan fuera solo los trabajos SIN status (tienen su módulo propio).
  //    El periodo (Day / Week / Month / Year / Custom) filtra la tabla y define
  //    la agrupación: Week → días, Month → semanas, Year → meses.
  const [period, setPeriod] = useStoredPeriod("pc.overview.period", "week");
  const range = useMemo(() => periodRange(period), [period]);
  // Solo la tabla del Overview (no el tablero) abre los listeners de
  // finanzas y QC.
  const unifiedEnabled = viewMode !== "board";
  const jobFin = useJobFinancials(unifiedEnabled);
  const qcRecords = useQcRecords(unifiedEnabled);
  const { recallHouseIds } = useRecallHouses(statuses, unifiedEnabled);

  const periodProperties = useMemo(
    () =>
      sortByDateDesc(
        filterByVisibleStatus(
          propertiesWithScope.filter(
            (p) =>
              !!findStatusOf(p) &&
              passesListFilters(p) &&
              inPeriod(p.scheduleDate, range),
          ),
        ),
        true,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      propertiesWithScope,
      statusIndex,
      range,
      activeFilter,
      houseFilter,
      invoiceFilter,
      statusFilter,
      priorityFilter,
      deferredSearch,
      customersList,
      priorities,
      formConfig,
      currentUser,
      isSuperAdmin,
    ],
  );

  const unifiedGroups = useMemo(
    () =>
      buildUnifiedGroups(periodProperties, range.groupBy, {
        getClientName: (p) => getClientName(p.client),
        getTeam: (p) => {
          const t = p.teamId ? teams.find((tm) => tm.id === p.teamId) : undefined;
          return t ? { name: t.name, color: t.color || "#64748b" } : null;
        },
        getStatusName: (p) => findStatusOf(p)?.name || "",
        getTypeName: (p) => getRelationName(services, p.serviceId, "Regular"),
        getNote: (p) =>
          String(
            p.note || (p as Property & { generalNotes?: string }).generalNotes || "",
          ).trim(),
        qcFor: (p) => qcInfoFor(p.id, p.statusId, statuses, qcRecords.latest),
        calc: jobFin.calc,
        sum: jobFin.sum,
      }),
    // getClientName/findStatusOf dependen de customersList y statusIndex
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [periodProperties, range.groupBy, teams, services, statuses, qcRecords.latest, jobFin.calc, jobFin.sum, customersList, statusIndex],
  );
  const periodQc = qcCounts(unifiedGroups.flatMap((g) => g.rows.map((r) => r.qc)));

  // Tarjetas (móvil): mismos grupos que la tabla, plegables y por bloques.
  const [cardCollapsed, setCardCollapsed] = useState<Set<string>>(new Set());
  const [cardShown, setCardShown] = useState<Record<string, number>>({});
  type JobEntry =
    | { kind: "group"; group: UnifiedGroup; open: boolean }
    | { kind: "job"; prop: Property }
    | { kind: "more"; key: string; shown: number; total: number };
  const jobEntries: JobEntry[] = unifiedGroups.flatMap((g): JobEntry[] => {
    const open = !cardCollapsed.has(g.key);
    const shown = cardShown[g.key] ?? JOBS_PAGE_SIZE;
    const out: JobEntry[] = [{ kind: "group", group: g, open }];
    if (open) {
      g.rows.slice(0, shown).forEach((r) => out.push({ kind: "job", prop: r.prop }));
      if (g.rows.length > shown)
        out.push({ kind: "more", key: g.key, shown, total: g.rows.length });
    }
    return out;
  });
  // Tarjetas del teléfono por ventana: en Month o Year son cientos.
  const renderJobEntry = (entry: JobEntry) => {
    if (entry.kind === "group") {
      return (
        <button
          type="button"
          key={`g-${entry.group.key}`}
          className="hv-cgroup"
          onClick={() => toggleJobGroup(entry.group.key)}
        >
          <span className="hv-cgroup-title">
            <ChevronRight
              size={16}
              className={`hv-cgroup-chevron${entry.open ? " open" : ""}`}
            />
            {entry.group.label}
            {entry.group.detail && (
              <span className="hv-cgroup-detail">
                {entry.group.detail}
              </span>
            )}
          </span>
          <span className="hv-cgroup-count">
            {entry.group.rows.length}
          </span>
        </button>
      );
    }
    if (entry.kind === "more") {
      return (
        <button
          key={`m-${entry.key}`}
          className="hv-cgroup-more"
          onClick={() => showMoreCards(entry.key)}
        >
          Mostrar más — viendo {entry.shown} de {entry.total}
        </button>
      );
    }
    const prop = entry.prop;
    return (
      <JobCard
        key={prop.id}
        prop={prop}
        clientName={getClientName(prop.client)}
        teams={teams}
        priorities={priorities}
        statuses={statuses}
        statusLocked={statusLocked}
        pending={pendingRows.has(prop.id)}
        showPhotos={cardPhotos && photosUnlockedFor(prop)}
        onOpen={rowOpen}
        onStatusChange={rowStatus}
        onRequestStatus={onRequestStatus}
        onPhotos={rowPhotos}
        onEdit={rowEditAllowed ? rowEdit : undefined}
        onDelete={rowDeleteAllowed ? rowDelete : undefined}
      />
    );
  };

  const toggleJobGroup = (key: string) =>
    setCardCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const showMoreCards = (key: string) =>
    setCardShown((c) => ({ ...c, [key]: (c[key] ?? JOBS_PAGE_SIZE) + 100 }));

  // ⭐ TABLERO (Pipeline): incluye Quality Check; solo oculta Invoice.
  const boardProperties = useMemo(
    () =>
      filterByVisibleStatus(
        sortByDateDesc(
          propertiesWithScope.filter((p) => !isHiddenPipelineStatus(p, true) && passesListFilters(p)),
        ),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      propertiesWithScope,
      statusIndex,
      activeFilter,
      houseFilter,
      invoiceFilter,
      statusFilter,
      priorityFilter,
      deferredSearch,
      customersList,
      priorities,
      formConfig,
      currentUser,
      isSuperAdmin,
    ],
  );

  // ⭐ Los tabs/columnas del dashboard también respetan la visibilidad por rol.
  const dashboardTabs = statuses
    .filter((st) => st.showInDashboard && isStatusVisibleForRole(st.id))
    .sort(
      (a, b) => Number(a.dashboardOrder || 0) - Number(b.dashboardOrder || 0),
    );

  // ⭐ Edición EN LÍNEA desde la tabla del Overview (Team y Billing), con el
  //    mismo cuidado que el status: respeta permisos y "solo lectura" del
  //    campo, deja rastro en la bitácora y actualiza la lista al instante.
  //    No bloquea la lista: el listener muestra el cambio al instante y la
  //    fila queda marcada hasta que el servidor confirma (usePendingById).
  const handleQuickFieldChange = (
    prop: Property,
    field: "teamId" | "invoiceStatus",
    value: string,
  ) => {
    if (isFieldRO(field)) {
      alert("Este campo es de SOLO LECTURA para tu rol.");
      return;
    }
    const before = String(prop[field] || "");
    if (before === value) return;
    const label = (v: string) =>
      field === "teamId"
        ? teams.find((t) => t.id === v)?.name || (v ? v : "Unassigned")
        : v || "(sin status de invoice)";
    runRow(
      prop.id,
      async () => {
        await propertiesService.update(prop.id, field === "teamId" ? { teamId: value } : { invoiceStatus: value });
        logActivity({
          action: "update",
          module: "Houses",
          user: currentUser,
          targetId: prop.id,
          targetLabel: logLabel(prop),
          changes: [{ field, before: label(before), after: label(value) }],
        });
      },
      field === "teamId" ? "Failed to update team." : "Failed to update invoice status.",
    );
  };

  const handleQuickStatusChange = (propertyId: string, newStatusId: string) => {
    // ⭐ Respeta la config "Solo lectura" del campo Job Status para el rol activo:
    //    bloquea TODAS las vías de cambio (pills, banner del detalle y drag del board).
    if (isFieldRO("statusId")) {
      alert("El status del trabajo es de SOLO LECTURA para tu rol.");
      return;
    }
    const prev = properties.find((p) => p.id === propertyId);
    // ⭐ La casa (con el sello de Invoice si aplica) y su status_history en
    //    un solo batch; la bitácora después (features/houses/services/houseStatus.ts).
    runRow(
      propertyId,
      () =>
        changeHouseStatus({ id: propertyId, statusId: prev?.statusId ?? "" }, newStatusId, {
          statuses,
          actor: currentUser,
          source: "houses",
          module: "Houses",
          label: logLabel(prev),
        }),
      "Failed to update job status.",
    );
  };

  const kpiIcons = [Briefcase, Clock, ShieldCheck, AlertTriangle];
  /** Trabajos de un status en el tablero (por id y, en casas viejas, por nombre). */
  const getBoardStatusCount = (status: Status) => statusCounts.get(status.id) ?? 0;
  /** Filtra el tablero por ese status; si ya estaba filtrado, lo quita. */
  const handleToggleStatusFilter = (status: Status) =>
    setActiveFilter(activeFilter === status.name ? "All" : status.name);
  /** Filtro de status del Pipeline (PipelineStatusFilter): null = todos. */
  const handleSelectBoardStatus = (status: Status | null) => setActiveFilter(status ? status.name : "All");
  //    Sin "Invoice": el tablero no tiene esa columna (las facturadas no se muestran).
  const filterStatuses = boardStatuses.filter((status) => status.name?.toLowerCase() !== "invoice");
  // Vista Board: una sección por Job Type. En "All", los tipos con trabajos; en
  // la pestaña de un tipo, solo ese. Cada sección usa los status de su tipo.
  const boardSections = isBoardLayout && !boardLoading
    ? jobTypes
      .filter((jobType) => (isAllJobTypesTab ? (businessCounts[jobType.id] ?? 0) > 0 : jobType.id === jobTypeTab))
      .map((jobType) => ({
        jobType,
        properties: boardProperties.filter((property) => houseJobTypeIds(property, cavalryKeys).includes(jobType.id)),
        statuses: statusesForJobType(statuses, jobType.id, jobTypes)
          .filter((status) => isStatusVisibleForRole(status.id) && status.name?.toLowerCase() !== "invoice"),
      }))
    : [];
  const getPropertyJobTypes = (property: Property) => houseJobTypes(property, cavalryKeys, jobTypes);
  const selectedBoardStatusId = filterStatuses.find((status) => status.name === activeFilter)?.id ?? null;

  // ⭐ Lista del Overview (tabla y tarjetas con memo): handlers con identidad
  //    fija, así escribir en el formulario de la casa no vuelve a dibujarla.
  const isPhone = useMediaQuery(PHONE_QUERY);
  const rowOpen = useStableCallback((p: Property) => onOpenDetail(p));
  const rowEdit = useStableCallback((p: Property) => onEdit(p));
  const rowDelete = useStableCallback((p: Property) => onDelete(p));
  const rowStatus = useStableCallback(handleQuickStatusChange);
  const rowTeam = useStableCallback((p: Property, v: string) => handleQuickFieldChange(p, "teamId", v));
  const rowBilling = useStableCallback((p: Property, v: string) => handleQuickFieldChange(p, "invoiceStatus", v));
  const rowPhotos = useStableCallback((p: Property, which: "before" | "after") => onPhotosFromCard(p, which));
  const rowEditAllowed = !!canEdit && isVisible("admin") && isElementVisible("btn_editDetails");
  const rowDeleteAllowed = !!canDelete && isVisible("admin") && isElementVisible("btn_deleteProperty");
  const cardPhotos = isVisible("media") && isElementVisible("btn_tabMedia") && isElementVisible("card_photos");
  const isOperationsSheetButtonVisible =
    viewMode === "board" && isVisible("financial") && isElementVisible("btn_operationsSheet");
  const statusLocked = !canEdit || !isVisible("workflow") || isFieldRO("statusId");
  const renderRowStatus = useCallback(
    (prop: Property) => (
      <StatusPillSelector
        currentStatusId={prop.statusId}
        statuses={statuses}
        onChange={(newId) => rowStatus(prop.id, newId)}
        disabled={statusLocked}
        onRequestOpen={onRequestStatus}
        modalTitle={getClientName(prop.client)}
        modalSubtitle={prop.address}
      />
    ),
    // getClientName solo cambia con customersList
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [statuses, statusLocked, rowStatus, customersList],
  );
  // Cierra la ventana del Excel y abre el detalle del trabajo elegido.
  const handleOpenHouseFromOperationsSheet = (house: Property) => {
    setIsOperationsSheetOpen(false);
    onOpenDetail(house);
  };
  const wasRecall = useCallback(
    (prop: Property) => recallHouseIds.has(prop.id) || isRecallText(findStatusOf(prop)?.name || prop.statusId),
    // findStatusOf solo cambia con statusIndex
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recallHouseIds, statusIndex],
  );

  // Contenido del Pipeline según la vista elegida. Se arma aquí (y no con
  // ternarios dentro del JSX) porque son tres casos.
  // ⭐ isOfficeNoteVisible: las notas internas solo llegan al tablero si el rol
  //    puede verlas. Se decide AQUI, no dentro de la tarjeta, para que el dato
  //    no se pase siquiera al componente cuando no hay permiso.
  const sharedBoardProps = {
    teams,
    priorities,
    getClientName,
    getPropertyJobTypes,
    onOpenPropertyDetail: onOpenDetail,
    onStatusChange: handleQuickStatusChange,
    canChangeStatus: !!canEdit,
    isOfficeNoteVisible: canSeeOfficeNotes(),
  };
  let pipelineContent: ReactNode = (
    <PipelineBoardView properties={boardProperties} statuses={boardStatuses} {...sharedBoardProps} />
  );
  if (isBoardLayout) {
    pipelineContent = boardSections.length > 0
      ? boardSections.map((section) => (
        <PipelineJobTypeSection
          key={section.jobType.id}
          jobType={section.jobType}
          properties={section.properties}
          statuses={section.statuses}
          {...sharedBoardProps}
        />
      ))
      : !boardLoading && <p className="hv-board-empty">No jobs to show.</p>;
  } else if (!boardLoading && boardStatuses.length === 0) {
    pipelineContent = <p className="hv-board-empty">{emptyBoardMessage}</p>;
  } else if (pipelineLayout === "table") {
    // Los mismos trabajos que el tablero: los que caen en un status de la pestaña.
    const tableProperties = boardProperties.filter((property) => {
      const propertyStatus = findStatusOf(property);
      return !!propertyStatus && filterStatuses.some((status) => status.id === propertyStatus.id);
    });
    pipelineContent = (
      <PipelineTable
        properties={tableProperties}
        columnIds={tableColumnIds}
        statuses={boardStatuses}
        services={services}
        {...sharedBoardProps}
      />
    );
  }

  return (
    <>
      {/* DASHBOARD HEADER */}
      <header className="main-header dashboard-header-container hv-header">
        <div className="view-header-title-group">
          <MenuButton onClick={onOpenMenu} />
          <div>
            <h1 className="hv-title">Overview</h1>
            <p className="hv-subtitle">
              {viewMode === "board"
                ? "General operations overview"
                : "Operations, billing & quality in one place"}
            </p>
          </div>
        </div>

        <div className="dashboard-actions-wrapper hv-header-actions">
          {(!isOnline || pendingTotal > 0) && (
            <div
              title={
                isOnline ? "Subiendo fotos pendientes…" : "Sin conexión"
              }
              className={`hv-sync-badge ${isOnline ? "online" : "offline"}`}
            >
              <CloudOff size={14} />{" "}
              {isOnline ? `${pendingTotal} por subir` : "Offline"}
            </div>
          )}

          <div className="search-box-container hv-search-box">
            <Search size={16} color="#9ca3af" />
            <input
              type="text"
              placeholder="Buscar cliente o dirección"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="hv-search-input"
            />
          </div>

          {/* ⭐ Excel de operaciones: solo en el Pipeline, para quien ve las
              finanzas (grupo Financial de Houses: montos y nómina) y con el
              botón activo en Configure Fields. */}
          {isOperationsSheetButtonVisible && (
            <button
              type="button"
              className="hv-btn-header"
              onClick={() => setIsOperationsSheetOpen(true)}
              title="Export the Daily Operations Excel or compare it with the app"
            >
              <FileSpreadsheet size={16} /> Excel
            </button>
          )}

          {isElementVisible("btn_myHistory") && (
            <button
              type="button"
              className="hv-btn-header"
              onClick={() => setIsHistoryOpen(true)}
              title="Historial de casas asignadas a mí"
            >
              <Clock size={16} /> Mi historial
            </button>
          )}

          {canAdd && (
              <>
                <button
                  className="add-btn-mobile hv-btn-add"
                  onClick={onNewJob}
                >
                  <Plus size={16} /> New Job
                </button>
                {/* ⭐ Borradores: órdenes que salieron del formulario sin
                    guardarse; se retoman con todos sus campos. */}
                {draftsCount > 0 && (
                  <button
                    onClick={onOpenDrafts}
                    className="hv-drafts-btn"
                  >
                    <FileText size={16} /> Borradores ({draftsCount})
                  </button>
                )}
                {/* ⭐ Reparador de vínculos rotos casa↔cliente */}
                {canEdit && orphanClientGroups.length > 0 && (
                  <button
                    onClick={() => setIsRepairOpen(true)}
                    className="hv-drafts-btn"
                    title="Casas cuyo cliente no se encuentra"
                  >
                    <Wrench size={16} /> Reparar clientes ({orphanClientGroups.length})
                  </button>
                )}
                {/* ⭐ Fechas guardadas en un formato viejo (solo aparece si hay alguna) */}
                {canEdit && (
                  <PropertyDateFixTool
                    properties={properties}
                    getClientName={getClientName}
                    hideWhenClean
                  />
                )}
              </>
            )}
        </div>
      </header>

      {viewMode === "board" && (
        <div className="pls-row">
          <BusinessTabs jobTypes={jobTypes} selectedJobTypeId={jobTypeTab} counts={boardLoading ? undefined : businessCounts} allCount={allJobTypesCount} />
          <div className="pls-actions">
            {isTableLayout && (
              <button type="button" className="pls-columns-btn" onClick={handleOpenColumnsModal}>
                <Settings2 size={15} /> Columns
              </button>
            )}
            <PipelineLayoutSwitch layouts={PIPELINE_LAYOUTS} selectedLayout={pipelineLayout} onSelectLayout={handleSelectPipelineLayout} />
          </div>
        </div>
      )}

      {isColumnsModalOpen && (
        <PipelineTableColumnsModal
          columnIds={tableColumnIds}
          isOfficeNoteVisible={canSeeOfficeNotes()}
          isSaving={isSavingColumns}
          onSave={handleSaveTableColumns}
          onClose={handleCloseColumnsModal}
        />
      )}

      <HistoryWindowNotice />

      {/* ⭐ Overview unificado: barra de periodo + bandas Operations y
          Quality check (diseño "Unified Jobs View"). El tablero Pipeline
          conserva sus KPIs de siempre. */}
      {viewMode !== "board" && (
        <>
          <PeriodBar
            period={period}
            onChange={setPeriod}
            trailingActions={
                    <div className="property-select-container">
                      <button
                        onClick={() => setIsFilterMenuOpen(!isFilterMenuOpen)}
                        className="hv-btn-filters"
                      >
                        <Filter size={16} /> Filters{" "}
                        {(houseFilter !== "All" ||
                          invoiceFilter !== "All" ||
                          statusFilter !== "All" ||
                          priorityFilter !== "All") && (
                            <span className="hv-filter-badge-dot">!</span>
                          )}
                      </button>
                      {isFilterMenuOpen && (
                        <div className="hv-filter-dropdown">
                          <div>
                            <label className="hv-filter-field-label">
                              Status
                            </label>
                            <select
                              className="hv-filter-select"
                              value={statusFilter}
                              onChange={(e) =>
                                setStatusFilter(e.target.value)
                              }
                            >
                              <option value="All">All Statuses</option>
                              {statuses.map((st) => (
                                <option key={st.id} value={st.id}>
                                  {st.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="hv-filter-field-label">
                              Priority
                            </label>
                            <select
                              className="hv-filter-select"
                              value={priorityFilter}
                              onChange={(e) =>
                                setPriorityFilter(e.target.value)
                              }
                            >
                              <option value="All">All Priorities</option>
                              {priorities.map((pr) => (
                                <option key={pr.id} value={pr.id}>
                                  {pr.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="hv-filter-field-label">
                              Property
                            </label>
                            <select
                              className="hv-filter-select"
                              value={houseFilter}
                              onChange={(e) => setHouseFilter(e.target.value)}
                            >
                              <option value="All">All Properties</option>
                              {uniqueHouses.map((h) => (
                                <option
                                  key={`${h.client}|${h.address}`}
                                  value={`${h.client}|${h.address}`}
                                >
                                  {getClientName(h.client)} - {h.address}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="hv-filter-field-label">
                              Invoice Status
                            </label>
                            <select
                              className="hv-filter-select"
                              value={invoiceFilter}
                              onChange={(e) =>
                                setInvoiceFilter(e.target.value)
                              }
                            >
                              <option value="All">All Invoices</option>
                              <option value="Pre-Paid">Pre-Paid</option>
                              <option value="Pending">Pending</option>
                              <option value="Paid">Paid</option>
                              <option value="Needs Invoice">
                                Needs Invoice
                              </option>
                            </select>
                          </div>
                        </div>
                      )}
                    </div>
            }
          />
          <KpiGrid
            label="Indicadores"
            groups={[
              ...(isElementVisible("card_kpis")
                ? [
                    {
                      key: "ops",
                      title: "Operations",
                      color: "#1d3fcf",
                      tiles: (dashboardTabs.length > 0
                        ? dashboardTabs
                        : statuses.filter((st) => isStatusVisibleForRole(st.id)).slice(0, 4)
                      ).map((status) => {
                        const isActive = activeFilter === status.name;
                        return {
                          key: status.id,
                          label: status.name,
                          value: isLoading
                            ? "…"
                            : getBoardStatusCount(status).toLocaleString("en-US"),
                          sub: isActive ? "Filtering ✓" : "jobs now",
                          active: isActive,
                          onClick: () => setActiveFilter(isActive ? "All" : status.name),
                          title: isActive ? "Click para limpiar filtro" : `Filtrar por ${status.name}`,
                        };
                      }),
                    },
                  ]
                : []),
              {
                key: "qc",
                title: "Quality check",
                color: "#047857",
                tiles: [
                  { key: "passed", label: "Passed", value: String(periodQc.passed), tone: "good" as const, sub: "this period" },
                  { key: "failed", label: "Re-clean", value: String(periodQc.failed), tone: "bad" as const, sub: "this period" },
                  { key: "pending", label: "QC pending", value: String(periodQc.pending), tone: "warn" as const, sub: "this period" },
                ],
              },
            ]}
          />
        </>
      )}

      {viewMode === "board" && !isBoardLayout && isElementVisible("card_kpis") && (
        <div className="dash-grid hv-kpi-grid">
          {boardLoading ? (
            <div className="hv-loading-text">Loading metrics...</div>
          ) : (
            boardStatuses.slice(0, 4).map((status, statusIndex) => (
              <PipelineKpiCard
                key={status.id}
                status={status}
                jobCount={getBoardStatusCount(status)}
                icon={kpiIcons[statusIndex % kpiIcons.length]}
                isActive={activeFilter === status.name}
                onToggleFilter={handleToggleStatusFilter}
              />
            ))
          )}
        </div>
      )}

      {/* Filtro de status: todos los status de la pestaña (las tarjetas de arriba solo traen cuatro). */}
      {viewMode === "board" && !isBoardLayout && !boardLoading && filterStatuses.length > 0 && (
        <PipelineStatusFilter
          statuses={filterStatuses}
          selectedStatusId={selectedBoardStatusId}
          getStatusCount={getBoardStatusCount}
          onSelectStatus={handleSelectBoardStatus}
        />
      )}

      {viewMode === "board" ? pipelineContent : (
        <>

          {/* ⭐ Tabla unificada (escritorio) o tarjetas (móvil): solo se
              dibuja una de las dos (useMediaQuery, mismo corte que el CSS). */}
          <div className="hv-unified">
            {!isPhone ? (
            <div className="hv-unified-table">
              <UnifiedJobsTable
                groups={unifiedGroups}
                loading={isLoading}
                emptyText="No jobs in this period. Use ← → or Today to move the period."
                renderStatus={renderRowStatus}
                onOpen={rowOpen}
                onOpenQc={rowOpen}
                onEdit={rowEditAllowed ? rowEdit : undefined}
                onDelete={rowDeleteAllowed ? rowDelete : undefined}
                teams={teams}
                onTeamChange={canEdit && !isFieldRO("teamId") ? rowTeam : undefined}
                onBillingChange={canEdit && !isFieldRO("invoiceStatus") ? rowBilling : undefined}
                wasRecall={wasRecall}
                pendingIds={pendingRows}
              />
            </div>
            ) : (
            /* ====== VISTA TARJETAS (MÓVIL - estilo AppSheet) ====== */
            <div className="hv-panel-card hv-unified-cards">
              {isLoading || periodProperties.length === 0 ? (
                <div className="jobs-cards-wrap">
                  {isLoading ? (
                    <div className="hv-cards-empty">Loading database...</div>
                  ) : (
                    <div className="hv-cards-empty italic">
                      No jobs in this period.
                    </div>
                  )}
                </div>
              ) : (
                <VirtualItems className="jobs-cards-wrap" items={jobEntries} estimate={190} renderItem={renderJobEntry} />
              )}
            </div>
            )}
          </div>
        </>
      )}

      {/* ⭐ MI HISTORIAL — casas asignadas al usuario (habilitado por rol) */}
      {isHistoryOpen && (
        <MyHistoryModal
          properties={properties}
          currentUser={currentUser}
          statuses={statuses}
          getClientName={getClientName}
          onOpenHouse={(p) => {
            setIsHistoryOpen(false);
            onOpenDetail(p);
          }}
          onClose={() => setIsHistoryOpen(false)}
        />
      )}

      {isOperationsSheetOpen && (
        <OperationsSheetDialog
          jobs={propertiesWithScope}
          businessName={business}
          canSeeOfficeNotes={canSeeOfficeNotes()}
          uploadedSheet={uploadedOperationsSheet}
          onUploadedSheetChange={setUploadedOperationsSheet}
          onOpenHouse={handleOpenHouseFromOperationsSheet}
          onClose={() => setIsOperationsSheetOpen(false)}
        />
      )}

      {/* --- MODAL: REPARADOR DE VÍNCULOS CASA↔CLIENTE --- */}
      {isRepairOpen && (
        <RepairClientsModal
          groups={orphanClientGroups}
          properties={properties}
          customers={customersList}
          currentUser={currentUser}
          onClose={() => setIsRepairOpen(false)}
        />
      )}
    </>
  );
};

export default HouseList;
