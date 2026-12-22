// Selector de vista del Pipeline: Table, Pipeline (columnas por status) y Board
// (una sección por Job Type). Presentacional.
import { Columns3, LayoutGrid, Table2, type LucideIcon } from 'lucide-react';
import type { PipelineLayout } from '../../../types/index';
import './PipelineLayoutSwitch.css';

interface PipelineLayoutSwitchProps {
  layouts: readonly PipelineLayout[];
  selectedLayout: PipelineLayout;
  onSelectLayout: (layout: PipelineLayout) => void;
}

const LAYOUT_LABELS: Record<PipelineLayout, string> = { board: 'Board', pipeline: 'Pipeline', table: 'Table' };
const LAYOUT_ICONS: Record<PipelineLayout, LucideIcon> = { board: LayoutGrid, pipeline: Columns3, table: Table2 };

const PipelineLayoutSwitch = ({ layouts, selectedLayout, onSelectLayout }: PipelineLayoutSwitchProps) => (
  <div className="pls-switch" role="group" aria-label="Pipeline view">
    {layouts.map((layout) => {
      const LayoutIcon = LAYOUT_ICONS[layout];
      const isSelected = layout === selectedLayout;
      return (
        <button
          key={layout}
          type="button"
          aria-pressed={isSelected}
          className={`pls-option${isSelected ? ' active' : ''}`}
          onClick={() => onSelectLayout(layout)}
        >
          <LayoutIcon size={15} />
          {LAYOUT_LABELS[layout]}
        </button>
      );
    })}
  </div>
);

export default PipelineLayoutSwitch;
