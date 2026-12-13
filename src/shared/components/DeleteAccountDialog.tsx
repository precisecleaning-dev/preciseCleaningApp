// src/shared/components/DeleteAccountDialog.tsx
// Diálogo "Delete my account" (lo abre SessionActions). Explica qué se borra y
// qué conserva la empresa, pide escribir el EMAIL de la cuenta para confirmar
// (pedido de Omar, 12/2026: que no sea un toque por error) y llama a services/accountService (Cloud Function `deletemyaccount`).
import { useEffect, useId, useState } from 'react';
import { UserX, X } from 'lucide-react';
import { deleteMyAccount, getDeleteAccountErrorMessage, getMyAccountEmail } from '../../services/accountService';
import './DeleteAccountDialog.css';

const normalizeEmail = (email: string) => email.trim().toLowerCase();

interface DeleteAccountDialogProps {
  onClose: () => void;
}

const DeleteAccountDialog = ({ onClose }: DeleteAccountDialogProps) => {
  const [confirmationText, setConfirmationText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorText, setErrorText] = useState('');
  const titleId = useId();
  const inputId = useId();
  const accountEmail = getMyAccountEmail();
  const isEmailConfirmed = accountEmail !== '' && normalizeEmail(confirmationText) === normalizeEmail(accountEmail);
  const canDelete = isEmailConfirmed && !isDeleting;

  // Escape cierra (salvo mientras se borra).
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isDeleting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDeleting, onClose]);

  const handleDelete = async () => {
    if (!canDelete) return;
    setIsDeleting(true);
    setErrorText('');
    try {
      await deleteMyAccount(); // al terminar cierra la sesión y recarga la página
    } catch (error) {
      console.error('Error deleting the account:', error);
      setErrorText(getDeleteAccountErrorMessage(error));
      setIsDeleting(false);
    }
  };

  const handleOverlayClick = () => {
    if (!isDeleting) onClose();
  };

  return (
    <div className="modal-overlay-centered" onClick={handleOverlayClick}>
      <div
        className="dad-card modal-50"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="dad-header">
          <h3 className="dad-title" id={titleId}>Delete my account</h3>
          <button type="button" className="dad-close" aria-label="Close" disabled={isDeleting} onClick={onClose}>
            <X size={22} />
          </button>
        </header>
        <div className="dad-body">
          <p className="dad-text">This permanently deletes your account. It can't be undone.</p>
          <ul className="dad-list">
            <li>You will be signed out and won't be able to sign in again.</li>
            <li>Your email and phone numbers are removed.</li>
            <li>
              Your name stays on the work and payroll records of the jobs you did: the company must keep those
              records.
            </li>
          </ul>
          <label className="dad-label" htmlFor={inputId}>
            Type your email (<span className="dad-email">{accountEmail}</span>) to confirm
          </label>
          <input
            id={inputId}
            className="dad-input"
            type="email"
            autoComplete="off"
            placeholder="your@email.com"
            value={confirmationText}
            disabled={isDeleting}
            onChange={(event) => setConfirmationText(event.target.value)}
          />
          {errorText && <p className="dad-error" role="alert">{errorText}</p>}
        </div>
        <footer className="dad-footer">
          <button type="button" className="dad-cancel" disabled={isDeleting} onClick={onClose}>Cancel</button>
          <button type="button" className="dad-delete" disabled={!canDelete} onClick={handleDelete}>
            <UserX size={16} aria-hidden="true" /> {isDeleting ? 'Deleting…' : 'Delete my account'}
          </button>
        </footer>
      </div>
    </div>
  );
};

export default DeleteAccountDialog;
