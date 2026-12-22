// src/features/houses/services/pipelineTableSettings.ts
// ============================================================================
// user_view_settings/{userId}: las columnas de la vista Table del Pipeline que
// eligió cada usuario (el id del documento es el id del usuario). Solo lo lee
// y lo escribe su dueño (regla en security/firestore.rules).
//
//   watch · save
// ============================================================================
import { doc, onSnapshot, setDoc, type Unsubscribe } from 'firebase/firestore';
import { db } from '../../../config/firebase';
import { COLLECTIONS } from '../../../lib/firebase/collections';
import type { PipelineTableColumnId, UserViewSettings } from '../../../types/index';

const userViewSettingsRef = (userId: string) => doc(db, COLLECTIONS.userViewSettings, userId);

export const pipelineTableSettingsService = {
  /** Escucha las columnas guardadas del usuario. `null` = todavía no guardó ninguna. */
  watch(
    userId: string,
    onColumnIdsChange: (columnIds: PipelineTableColumnId[] | null) => void,
    onWatchError: (error: Error) => void,
  ): Unsubscribe {
    return onSnapshot(
      userViewSettingsRef(userId),
      (snapshot) => {
        const settings = snapshot.exists() ? (snapshot.data() as Partial<UserViewSettings>) : null;
        onColumnIdsChange(settings?.pipelineTableColumnIds ?? null);
      },
      onWatchError,
    );
  },

  /** Guarda las columnas del usuario (merge: no pisa otras preferencias futuras del documento). */
  async save(userId: string, columnIds: PipelineTableColumnId[]): Promise<void> {
    await setDoc(
      userViewSettingsRef(userId),
      { pipelineTableColumnIds: columnIds, updatedAt: new Date().toISOString() },
      { merge: true },
    );
  },
};
