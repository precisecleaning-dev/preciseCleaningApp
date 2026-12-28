// Una tarea del checklist. Normal: nombre (con lo que se revisa, si lo tiene) y
// botones Pass / Fail, más N/A en el checklist de Carpet (tocar el ya marcado
// lo deja sin responder). En "Edit checklist": el nombre se puede
// cambiar (se guarda al salir del campo o con Enter), se eligen las áreas donde
// va (botón del pin) y la tarea se puede quitar.
import { useState, type KeyboardEvent } from 'react';
import { MapPin, Trash2 } from 'lucide-react';
import { MAX_CHECKLIST_TASK_NAME_LENGTH } from '../../../services/settingsTasksService';
import { NOT_APPLICABLE_ANSWER, type QcAnswer, type QcSectionTask } from '../qcForm';

interface QcChecklistTaskRowProps {
  task: QcSectionTask;
  answer: string | undefined;
  /** Muestra el botón N/A (checklist de Carpet). */
  allowsNotApplicable: boolean;
  isEditingChecklist: boolean;
  canRenameTask: boolean;
  canRemoveTask: boolean;
  /** Se está guardando un cambio de esta tarea (renombrar o quitar). */
  isSaving: boolean;
  onAnswer: (task: QcSectionTask, value: QcAnswer | null) => void;
  onRenameTask: (task: QcSectionTask, name: string) => void;
  /** Abre el diálogo para marcar en qué áreas va la tarea. */
  onEditTaskPlaces: (task: QcSectionTask) => void;
  onRemoveTask: (task: QcSectionTask) => void;
}

const QcChecklistTaskRow = ({
  task, answer, allowsNotApplicable, isEditingChecklist, canRenameTask, canRemoveTask, isSaving, onAnswer, onRenameTask, onEditTaskPlaces, onRemoveTask,
}: QcChecklistTaskRowProps) => {
  // Nombre que se escribe mientras no se guarda (null = muestra el guardado).
  const [taskNameDraft, setTaskNameDraft] = useState<string | null>(null);

  const handleSaveTaskName = () => {
    if (taskNameDraft === null) return;
    const trimmedName = taskNameDraft.trim();
    setTaskNameDraft(null);
    if (trimmedName && trimmedName !== task.name) onRenameTask(task, trimmedName);
  };

  const handleTaskNameKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') event.currentTarget.blur();
    if (event.key === 'Escape') {
      setTaskNameDraft(null);
      event.currentTarget.blur();
    }
  };

  if (isEditingChecklist) {
    return (
      <li className="editing qcl-item">
        {canRenameTask ? (
          <input
            className="qcl-task-input"
            value={taskNameDraft ?? task.name}
            maxLength={MAX_CHECKLIST_TASK_NAME_LENGTH}
            aria-label={`Task name: ${task.name}`}
            disabled={isSaving}
            onChange={(event) => setTaskNameDraft(event.target.value)}
            onBlur={handleSaveTaskName}
            onKeyDown={handleTaskNameKeyDown}
          />
        ) : (
          <span className="qcl-task">{task.name}</span>
        )}
        {canRenameTask && (
          <button
            type="button"
            className="qcl-icon-btn"
            aria-label={`Choose the places for "${task.name}"`}
            title="Places where this task goes"
            disabled={isSaving}
            onClick={() => onEditTaskPlaces(task)}
          >
            <MapPin size={15} />
          </button>
        )}
        {canRemoveTask && (
          <button
            type="button"
            className="qcl-icon-btn remove"
            aria-label={`Remove "${task.name}" from the checklist`}
            title="Remove from the checklist"
            disabled={isSaving}
            onClick={() => onRemoveTask(task)}
          >
            <Trash2 size={15} />
          </button>
        )}
      </li>
    );
  }

  return (
    <li className="qcl-item">
      <span className="qcl-task">
        {task.name}
        {task.description && <span className="qcl-task-desc">{task.description}</span>}
      </span>
      <div className="qcl-yn" role="group" aria-label={task.name}>
        <button
          type="button"
          className={`qcl-btn${answer === 'Yes' ? ' ok' : ''}`}
          aria-pressed={answer === 'Yes'}
          onClick={() => onAnswer(task, answer === 'Yes' ? null : 'Yes')}
        >
          Pass
        </button>
        <button
          type="button"
          className={`qcl-btn${answer === 'No' ? ' bad' : ''}`}
          aria-pressed={answer === 'No'}
          onClick={() => onAnswer(task, answer === 'No' ? null : 'No')}
        >
          Fail
        </button>
        {allowsNotApplicable && (
          <button
            type="button"
            className={`qcl-btn${answer === NOT_APPLICABLE_ANSWER ? ' na' : ''}`}
            aria-pressed={answer === NOT_APPLICABLE_ANSWER}
            onClick={() => onAnswer(task, answer === NOT_APPLICABLE_ANSWER ? null : NOT_APPLICABLE_ANSWER)}
          >
            N/A
          </button>
        )}
      </div>
    </li>
  );
};

export default QcChecklistTaskRow;
