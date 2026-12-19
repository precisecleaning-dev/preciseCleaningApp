// Reportes de Quality Check ya FINALIZADOS: barra de periodo (fecha de la
// inspección) con las pestañas por estado actual de la casa y el buscador,
// tabla en escritorio o tarjetas en el teléfono (se dibuja solo una,
// useMediaQuery) y envío por WhatsApp, email o PDF. Desde aquí una casa solo
// se mueve a Quality Check, Recall o Invoice.
// SIN columnas de dinero: es para la manager de calidad, no para facturación.
// Lee la colección completa `qualityChecks` del store compartido: quien la monta
// paga esas lecturas (por eso Quality Check la abre solo bajo demanda).
import { useDeferredValue, useMemo, useState } from 'react';
import type { Property, QcReportRow, Role, SystemUser } from '../../../types/index';
import { useLiveCollection, useLiveData } from '../../../shared/data/liveCollections';
import { isHiddenByWindow, useFullHistory } from '../../../shared/data/propertiesWindow';
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery';
import { useStoredPeriod } from '../../../shared/hooks/useStoredPeriod';
import PeriodBar from '../../../components/PeriodBar';
import { inPeriod, periodRange } from '../../../utils/periods';
import { displayClientName } from '../../../utils/customerDocs';
import { getRelationName } from '../../../utils/relations';
import { useRecallHouses, wasHouseInRecall } from '../../../utils/jobRecall';
import { statusNameOf } from '../../houses/services/houseStatus';
import ShareReportSheet from '../../../components/ShareReportSheet';
import StatusChangeModal from '../../../components/StatusChangeModal';
import type { QCPdfPlace, QCPdfTask } from '../../../utils/qcReportPdf';
import { useQcReportActions } from '../hooks/useQcReportActions';
import { getReportNotes, getReportScore, getReportTimeMs } from '../qcReports';
import QcReportCard from './QcReportCard';
import QcReportFilters from './QcReportFilters';
import QcReportSendButtons from './QcReportSendButtons';
import QcReportStatusPill from './QcReportStatusPill';
import QcReportTableRow from './QcReportTableRow';
import QcReportsTable from './QcReportsTable';
import './QcReportsSection.css';

interface QcReportsSectionProps {
  properties: Property[];
  /** Pestaña de Job Type: ¿la casa del reporte es de la pestaña elegida? */
  isHouseInJobTypeTab: (house: Property) => boolean;
  currentUser?: SystemUser | null;
  activeRole?: Role | null;
  isSuperAdmin?: boolean;
  /** Abre el detalle de la casa (el de Houses, encima de la vista). */
  onOpenHouseDetail?: (house: Property) => void;
}

/** Por debajo de este ancho la tabla (980 px) se cambia por tarjetas. */
const REPORT_CARDS_QUERY = '(max-width: 900px)';

const QcReportsSection = ({
  properties, isHouseInJobTypeTab, currentUser, activeRole, isSuperAdmin = false, onOpenHouseDetail,
}: QcReportsSectionProps) => {
  const { data: qualityCheckDocs, loaded: areReportsLoaded } = useLiveCollection('qualityChecks');
  const allReports = qualityCheckDocs as unknown as QcReportRow[];
  const customers = useLiveData('customers');
  const statuses = useLiveData('statuses');
  const teams = useLiveData('teams');
  const places: QCPdfPlace[] = useLiveData('places');
  const tasks: QCPdfTask[] = useLiveData('tasks');
  const isCardLayout = useMediaQuery(REPORT_CARDS_QUERY);
  // Casas que estuvieron alguna vez en Recall (status_history, con caché): se
  // marcan con "Recall" antes del cliente.
  const { recallHouseIds } = useRecallHouses(statuses);
  // Botón "Recalls": solo los reportes de casas que estuvieron en Recall.
  const [isShowingOnlyRecalls, setIsShowingOnlyRecalls] = useState(false);

  const [searchText, setSearchText] = useState('');
  // La caja responde al instante; el filtro de la tabla va un paso atrás.
  const deferredSearchText = useDeferredValue(searchText);
  // Periodo por la fecha de la inspección (se recuerda por navegador).
  const [reportsPeriod, setReportsPeriod] = useStoredPeriod('pc.qc.reports.period', 'month');
  const reportsPeriodRange = useMemo(() => periodRange(reportsPeriod), [reportsPeriod]);

  // Cambiar el status de la casa: mismo permiso que Invoices (módulo "Quality Check").
  const canChangePropertyStatus = isSuperAdmin
    || !!activeRole?.permissions?.find((permission) => permission.module === 'Quality Check')?.canEdit;

  // Nombres con las utilidades del proyecto: un cliente borrado sale como
  // "Cliente eliminado · xxxx" (nunca el id crudo) y el equipo se resuelve por
  // id o nombre, sin mayúsculas ni espacios de más.
  const getClientName = (clientIdOrName?: string): string => displayClientName(customers, clientIdOrName);
  const getTeamName = (teamId?: string | null): string => getRelationName(teams, teamId, 'Unassigned');

  const propertiesById = useMemo(() => new Map(properties.map((property) => [property.id, property] as const)), [properties]);
  const getPropertyForReport = (report: QcReportRow): Property | undefined => propertiesById.get(report.houseId);
  const getReportTeamName = (report: QcReportRow): string =>
    report.team || getTeamName(getPropertyForReport(report)?.teamId);

  // La misma regla de Recall que el QC Dashboard e Invoices (utils/jobRecall).
  const isReportFromRecallHouse = (report: QcReportRow): boolean =>
    wasHouseInRecall(report.houseId, statusNameOf(statuses, getPropertyForReport(report)?.statusId), recallHouseIds);

  const reportActions = useQcReportActions({
    statuses, places, tasks, currentUser, getClientName, getTeamName, getPropertyForReport,
  });

  // Solo FINALIZADOS, del más reciente al más viejo. Los de casas HOY en Recall
  // también salen (además de las tarjetas "Casas en Recall" de arriba; decisión
  // de Omar, 10/2026). Con la ventana de 12 meses, un reporte viejo cuya casa no
  // se cargó es historial oculto, no una casa borrada.
  const hasFullHistory = useFullHistory();
  const loadedPropertyIds = useMemo(() => new Set(properties.map((property) => property.id)), [properties]);
  const finishedReports = useMemo(() => allReports
    .filter((report) => report.status === 'Finished')
    .filter((report) => !isHiddenByWindow(hasFullHistory, loadedPropertyIds.has(report.houseId), getReportTimeMs(report)))
    .sort((firstReport, secondReport) => getReportTimeMs(secondReport) - getReportTimeMs(firstReport)),
  [allReports, hasFullHistory, loadedPropertyIds]);

  const normalizedSearchText = deferredSearchText.trim().toLowerCase();
  // Pestaña de Job Type, periodo y búsqueda (los totales de los botones salen de
  // aquí). Un reporte cuya casa ya no está cargada no se puede clasificar: se
  // queda visible en todas las pestañas para que no desaparezca.
  const filteredReports = finishedReports.filter((report) => {
    const reportHouse = propertiesById.get(report.houseId);
    if (reportHouse && !isHouseInJobTypeTab(reportHouse)) return false;
    if (!inPeriod(report.date, reportsPeriodRange)) return false;
    if (!normalizedSearchText) return true;
    return [getClientName(report.client), report.address, report.inspector, report.team, report.date]
      .some((searchableValue) => String(searchableValue ?? '').toLowerCase().includes(normalizedSearchText));
  });
  const recallReports = filteredReports.filter(isReportFromRecallHouse);
  // El botón "Recalls" cuenta CASAS (una casa puede tener varios reportes),
  // como el QC Dashboard cuenta trabajos (decisión de Omar, 10/2026).
  const recallHouseCount = new Set(recallReports.map((report) => report.houseId)).size;
  const visibleReports = isShowingOnlyRecalls ? recallReports : filteredReports;

  const emptyMessage = (() => {
    if (!areReportsLoaded) return 'Cargando reportes de calidad...';
    if (isCardLayout && visibleReports.length === 0) return 'No hay reportes para mostrar con estos filtros.';
    if (finishedReports.length === 0) {
      return 'Todavía no hay inspecciones finalizadas. Al terminar una inspección en Quality Check aparecerá aquí.';
    }
    if (visibleReports.length === 0) {
      return 'Ningún reporte coincide con los filtros. Limpia la búsqueda o cambia el periodo.';
    }
    return null;
  })();

  const renderSendButtons = (report: QcReportRow, layout: 'icons' | 'full') => (
    <QcReportSendButtons
      report={report}
      layout={layout}
      companyEmail={reportActions.branding.email ?? ''}
      isSharing={reportActions.sharingReportId === report.id}
      isSendingEmail={reportActions.sendingEmailReportId === report.id}
      isExporting={reportActions.exportingReportId === report.id}
      onShareWhatsApp={reportActions.handleShareWhatsApp}
      onSendEmail={reportActions.handleSendEmail}
      onExportPdf={reportActions.handleExportPdf}
    />
  );

  // Se busca la casa al tocar (la versión de este render, no una copia guardada).
  const canOpenReportHouse = (report: QcReportRow): boolean => !!onOpenHouseDetail && propertiesById.has(report.houseId);
  const handleOpenReportHouse = (report: QcReportRow) => {
    const house = getPropertyForReport(report);
    if (house) onOpenHouseDetail?.(house);
  };

  const renderStatusPill = (report: QcReportRow) => (
    <QcReportStatusPill
      house={getPropertyForReport(report)}
      statuses={statuses}
      isDisabled={reportActions.isSavingStatus || !canChangePropertyStatus}
      onChangeStatus={(house) => reportActions.openStatusModal(report, house)}
    />
  );

  return (
    <>
      <div className="qcrs-period">
        <PeriodBar period={reportsPeriod} onChange={setReportsPeriod}>
          <QcReportFilters
            reportCount={filteredReports.length}
            recallHouseCount={recallHouseCount}
            isShowingOnlyRecalls={isShowingOnlyRecalls}
            searchText={searchText}
            onShowOnlyRecallsChange={setIsShowingOnlyRecalls}
            onSearchTextChange={setSearchText}
          />
        </PeriodBar>
      </div>

      {isCardLayout ? (
        <div className="qcrs-cards-wrap">
          {emptyMessage !== null && <div className="qcrs-card-empty">{emptyMessage}</div>}
          {emptyMessage === null && visibleReports.map((report) => (
            <QcReportCard
              key={report.id}
              report={report}
              clientName={getClientName(report.client)}
              teamName={getReportTeamName(report)}
              notes={getReportNotes(report)}
              score={getReportScore(report, tasks)}
              sendButtons={renderSendButtons(report, 'full')}
              statusPill={renderStatusPill(report)}
              canOpenHouse={canOpenReportHouse(report)}
              wasInRecall={isReportFromRecallHouse(report)}
              onOpenHouse={handleOpenReportHouse}
            />
          ))}
        </div>
      ) : (
        <QcReportsTable emptyMessage={emptyMessage}>
          {visibleReports.map((report) => (
            <QcReportTableRow
              key={report.id}
              report={report}
              clientName={getClientName(report.client)}
              teamName={getReportTeamName(report)}
              notes={getReportNotes(report)}
              score={getReportScore(report, tasks)}
              sendButtons={renderSendButtons(report, 'icons')}
              statusPill={renderStatusPill(report)}
              canOpenHouse={canOpenReportHouse(report)}
              wasInRecall={isReportFromRecallHouse(report)}
              onOpenHouse={handleOpenReportHouse}
            />
          ))}
        </QcReportsTable>
      )}

      {reportActions.preparedShare && (
        <ShareReportSheet
          prepared={reportActions.preparedShare}
          clientName={reportActions.shareClientName}
          onClose={reportActions.closeShare}
        />
      )}

      {reportActions.statusModal && (
        <StatusChangeModal
          config={reportActions.statusModal}
          statuses={reportActions.allowedStatuses}
          note='Desde los reportes de calidad una casa solo puede moverse a "Quality Check", "Recall" o "Invoice".'
          onClose={reportActions.closeStatusModal}
        />
      )}
    </>
  );
};

export default QcReportsSection;
