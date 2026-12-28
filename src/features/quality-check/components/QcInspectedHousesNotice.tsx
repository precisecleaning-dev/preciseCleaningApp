// Aviso de Quality Check: casas que YA tienen su inspección terminada pero
// siguen en el status "Quality Check" (quedaron así antes de que aprobar el QC
// moviera la casa a Invoice). Lista cada casa con su cliente y a dónde iría, y
// ofrece moverlas todas. Presentacional: quien lo usa hace el movimiento.
import { useState } from 'react';
import { ChevronDown, ChevronRight, TriangleAlert } from 'lucide-react';
import './QcInspectedHousesNotice.css';

export interface QcInspectedHouse {
  id: string;
  clientName: string;
  address: string;
  /** Nombre del status al que pasaría (Invoice si aprobó, Recall si no). */
  targetStatusName: string;
}

interface QcInspectedHousesNoticeProps {
  houses: QcInspectedHouse[];
  isMoving: boolean;
  onMoveHouses: () => void;
}

const QcInspectedHousesNotice = ({ houses, isMoving, onMoveHouses }: QcInspectedHousesNoticeProps) => {
  const [isListOpen, setIsListOpen] = useState(false);
  const handleToggleList = () => setIsListOpen((wasOpen) => !wasOpen);

  return (
    <section className="qin-notice" aria-label="Inspected houses still in Quality Check">
      <div className="qin-row">
        <TriangleAlert size={18} className="qin-icon" />
        <p className="qin-text">
          <strong>{houses.length} house(s) already inspected are still in “Quality Check”.</strong> They are not pending,
          but the Pipeline still counts them there.
        </p>
        <button type="button" className="qin-toggle" aria-expanded={isListOpen} onClick={handleToggleList}>
          {isListOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />} See houses
        </button>
        <button type="button" className="qin-move" disabled={isMoving} onClick={onMoveHouses}>
          {isMoving ? 'Moving…' : 'Move them'}
        </button>
      </div>
      {isListOpen && (
        <ul className="qin-list">
          {houses.map((house) => (
            <li key={house.id} className="qin-item">
              <span className="qin-client">{house.clientName}</span>
              <span className="qin-address">{house.address}</span>
              <span className="qin-target">→ {house.targetStatusName}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default QcInspectedHousesNotice;
