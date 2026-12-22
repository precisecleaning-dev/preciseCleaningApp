// Diálogo "Configure columns" de la vista Table del Pipeline: se marca qué
// columnas se ven y se ordenan con las flechas. Trabaja sobre una copia: nada
// cambia hasta tocar Save.
import { useId, useState } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import type { PipelineTableColumnId } from '../../../types/index';
import {
  DEFAULT_PIPELINE_TABLE_COLUMN_IDS, PIPELINE_TABLE_COLUMNS, pipelineTableColumnLabel,
} from '../pipelineTableColumns';
import './PipelineTableColumnsModal.css';

interface PipelineTableColumnsModalProps {
  /** Columnas visibles hoy, en su orden. */
  columnIds: readonly PipelineTableColumnId[];
  /** "Office Notes" solo se ofrece a quien puede verlas. */
  isOfficeNoteVisible: boolean;
  isSaving: boolean;
  onSave: (columnIds: PipelineTableColumnId[]) => void;
  onClose: () => void;
}

/** Orden de trabajo del diálogo: primero las visibles (en su orden) y luego las ocultas. */
const draftOrderFor = (visibleColumnIds: readonly PipelineTableColumnId[]): PipelineTableColumnId[] => [
  ...visibleColumnIds,
  ...PIPELINE_TABLE_COLUMNS.map((column) => column.id).filter((columnId) => !visibleColumnIds.includes(columnId)),
];

const PipelineTableColumnsModal = ({
  columnIds, isOfficeNoteVisible, isSaving, onSave, onClose,
}: PipelineTableColumnsModalProps) => {
  const titleId = useId();
  const [orderedColumnIds, setOrderedColumnIds] = useState<PipelineTableColumnId[]>(() => draftOrderFor(columnIds));
  const [visibleColumnIds, setVisibleColumnIds] = useState<PipelineTableColumnId[]>(() => [...columnIds]);

  const offeredColumnIds = orderedColumnIds.filter((columnId) => columnId !== 'officeNote' || isOfficeNoteVisible);
  const selectedColumnIds = orderedColumnIds.filter((columnId) => visibleColumnIds.includes(columnId));
  const canSave = selectedColumnIds.length > 0 && !isSaving;

  const handleToggleColumn = (columnId: PipelineTableColumnId) => {
    setVisibleColumnIds((currentIds) => (currentIds.includes(columnId)
      ? currentIds.filter((currentId) => currentId !== columnId)
      : [...currentIds, columnId]));
  };

  /** Mueve la columna un lugar entre las que se ofrecen (offset -1 = arriba, 1 = abajo). */
  const handleMoveColumn = (columnId: PipelineTableColumnId, offset: -1 | 1) => {
    const neighborId = offeredColumnIds[offeredColumnIds.indexOf(columnId) + offset];
    if (!neighborId) return;
    setOrderedColumnIds((currentIds) => currentIds.map((currentId) => {
      if (currentId === columnId) return neighborId;
      if (currentId === neighborId) return columnId;
      return currentId;
    }));
  };

  const handleResetColumns = () => {
    setOrderedColumnIds(draftOrderFor(DEFAULT_PIPELINE_TABLE_COLUMN_IDS));
    setVisibleColumnIds([...DEFAULT_PIPELINE_TABLE_COLUMN_IDS]);
  };
  const handleSave = () => onSave(selectedColumnIds);
  const handleOverlayClick = () => {
    if (!isSaving) onClose();
  };

  return (
    <div className="modal-overlay-centered" onClick={handleOverlayClick}>
      <div
        className="modal-50 ptc-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="ptc-header">
          <h3 className="ptc-title" id={titleId}>Configure columns</h3>
          <button type="button" className="ptc-close" aria-label="Close" disabled={isSaving} onClick={onClose}>
            <X size={22} />
          </button>
        </header>
        <div className="ptc-body">
          <p className="ptc-help">Check the columns you want to see and use the arrows to set their order. This is saved for your user only.</p>
          <ul className="ptc-list">
            {offeredColumnIds.map((columnId, columnIndex) => (
              <li key={columnId} className="ptc-item">
                <label className="ptc-check">
                  <input
                    type="checkbox"
                    checked={visibleColumnIds.includes(columnId)}
                    onChange={() => handleToggleColumn(columnId)}
                  />
                  {pipelineTableColumnLabel(columnId)}
                </label>
                <span className="ptc-moves">
                  <button
                    type="button"
                    className="ptc-move"
                    aria-label={`Move ${pipelineTableColumnLabel(columnId)} up`}
                    disabled={columnIndex === 0}
                    onClick={() => handleMoveColumn(columnId, -1)}
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    className="ptc-move"
                    aria-label={`Move ${pipelineTableColumnLabel(columnId)} down`}
                    disabled={columnIndex === offeredColumnIds.length - 1}
                    onClick={() => handleMoveColumn(columnId, 1)}
                  >
                    <ArrowDown size={15} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <footer className="ptc-footer">
          <button type="button" className="ptc-reset" disabled={isSaving} onClick={handleResetColumns}>Reset</button>
          <button type="button" className="ptc-cancel" disabled={isSaving} onClick={onClose}>Cancel</button>
          <button type="button" className="ptc-save" disabled={!canSave} onClick={handleSave}>
            {isSaving ? 'Saving…' : 'Save'}
          </button>
        </footer>
      </div>
    </div>
  );
};

export default PipelineTableColumnsModal;
