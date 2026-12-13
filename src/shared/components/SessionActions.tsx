// ============================================================================
// ⭐ NOTIFICACIONES, "VER COMO OTRO USUARIO", BORRAR MI CUENTA Y LOG OUT — un
//    solo componente. "Delete my account" lo exigen App Store / Google Play
//    (DeleteAccountDialog); no se muestra mientras se ve como otra persona.
//    En la barra (computadora), Log Out y "Delete my account" van DENTRO del
//    botón de usuario "My account" (pedido de Omar, 12/2026); en el menú del
//    teléfono siguen como botones con texto.
//    · variant="bar": fila de iconos arriba a la derecha (computadora). App la
//      dibuja como una fila propia encima de la vista, así no tapa nada.
//    · variant="menu": botones con texto en el pie del menú lateral (teléfono).
// ============================================================================
import { useState } from 'react';
import { Bell, Eye, LogOut, User, UserX } from 'lucide-react';
import NotificationsPanel from '../../components/NotificationsPanel';
import { logout } from '../../services/sessionService';
import ActionMenu, { type ActionMenuItem } from './ActionMenu';
import DeleteAccountDialog from './DeleteAccountDialog';
import './SessionActions.css';

interface SessionActionsProps {
  variant: 'bar' | 'menu';
  /** Hay versión nueva desplegada: punto rojo en la campana. */
  updateAvailable?: boolean;
  /** Abre (o sale de) "Ver como otro usuario". Sin él, el ojo no se muestra. */
  onViewAsUser?: () => void;
  isViewingAsUser?: boolean;
}

export default function SessionActions({ variant, updateAvailable, onViewAsUser, isViewingAsUser }: SessionActionsProps) {
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = useState(false);
  const withText = variant === 'menu';
  const viewAsText = isViewingAsUser ? 'Salir de la vista' : 'Ver como otro usuario';

  const handleLogout = async () => {
    if (window.confirm('Are you sure you want to log out?')) await logout(); // borra la caché local y recarga
  };

  // Acciones de la cuenta. Borrarla no aparece mientras se ve como otra persona.
  const accountItems: ActionMenuItem[] = [
    { key: 'logout', label: 'Log Out', icon: LogOut, onSelect: handleLogout },
    ...(isViewingAsUser ? [] : [{
      key: 'deleteAccount', label: 'Delete my account', icon: UserX, tone: 'danger' as const, onSelect: () => setIsDeleteAccountOpen(true),
    }]),
  ];

  return (
    <>
      <div className={`sa-${variant}`}>
        <button type="button" className="sa-btn" title="Notificaciones" aria-label="Notificaciones" onClick={() => setIsNotifOpen(true)}>
          <span className="sa-icon">
            <Bell size={18} />
            {updateAvailable && <span className="sa-dot" />}
          </span>
          {withText && 'Notificaciones'}
        </button>
        {onViewAsUser && (
          <button
            type="button"
            className={`sa-btn view-as${isViewingAsUser ? ' active' : ''}`}
            title={viewAsText}
            aria-label={viewAsText}
            onClick={onViewAsUser}
          >
            <Eye size={18} />
            {withText && viewAsText}
          </button>
        )}
        {withText ? (
          accountItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`sa-btn${item.key === 'logout' ? ' danger' : ''}`}
              onClick={item.onSelect}
            >
              <item.icon size={18} />
              {item.label}
            </button>
          ))
        ) : (
          <ActionMenu label="My account" icon={User} triggerClassName="sa-btn" items={accountItems} />
        )}
      </div>
      <NotificationsPanel open={isNotifOpen} onClose={() => setIsNotifOpen(false)} updateAvailable={!!updateAvailable} />
      {isDeleteAccountOpen && <DeleteAccountDialog onClose={() => setIsDeleteAccountOpen(false)} />}
    </>
  );
}
