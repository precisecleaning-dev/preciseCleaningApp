// Franja "My projects" ARRIBA del Task list (pedido de Omar, 11/2026; antes era
// la columna de la derecha): título con el número de proyectos, botón
// "+ New project" y una tarjeta por proyecto activo, en una cuadrícula que se
// acomoda al ancho. El calendario se quedó en la columna de la derecha (lo
// dibuja TaskListView). Sin "View" en Projects la vista no monta esta franja.
import { Plus } from 'lucide-react';
import type { TaskProject, UserTask } from '../../../types/index';
import ActionButton from './ActionButton';
import ProjectCard from './ProjectCard';
import './MyProjectsPanel.css';

interface MyProjectsPanelProps {
  /** "My projects", "Sandy's projects"… */
  title: string;
  /** Proyectos activos que se muestran: los que la persona que se mira tiene a
   *  cargo y aquellos donde tiene tareas abiertas o que asignó. */
  projects: TaskProject[];
  /** Tareas abiertas cargadas: dan el avance de cada proyecto. */
  openTasks: UserTask[];
  /** Hoy, AAAA-MM-DD. */
  todayIsoDate: string;
  currentUserId: string;
  /** Hay un día del calendario elegido: solo se ven los proyectos con tareas ese día. */
  isFilteredByDate: boolean;
  canCreateProject: boolean;
  onOpenProject: (project: TaskProject) => void;
  onCreateProject: () => void;
}

const MyProjectsPanel = ({
  title, projects, openTasks, todayIsoDate, currentUserId, isFilteredByDate, canCreateProject, onOpenProject, onCreateProject,
}: MyProjectsPanelProps) => {
  const openTasksByProjectId = new Map<string, UserTask[]>();
  openTasks.forEach((task) => {
    if (!task.projectId) return;
    openTasksByProjectId.set(task.projectId, [...(openTasksByProjectId.get(task.projectId) ?? []), task]);
  });

  const emptyProjectsMessage = isFilteredByDate ? 'No active projects with tasks that day.' : 'No active projects.';

  return (
    <section className="my-projects" aria-label={title}>
      <div className="my-projects-head">
        <h2 className="my-projects-title">
          {title} <span className="my-projects-count">· {projects.length}</span>
        </h2>
        <p className="my-projects-note">
          Click a project to open it. A project is off track when one of its tasks is overdue — including tasks you
          gave to others.
        </p>
        {canCreateProject && (
          <ActionButton variant="secondary" size="sm" icon={<Plus size={14} />} onClick={onCreateProject}>
            New project
          </ActionButton>
        )}
      </div>

      {projects.length === 0 ? (
        <p className="my-projects-empty">{emptyProjectsMessage}</p>
      ) : (
        <div className="my-projects-grid">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              openProjectTasks={openTasksByProjectId.get(project.id) ?? []}
              todayIsoDate={todayIsoDate}
              currentUserId={currentUserId}
              onOpen={onOpenProject}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export default MyProjectsPanel;
