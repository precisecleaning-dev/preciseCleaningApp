// Diálogo "Places" de una tarea, desde "Edit checklist" del panel de QC: se
// marcan y desmarcan las áreas donde va la tarea (la misma lista que Settings →
// Task). Trabaja sobre una copia: nada cambia hasta tocar Save. Presentacional.
import { useId, useState } from 'react';
import { X } from 'lucide-react';
import './QcTaskPlacesDialog.css';

export interface QcTaskPlaceOption {
  id: string;
  /** Nombre del área; las de Carpet llegan como "Bedroom 1 · Carpet". */
  name: string;
}

interface QcTaskPlacesDialogProps {
  taskName: string;
  placeOptions: QcTaskPlaceOption[];
  /** Áreas donde la tarea está hoy. */
  checkedPlaceIds: readonly string[];
  isSaving: boolean;
  onSave: (placeIds: string[]) => void;
  onClose: () => void;
}

const QcTaskPlacesDialog = ({ taskName, placeOptions, checkedPlaceIds, isSaving, onSave, onClose }: QcTaskPlacesDialogProps) => {
  const titleId = useId();
  const [draftPlaceIds, setDraftPlaceIds] = useState<string[]>(() => [...checkedPlaceIds]);
  const canSave = draftPlaceIds.length > 0 && !isSaving;

  const handleTogglePlace = (placeId: string) => {
    setDraftPlaceIds((currentIds) => (currentIds.includes(placeId)
      ? currentIds.filter((currentId) => currentId !== placeId)
      : [...currentIds, placeId]));
  };
  const handleCheckAll = () => setDraftPlaceIds(placeOptions.map((placeOption) => placeOption.id));
  const handleClear = () => setDraftPlaceIds([]);
  const handleSave = () => onSave(draftPlaceIds);
  const handleOverlayClick = () => {
    if (!isSaving) onClose();
  };

  return (
    <div className="modal-overlay-centered" onClick={handleOverlayClick}>
      <div
        className="modal-50 qtp-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="qtp-header">
          <h3 className="qtp-title" id={titleId}>Places for “{taskName}”</h3>
          <button type="button" className="qtp-close" aria-label="Close" disabled={isSaving} onClick={onClose}>
            <X size={22} />
          </button>
        </header>
        <div className="qtp-body">
          <div className="qtp-actions">
            <button type="button" className="qtp-action" onClick={handleCheckAll}>Check all</button>
            <button type="button" className="qtp-action" onClick={handleClear}>Clear</button>
            <span className="qtp-count">{draftPlaceIds.length} checked</span>
          </div>
          <div className="qtp-checks">
            {placeOptions.map((placeOption) => (
              <label key={placeOption.id} className="qtp-check">
                <input
                  type="checkbox"
                  checked={draftPlaceIds.includes(placeOption.id)}
                  onChange={() => handleTogglePlace(placeOption.id)}
                />
                <span>{placeOption.name}</span>
              </label>
            ))}
          </div>
          <p className="qtp-note">
            The task shows in every checked place, for all houses. Unchecking a place removes it from new inspections
            there; old reports keep it.
          </p>
        </div>
        <footer className="qtp-footer">
          <button type="button" className="qtp-cancel" disabled={isSaving} onClick={onClose}>Cancel</button>
          <button type="button" className="qtp-save" disabled={!canSave} onClick={handleSave}>
            {isSaving ? 'Saving…' : 'Save'}
          </button>
        </footer>
      </div>
    </div>
  );
};

export default QcTaskPlacesDialog;
