// src/features/demo-data/hooks/useDemoData.ts
// ============================================================================
// Estado del panel de datos de prueba: cuántos hay, y crear / borrar con su
// aviso de resultado. La lectura inicial y las escrituras van por demoDataService.
// ============================================================================
import { useEffect, useState } from 'react';
import { demoDataService } from '../services/demoData';
import { totalDemoRecords } from '../demoDataPlan';
import type { Actor, DemoDataCounts, DemoDataRequest } from '../../../types/index';

type DemoDataAction = 'creating' | 'deleting' | null;

interface DemoDataMessage {
  kind: 'error' | 'success';
  text: string;
}

interface DemoDataState {
  counts: DemoDataCounts | null; //     null = todavía no se sabe (cargando o sin permiso de lectura)
  runningAction: DemoDataAction;
  message: DemoDataMessage | null;
  createDemoData: (request: DemoDataRequest) => Promise<void>;
  deleteDemoData: () => Promise<void>;
}

const describeCounts = (counts: DemoDataCounts): string =>
  `${counts.houses} casas, ${counts.payments} pagos, ${counts.tasks} tareas, ${counts.projects} proyectos y ${counts.customers} clientes`;

const errorText = (error: unknown): string => (error instanceof Error ? error.message : 'Error desconocido');

export const useDemoData = (actor: Actor | null): DemoDataState => {
  const [counts, setCounts] = useState<DemoDataCounts | null>(null);
  const [runningAction, setRunningAction] = useState<DemoDataAction>(null);
  const [message, setMessage] = useState<DemoDataMessage | null>(null);

  const refreshCounts = async () => {
    try {
      setCounts(await demoDataService.count());
    } catch (error) {
      console.error('No se pudo contar los datos de prueba:', error);
      setCounts(null);
    }
  };

  useEffect(() => {
    let isCancelled = false;
    const loadCounts = async () => {
      try {
        const currentCounts = await demoDataService.count();
        if (!isCancelled) setCounts(currentCounts);
      } catch (error) {
        console.error('No se pudo contar los datos de prueba:', error);
      }
    };
    void loadCounts();
    return () => { isCancelled = true; };
  }, []);

  const createDemoData = async (request: DemoDataRequest) => {
    if (!actor) return;
    setRunningAction('creating');
    setMessage(null);
    try {
      const created = await demoDataService.create(request, actor);
      setMessage({ kind: 'success', text: `Se crearon ${describeCounts(created)} de prueba.` });
    } catch (error) {
      console.error('No se pudieron crear los datos de prueba:', error);
      setMessage({ kind: 'error', text: `No se pudieron crear los datos de prueba: ${errorText(error)}` });
    } finally {
      await refreshCounts();
      setRunningAction(null);
    }
  };

  const deleteDemoData = async () => {
    if (!actor) return;
    setRunningAction('deleting');
    setMessage(null);
    try {
      const deleted = await demoDataService.deleteAll(actor);
      const text = totalDemoRecords(deleted) > 0
        ? `Se borraron ${describeCounts(deleted)} de prueba.`
        : 'No había datos de prueba que borrar.';
      setMessage({ kind: 'success', text });
    } catch (error) {
      console.error('No se pudieron borrar los datos de prueba:', error);
      setMessage({ kind: 'error', text: `No se pudieron borrar todos los datos de prueba: ${errorText(error)}` });
    } finally {
      await refreshCounts();
      setRunningAction(null);
    }
  };

  return { counts, runningAction, message, createDemoData, deleteDemoData };
};
