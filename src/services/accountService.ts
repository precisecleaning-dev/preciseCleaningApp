// src/services/accountService.ts
// Borrar MI cuenta (exigencia de App Store / Google Play). Lo hace la Cloud
// Function `deletemyaccount` con la sesión de quien la llama: deja su usuario
// Inactive y sin datos de contacto, quita su acceso y borra su inicio de sesión
// (functions/src/deleteAccount.ts). Después se cierra la sesión local.
import { auth } from '../config/firebase';
import { callable } from '../config/functions';
import { logout } from './sessionService';

/** Email de la sesión abierta (el que hay que escribir para confirmar el borrado); '' sin sesión. */
export const getMyAccountEmail = (): string => auth.currentUser?.email ?? '';

/** Mensaje para la persona cuando la función rechaza el borrado (p. ej. el único Administrator). */
export const getDeleteAccountErrorMessage = (error: unknown): string => {
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  if (code === 'functions/failed-precondition' && message) return message;
  if (code === 'functions/unauthenticated') return 'Your session expired. Sign in again and retry.';
  return 'Could not delete the account. Check your connection and try again.';
};

/** Borra la cuenta de quien tiene la sesión abierta y cierra la sesión (la página se recarga). */
export const deleteMyAccount = async (): Promise<void> => {
  const deleteAccount = await callable('deletemyaccount');
  await deleteAccount();
  await logout();
};
