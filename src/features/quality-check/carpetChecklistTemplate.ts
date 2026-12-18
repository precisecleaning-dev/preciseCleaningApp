// src/features/quality-check/carpetChecklistTemplate.ts
// ============================================================================
// Checklist de Quality Check para trabajos de CARPET, tal como está en el
// documento "Carpet Cleaning Quality Check Report" (12/2026).
//
// Es solo la CARGA INICIAL: "Add Carpet checklist" (Settings → Places) crea
// estas áreas y tareas en settings_places / settings_tasks. Desde ahí se editan
// como cualquier otra (Settings o "Edit checklist" del panel de QC): cambiar
// este archivo NO cambia lo que ya se cargó.
// ============================================================================

/** Tarea de la plantilla: nombre y qué se revisa. */
export interface CarpetChecklistTaskTemplate {
  name: string;
  description: string;
}

/** Área de la plantilla con sus tareas, en el orden del documento. */
export interface CarpetChecklistAreaTemplate {
  name: string;
  tasks: readonly CarpetChecklistTaskTemplate[];
}

const ODOR: CarpetChecklistTaskTemplate = { name: 'Odor', description: 'Fresh smell; no musty, pet, smoke or chemical odor' };
const OVERALL_APPEARANCE: CarpetChecklistTaskTemplate = { name: 'Overall appearance', description: 'Even color; traffic lanes and doorways not darker than the rest' };
const SPOTS_AND_STAINS: CarpetChecklistTaskTemplate = { name: 'Spots & stains removed', description: 'Gone or clearly lighter; list any permanent stain in notes' };
const PET_SPOTS: CarpetChecklistTaskTemplate = { name: 'Pet spots & urine treated', description: 'No odor left (N/A if none)' };
const EDGES_AND_CORNERS: CarpetChecklistTaskTemplate = { name: 'Edges & corners', description: 'Cleaned along baseboards; no dark lines at walls or doorways' };
const CLOSET: CarpetChecklistTaskTemplate = { name: 'Closet', description: 'Closet carpet cleaned like the rest of the room' };
const DAMPNESS: CarpetChecklistTaskTemplate = { name: 'Dampness', description: 'Damp only; no soaked spots or squishing underfoot' };
const NO_RESIDUE: CarpetChecklistTaskTemplate = { name: 'No residue', description: 'Carpet feels soft, not sticky, stiff or crunchy' };
const GROOMED: CarpetChecklistTaskTemplate = { name: 'Groomed & debris-free', description: 'Pile raised evenly; no wand streaks, hair or lint' };
const BASEBOARDS_AND_WALLS: CarpetChecklistTaskTemplate = { name: 'Baseboards & walls protected', description: 'No water marks or splashes; no new damage' };

/** Sala, family room y pasillos: lo mismo que un cuarto, sin clóset. */
const OPEN_AREA_TASKS: readonly CarpetChecklistTaskTemplate[] = [
  ODOR, OVERALL_APPEARANCE, SPOTS_AND_STAINS, PET_SPOTS, EDGES_AND_CORNERS, DAMPNESS, NO_RESIDUE, GROOMED, BASEBOARDS_AND_WALLS,
];

const BEDROOM_TASKS: readonly CarpetChecklistTaskTemplate[] = [
  ODOR, OVERALL_APPEARANCE, SPOTS_AND_STAINS, PET_SPOTS, EDGES_AND_CORNERS, CLOSET, DAMPNESS, NO_RESIDUE, GROOMED, BASEBOARDS_AND_WALLS,
];

const STAIRS_TASKS: readonly CarpetChecklistTaskTemplate[] = [
  { name: 'Odor', description: 'Fresh smell on every step and the landing' },
  { name: 'Treads', description: 'Top of every step clean, same color as the rest' },
  { name: 'Risers', description: 'Front face of every step clean' },
  { name: 'Nosing & sides', description: 'Front edge and both sides of every step clean' },
  { name: 'Spots & stains removed', description: 'Gone or clearly lighter' },
  { name: 'Landing', description: 'Cleaned edge to edge, including corners' },
  { name: 'Dampness & residue', description: 'Damp only; not sticky or stiff' },
  { name: 'Groomed & debris-free', description: 'No hair, lint or wand streaks' },
  { name: 'Walls & railings protected', description: 'No splashes on walls, spindles or trim' },
];

const FINAL_JOB_CHECKS: readonly CarpetChecklistTaskTemplate[] = [
  { name: 'Before photos taken', description: 'Every carpeted room' },
  { name: 'After photos taken', description: 'Every carpeted room' },
  { name: 'Hard floors clean', description: 'No dirty water, wand marks or footprints on tile, wood or vinyl' },
  { name: 'Equipment removed', description: 'Hoses, equipment and trash out; property locked as found' },
  { name: 'Drying time explained', description: 'Client / property manager told how long to stay off the carpet' },
  { name: 'Remaining stains reported', description: 'Permanent stains and damage reported to the client / PM with photos' },
];

export const CARPET_CHECKLIST_TEMPLATE: readonly CarpetChecklistAreaTemplate[] = [
  { name: 'Bedroom 1', tasks: BEDROOM_TASKS },
  { name: 'Bedroom 2', tasks: BEDROOM_TASKS },
  { name: 'Bedroom 3', tasks: BEDROOM_TASKS },
  { name: 'Bedroom 4', tasks: BEDROOM_TASKS },
  { name: 'Bedroom 5', tasks: BEDROOM_TASKS },
  { name: 'Living Room', tasks: OPEN_AREA_TASKS },
  { name: 'Family / Game Room', tasks: OPEN_AREA_TASKS },
  { name: 'Hallway 1', tasks: OPEN_AREA_TASKS },
  { name: 'Hallway 2', tasks: OPEN_AREA_TASKS },
  { name: 'Stairs', tasks: STAIRS_TASKS },
  { name: 'Final Job Checks', tasks: FINAL_JOB_CHECKS },
];
