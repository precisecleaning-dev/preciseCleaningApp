// Selector de los tipos de servicio de la casa: uno por cada Job Type del
// catálogo (Settings → Job Type), con su color. Se pueden marcar varios.
// Botones con aria-pressed: tocar uno lo marca o lo quita.
import type { CSSProperties } from 'react';
import type { HouseServiceType } from '../../../types/index';
import { useLiveData } from '../../../shared/data/liveCollections';
import { toggleServiceType } from '../../../shared/utils/houseServiceType';
import { jobTypeColor, resolveJobTypes } from '../../../shared/utils/jobTypes';
import './ServiceTypePicker.css';

interface ServiceTypePickerProps {
  selectedTypes: readonly HouseServiceType[];
  isDisabled: boolean;
  onChange: (selectedTypes: HouseServiceType[]) => void;
}

const ServiceTypePicker = ({ selectedTypes, isDisabled, onChange }: ServiceTypePickerProps) => {
  const jobTypes = resolveJobTypes(useLiveData('jobTypes'));
  return (
    <div className="stp-options" role="group" aria-label="Service Type">
      {jobTypes.map((jobType) => {
        const isSelected = selectedTypes.includes(jobType.id);
        return (
          <button
            key={jobType.id}
            type="button"
            aria-pressed={isSelected}
            disabled={isDisabled}
            className={`stp-option${isSelected ? ' is-selected' : ''}`}
            style={{ '--stp-color': jobTypeColor(jobType) } as CSSProperties}
            title={jobType.description || undefined}
            onClick={() => onChange(toggleServiceType(selectedTypes, jobType.id, jobTypes))}
          >
            {jobType.name}
          </button>
        );
      })}
    </div>
  );
};

export default ServiceTypePicker;
