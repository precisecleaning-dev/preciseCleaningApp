// Columnas de la vista Table del Pipeline: catálogo, las que salen de fábrica y
// cómo se resuelve una lista guardada (qué columnas se ven y en qué orden).
import type { PipelineTableColumnId } from '../../types/index';

export interface PipelineTableColumn {
  id: PipelineTableColumnId;
  label: string;
}

/** Todas las columnas disponibles, en el orden en que se ofrecen. */
export const PIPELINE_TABLE_COLUMNS: readonly PipelineTableColumn[] = [
  { id: 'jobType', label: 'Job Type' },
  { id: 'client', label: 'Client' },
  { id: 'address', label: 'Address' },
  { id: 'status', label: 'Status' },
  { id: 'scheduleDate', label: 'Schedule Date' },
  { id: 'receiveDate', label: 'Receive Date' },
  { id: 'team', label: 'Team' },
  { id: 'priority', label: 'Priority' },
  { id: 'service', label: 'Service' },
  { id: 'rooms', label: 'Rooms' },
  { id: 'bathrooms', label: 'Bathrooms' },
  { id: 'invoiceStatus', label: 'Invoice Status' },
  { id: 'note', label: 'Notes' },
  { id: 'officeNote', label: 'Office Notes' },
];

/** Columnas visibles de fábrica, en su orden. */
export const DEFAULT_PIPELINE_TABLE_COLUMN_IDS: readonly PipelineTableColumnId[] = [
  'jobType', 'client', 'address', 'status', 'scheduleDate', 'team', 'priority', 'note',
];

/** Lista guardada → columnas válidas y sin repetir, en ese orden. Sin lista
 *  guardada (o si quedó vacía), las de fábrica. */
export const resolvePipelineTableColumnIds = (savedColumnIds?: readonly string[] | null): PipelineTableColumnId[] => {
  const knownColumnIds = PIPELINE_TABLE_COLUMNS.map((column) => column.id);
  const validColumnIds = knownColumnIds.filter((columnId) => (savedColumnIds ?? []).includes(columnId));
  const orderedColumnIds = [...validColumnIds].sort((firstId, secondId) =>
    (savedColumnIds ?? []).indexOf(firstId) - (savedColumnIds ?? []).indexOf(secondId));
  return orderedColumnIds.length > 0 ? orderedColumnIds : [...DEFAULT_PIPELINE_TABLE_COLUMN_IDS];
};

export const pipelineTableColumnLabel = (columnId: PipelineTableColumnId): string =>
  PIPELINE_TABLE_COLUMNS.find((column) => column.id === columnId)?.label ?? columnId;
