// Columnas de la vista Table del Pipeline para un usuario: las lee de su
// documento (user_view_settings) y las guarda ahí, así las ve igual en
// cualquier equipo. Una copia en este navegador hace que la tabla no "salte" al
// abrir y que la elección no se pierda si el guardado falla.
import { useEffect, useState } from 'react';
import type { PipelineTableColumnId } from '../../../types/index';
import { resolvePipelineTableColumnIds } from '../pipelineTableColumns';
import { pipelineTableSettingsService } from '../services/pipelineTableSettings';

const storageKey = (userId: string) => `pc.pipeline.table.columns.${userId}`;

const readLocalColumnIds = (userId: string): PipelineTableColumnId[] => {
  try {
    const savedText = localStorage.getItem(storageKey(userId));
    return resolvePipelineTableColumnIds(savedText ? (JSON.parse(savedText) as string[]) : null);
  } catch {
    return resolvePipelineTableColumnIds(null);
  }
};

const writeLocalColumnIds = (userId: string, columnIds: PipelineTableColumnId[]) => {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(columnIds));
  } catch {
    // sin localStorage: se queda solo para esta sesión
  }
};

interface PipelineTableColumns {
  columnIds: PipelineTableColumnId[];
  /** Guarda la elección. Devuelve false si solo quedó en este navegador. */
  saveColumnIds: (nextColumnIds: PipelineTableColumnId[]) => Promise<boolean>;
}

export const usePipelineTableColumns = (userId: string | undefined, isEnabled: boolean): PipelineTableColumns => {
  const [columnIds, setColumnIds] = useState<PipelineTableColumnId[]>(() => readLocalColumnIds(userId ?? ''));

  // Escucha el documento del usuario mientras la vista Table está abierta.
  useEffect(() => {
    if (!userId || !isEnabled) return undefined;
    return pipelineTableSettingsService.watch(
      userId,
      (savedColumnIds) => {
        if (!savedColumnIds) return;
        const resolvedColumnIds = resolvePipelineTableColumnIds(savedColumnIds);
        setColumnIds(resolvedColumnIds);
        writeLocalColumnIds(userId, resolvedColumnIds);
      },
      (watchError) => console.error('No se pudieron leer las columnas de la tabla:', watchError),
    );
  }, [userId, isEnabled]);

  const saveColumnIds = async (nextColumnIds: PipelineTableColumnId[]): Promise<boolean> => {
    const resolvedColumnIds = resolvePipelineTableColumnIds(nextColumnIds);
    setColumnIds(resolvedColumnIds);
    if (!userId) return false;
    writeLocalColumnIds(userId, resolvedColumnIds);
    try {
      await pipelineTableSettingsService.save(userId, resolvedColumnIds);
      return true;
    } catch (saveError) {
      console.error('No se pudieron guardar las columnas de la tabla:', saveError);
      return false;
    }
  };

  return { columnIds, saveColumnIds };
};
