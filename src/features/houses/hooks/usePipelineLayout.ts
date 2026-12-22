// Vista elegida en el Pipeline (Table / Pipeline / Board), recordada en este
// navegador. Si la guardada no está entre las que se ofrecen, cae en Pipeline.
import { useState } from 'react';
import type { PipelineLayout } from '../../../types/index';

const STORAGE_KEY = 'pc.pipeline.layout';
const DEFAULT_LAYOUT: PipelineLayout = 'pipeline';

const readSavedLayout = (availableLayouts: readonly PipelineLayout[]): PipelineLayout => {
  try {
    const savedLayout = localStorage.getItem(STORAGE_KEY) as PipelineLayout | null;
    return savedLayout && availableLayouts.includes(savedLayout) ? savedLayout : DEFAULT_LAYOUT;
  } catch {
    return DEFAULT_LAYOUT;
  }
};

export const usePipelineLayout = (
  availableLayouts: readonly PipelineLayout[],
): [PipelineLayout, (nextLayout: PipelineLayout) => void] => {
  const [pipelineLayout, setPipelineLayoutState] = useState<PipelineLayout>(() => readSavedLayout(availableLayouts));

  const setPipelineLayout = (nextLayout: PipelineLayout) => {
    setPipelineLayoutState(nextLayout);
    try {
      localStorage.setItem(STORAGE_KEY, nextLayout);
    } catch {
      // sin localStorage: se queda solo para esta sesión
    }
  };

  return [pipelineLayout, setPipelineLayout];
};
