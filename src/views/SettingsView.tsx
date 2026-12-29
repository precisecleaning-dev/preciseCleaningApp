import { useState, useMemo } from 'react';
import type { Dispatch, SetStateAction, CSSProperties } from 'react';
import {
  Tags, Users, UserCheck, Flag, Activity, Percent,
  MapPin, Wrench, CreditCard, ClipboardList, Package, Building, Plus,
  Edit2, Trash2, X, Contact, Layers
} from 'lucide-react';
import type { SettingOption, Tax } from '../types/index';

import { settingsService } from '../services/settingsService';
import { db } from '../config/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { useLiveCollection } from '../shared/data/liveCollections';
import CustomSelect from '../components/CustomSelect';
import './SettingsView.css';
import MenuButton from '../shared/components/MenuButton';
import { statusJobTypeIds } from '../shared/utils/businesses';
import { loadCarpetChecklist } from '../features/quality-check/services/carpetChecklist';
import { restoreRegularChecklist } from '../features/quality-check/services/regularChecklist';
import { planRegularChecklistRestore } from '../features/quality-check/regularChecklistTemplate';
import { QC_CHECKLIST_OPTIONS, placeChecklistType, placeIdsOfTaskName, planTaskPlaces } from '../utils/qcCatalog';
import type { QcChecklistType } from '../types/index';
import { CAVALRY_JOB_TYPE_ID, isSystemJobType, jobTypeColor, jobTypeName, resolveJobTypes } from '../shared/utils/jobTypes';

const settingsOptions: SettingOption[] = [
  { id: 'category', label: 'Category Expenses', icon: Tags },
  { id: 'team', label: 'Teams', icon: Users },
  { id: 'team_catalog', label: 'Team Catalog', icon: Contact },
  { id: 'responsable', label: 'Responsable', icon: UserCheck },
  { id: 'priority', label: 'Priority', icon: Flag },
  { id: 'status', label: 'Status', icon: Activity },
  { id: 'tax', label: 'Tax %', icon: Percent },
  { id: 'place', label: 'Place', icon: MapPin },
  { id: 'service', label: 'Service', icon: Wrench },
  { id: 'payment', label: 'Payment Method', icon: CreditCard },
  { id: 'task', label: 'Task', icon: ClipboardList },
  { id: 'product', label: 'Product', icon: Package },
  { id: 'business', label: 'Business', icon: Building },
  { id: 'job_type', label: 'Job Type', icon: Layers },
];

const collectionMap: Record<string, string> = {
  category: 'settings_categories',
  team: 'settings_teams',
  responsable: 'settings_responsables',
  priority: 'settings_priorities',
  status: 'settings_statuses',
  tax: 'settings_tax', 
  place: 'settings_places',
  service: 'settings_services',
  payment: 'settings_payment_methods',
  task: 'settings_tasks',
  product: 'settings_products',
  business: 'settings_businesses',
  job_type: 'settings_job_types'
};

// Sin documento de impuesto todavía: el primer guardado lo crea.
const NO_TAX: Tax = { id: 'tax-1', percentage: 0 };

// ⭐ Ítem de CUALQUIER catálogo de Settings (o un usuario en "Team Catalog"):
//    la vista es un editor genérico y cada catálogo trae solo algunos de
//    estos campos. Los números pueden venir como texto desde Firestore.
interface SettingItem {
  id: string;
  name?: string;
  order?: number | string;
  cavalryOrder?: number | string;
  business?: string;
  color?: string;
  percentage?: number;
  estimatedTime?: number | string;
  placeId?: string;
  /** Áreas: checklist al que pertenecen (sin el campo = normal). */
  checklist?: QcChecklistType;
  /** Tareas: qué se revisa (opcional). */
  description?: string;
  price?: number | string;
  teamId?: string;
  showInDashboard?: boolean;
  dashboardOrder?: number | string;
  firstName?: string;
  lastName?: string;
  email?: string;
}

interface SettingsViewProps {
  currentSettingView: string;
  setCurrentSettingView: Dispatch<SetStateAction<string>>;
  onOpenMenu: () => void;
}

export default function SettingsView({ currentSettingView, setCurrentSettingView, onOpenMenu }: SettingsViewProps) {
  
  // ⭐ Catálogos del store compartido (un listener por colección para toda la
  //    app). Antes: 12 `getAll` + `system_users` completos en cada visita, y
  //    cada lista local se parchaba a mano después de guardar o borrar. Ahora
  //    el listener refleja la escritura al instante (y la revierte si el
  //    servidor la rechaza).
  const live = {
    categories: useLiveCollection('categories'),
    teams: useLiveCollection('teams'),
    responsables: useLiveCollection('responsables'),
    priorities: useLiveCollection('priorities'),
    statuses: useLiveCollection('statuses'),
    services: useLiveCollection('services'),
    paymentMethods: useLiveCollection('paymentMethods'),
    taxes: useLiveCollection('taxes'),
    products: useLiveCollection('products'),
    businesses: useLiveCollection('businesses'),
    jobTypes: useLiveCollection('jobTypes'),
    places: useLiveCollection('places'),
    tasks: useLiveCollection('tasks'),
    users: useLiveCollection('users'),
  };
  const categories = live.categories.data;
  const teams = live.teams.data;
  const responsables = live.responsables.data;
  const priorities = live.priorities.data;
  const statusesData = live.statuses.data;
  const statuses = useMemo(
    () => [...statusesData].sort((a, b) => Number(a.order) - Number(b.order)),
    [statusesData],
  );
  const services = live.services.data;
  const paymentMethods = live.paymentMethods.data;
  const taxValue = live.taxes.data[0] || NO_TAX;
  const products = live.products.data;
  const businesses = live.businesses.data;
  // Job Types: Carpet, Normal y Cavalry salen siempre, estén o no guardados.
  const jobTypes = useMemo(() => resolveJobTypes(live.jobTypes.data), [live.jobTypes.data]);
  const places = live.places.data;
  const tasks = live.tasks.data;
  const systemUsers = live.users.data;
  const isLoading = !Object.values(live).every((c) => c.loaded);

  const [selectedTeamFilter, setSelectedTeamFilter] = useState('All');
  const [isSaving, setIsSaving] = useState(false);

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  
  const [selectedItem, setSelectedItem] = useState<SettingItem | null>(null);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({ 
    order: '' as number | string, cavalryOrder: '' as number | string, name: '', business: '', color: '#3b82f6', percentage: '' as string,
    estimatedTime: '' as number | string, placeId: '', price: '' as number | string,
    // Task: áreas marcadas (una tarea puede estar en varias).
    placeIds: [] as string[],
    placeTasks: [] as {id: string, name: string}[],
    checklist: 'normal' as QcChecklistType,
    description: '',
    teamId: '',
    showInDashboard: false, 
    dashboardOrder: '' as number | string
  });
  
  const [newTaskInput, setNewTaskInput] = useState(''); 
  const [showQuickAdd, setShowQuickAdd] = useState(false); 

  const activeSettingOption = settingsOptions.find(opt => opt.id === currentSettingView);

  const handleOpenForm = (item?: SettingItem) => {
    if (item) {
      setSelectedItem(item);
      setFormData({ 
        order: item.order || '', cavalryOrder: item.cavalryOrder || '', name: item.name || '', business: item.business || '', 
        color: item.color || '#3b82f6', percentage: (item.percentage !== undefined && item.percentage !== null && item.percentage !== 0) ? String(item.percentage) : '', estimatedTime: item.estimatedTime || '',
        placeId: item.placeId || '', price: item.price || '',
        // Task: llegan marcadas todas las áreas que ya tienen una tarea con este nombre.
        placeIds: currentSettingView === 'task' ? [...new Set([item.placeId || '', ...placeIdsOfTaskName(item.name || '', tasks)])].filter(Boolean) : [],
        placeTasks: currentSettingView === 'place' ? tasks.filter(t => t.placeId === item.id).map(t => ({id: t.id, name: t.name})) : [],
        checklist: placeChecklistType(item),
        description: item.description || '',
        teamId: item.teamId || '',
        showInDashboard: item.showInDashboard || false,
        dashboardOrder: item.dashboardOrder || ''
      });
    } else {
      setSelectedItem(null);
      setFormData({ order: '', cavalryOrder: '', name: '', business: '', color: '#3b82f6', percentage: '', estimatedTime: '', placeId: '', placeIds: [], price: '', placeTasks: [], checklist: 'normal', description: '', teamId: '', showInDashboard: false, dashboardOrder: '' });
    }
    setNewTaskInput('');
    setIsDetailModalOpen(false); 
    setIsFormModalOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormModalOpen(false);
    setSelectedItem(null);
  };

  const handleColorTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value;
    if (!val.startsWith('#')) val = '#' + val.replace(/#/g, '');
    if (val.length > 7) val = val.slice(0, 7);
    setFormData({ ...formData, color: val });
  };

  const handleAddTempTask = (e?: React.KeyboardEvent) => {
    if (e) e.preventDefault();
    if (newTaskInput.trim() === '') return;
    setFormData({ ...formData, placeTasks: [...formData.placeTasks, { id: `temp-${Date.now()}`, name: newTaskInput }] });
    setNewTaskInput('');
  };

  const handleQuickAddTask = async () => {
    if (!selectedItem || newTaskInput.trim() === '') return;
    setIsSaving(true);
    try {
      const data = { placeId: selectedItem.id, name: newTaskInput };
      await settingsService.create(collectionMap.task, data);
      setNewTaskInput('');
      setShowQuickAdd(false);
    } catch(err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  // Job Types del status en el formulario (del catálogo Job Type): al menos uno
  // (el último marcado no se quita). Se guardan sus ids en `business`.
  const formStatusJobTypeIds = statusJobTypeIds(formData.business, jobTypes);
  const handleToggleStatusJobType = (jobTypeId: string) => {
    const nextJobTypeIds = jobTypes
      .map((jobType) => jobType.id)
      .filter((id) => (id === jobTypeId ? !formStatusJobTypeIds.includes(id) : formStatusJobTypeIds.includes(id)));
    setFormData({ ...formData, business: nextJobTypeIds.join(', ') });
  };
  /** Nombres de los Job Types de un status, para la lista y el detalle. */
  const statusJobTypeNames = (business?: string): string =>
    statusJobTypeIds(business, jobTypes).map((jobTypeId) => jobTypeName(jobTypeId, jobTypes)).join(', ');
  const isCavalryStatus = (business?: string): boolean => statusJobTypeIds(business, jobTypes).includes(CAVALRY_JOB_TYPE_ID);

  const handleSave = async () => {
    if (currentSettingView === 'team_catalog') {
      if (!selectedItem) return;
      setIsSaving(true);
      try {
        await updateDoc(doc(db, 'system_users', selectedItem.id), { teamId: formData.teamId });
        handleCloseForm();
      } catch(err) {
        console.error(err);
        alert("Failed to assign team to employee.");
      } finally {
        setIsSaving(false);
      }
      return;
    }

    if (currentSettingView === 'tax') {
      setIsSaving(true);
      try {
        const data = { percentage: Number(formData.percentage) };
        if(taxValue.id === 'tax-1') {
          await settingsService.create(collectionMap.tax, data);
        } else {
          await settingsService.update(collectionMap.tax, taxValue.id, data);
        }
        handleCloseForm();
      } catch(err) { console.error(err); }
      finally { setIsSaving(false); }
      return;
    }

    if (currentSettingView === 'task' && formData.placeIds.length === 0) return alert("Please check at least one Place.");
    if (formData.name.trim() === '') return alert("Name is required.");

    setIsSaving(true);
    const colName = collectionMap[currentSettingView];

    // ⭐ TASK EN VARIAS ÁREAS: en la base sigue siendo una tarea por área. Se
    //    crea en las áreas recién marcadas, se actualiza (nombre y descripción)
    //    en las que ya la tenían y se archiva en las desmarcadas.
    if (currentSettingView === 'task') {
      const taskName = formData.name.trim();
      const taskDescription = formData.description.trim();
      const taskPlan = planTaskPlaces(selectedItem?.name || taskName, selectedItem?.id ?? null, formData.placeIds, tasks);
      try {
        await settingsService.createMany(colName, taskPlan.placeIdsToCreate.map((placeId) => ({
          placeId, name: taskName, description: taskDescription, archived: false,
        })));
        await settingsService.updateMany(colName, [
          ...taskPlan.tasksToUpdate.map((task) => ({ id: task.id, data: { name: taskName, description: taskDescription, archived: false } })),
          ...taskPlan.tasksToArchive.map((task) => ({ id: task.id, data: { archived: true } })),
        ]);
        handleCloseForm();
      } catch (error) {
        console.error("Error saving task:", error);
        alert("Failed to save the task.");
      } finally {
        setIsSaving(false);
      }
      return;
    }

    try {
      // Campos según el catálogo que se edita (estructura dinámica a propósito).
      const dataToSave: Record<string, unknown> = { name: formData.name };
      if (['team','priority','service'].includes(currentSettingView)) dataToSave.business = formData.business;
      // Status: se guardan los ids de sus Job Types (el código viejo de AppSheet se reemplaza por Normal).
      if (currentSettingView === 'status') dataToSave.business = formStatusJobTypeIds.join(', ');
      if (['team','responsable','priority','status','job_type'].includes(currentSettingView)) dataToSave.color = formData.color;
      if (currentSettingView === 'job_type') dataToSave.description = formData.description.trim();
      if (currentSettingView === 'status') {
        dataToSave.order = formData.order;
        dataToSave.cavalryOrder = formStatusJobTypeIds.includes(CAVALRY_JOB_TYPE_ID) ? formData.cavalryOrder : '';
        dataToSave.showInDashboard = formData.showInDashboard;
        dataToSave.dashboardOrder = formData.dashboardOrder;
      }
      if (currentSettingView === 'place') dataToSave.checklist = formData.checklist;
      if (currentSettingView === 'product') dataToSave.price = formData.price;
      if (currentSettingView === 'service') dataToSave.estimatedTime = formData.estimatedTime;

      let finalId: string;
      if (selectedItem && currentSettingView === 'job_type' && isSystemJobType(selectedItem.id)) {
        // Tipo de sistema: su documento puede no existir todavía (se crea con su id fijo).
        finalId = selectedItem.id;
        await settingsService.upsert(colName, finalId, { ...dataToSave, name: formData.name.trim() });
      } else if (selectedItem) {
        finalId = selectedItem.id;
        await settingsService.update(colName, finalId, dataToSave);
      } else {
        finalId = await settingsService.create(colName, dataToSave);
      }

      if (currentSettingView === 'place') {
        // ⭐ Las tareas nuevas del lugar se crean juntas en un solo batch.
        const newTasks = formData.placeTasks
          .filter(pt => pt.id.startsWith('temp-'))
          .map(pt => ({ placeId: finalId, name: pt.name }));
        await settingsService.createMany(collectionMap.task, newTasks);
      }

      handleCloseForm();
    } catch (error) {
      console.error("Error saving setting:", error);
      alert("Failed to save setting.");
    } finally {
      setIsSaving(false);
    }
  };

  // Checklist de Quality Check de cada área (Normal o Carpet) y cómo se nombra
  // un área donde hay que distinguirlas ("Bedroom 1 · Carpet").
  const checklistName = (place: Pick<SettingItem, 'checklist'>): string =>
    QC_CHECKLIST_OPTIONS.find((option) => option.id === placeChecklistType(place))?.name ?? '';
  const checklistOptions = [...QC_CHECKLIST_OPTIONS];
  const placeOptions = places.map((place) => ({
    id: place.id,
    name: placeChecklistType(place) === 'carpet' ? `${place.name} · Carpet` : place.name,
  }));
  // Task: marcar / desmarcar las áreas donde va la tarea.
  const handleToggleTaskPlace = (placeId: string) => {
    const nextPlaceIds = formData.placeIds.includes(placeId)
      ? formData.placeIds.filter((checkedPlaceId) => checkedPlaceId !== placeId)
      : [...formData.placeIds, placeId];
    setFormData({ ...formData, placeIds: nextPlaceIds });
  };
  const handleCheckAllTaskPlaces = () => setFormData({ ...formData, placeIds: placeOptions.map((placeOption) => placeOption.id) });
  const handleClearTaskPlaces = () => setFormData({ ...formData, placeIds: [] });
  const placeLabel = (placeId?: string): string =>
    placeOptions.find((option) => option.id === placeId)?.name ?? 'Unknown Place';

  // "Add Carpet checklist": crea las áreas y tareas de Carpet que falten.
  const handleLoadCarpetChecklist = async () => {
    if (!window.confirm('Add the Carpet checklist areas and tasks? Carpet areas that already exist are kept as they are.')) return;
    setIsSaving(true);
    try {
      const { createdAreaCount, createdTaskCount } = await loadCarpetChecklist(places);
      alert(createdAreaCount > 0
        ? `Carpet checklist added: ${createdAreaCount} areas and ${createdTaskCount} tasks.`
        : 'The Carpet checklist is already loaded: nothing was added.');
    } catch (error) {
      console.error('Error loading the Carpet checklist:', error);
      alert('Could not add the Carpet checklist.');
    } finally {
      setIsSaving(false);
    }
  };

  // "Restore regular checklist": deja el checklist regular (limpieza) con las 6
  // áreas y tareas originales. Antes de escribir muestra qué va a cambiar.
  const handleRestoreRegularChecklist = async () => {
    const plan = planRegularChecklistRestore(places, tasks);
    const createdAreas = plan.areas.filter((area) => !area.existingPlace).map((area) => area.areaName);
    const createdTaskCount = plan.areas.reduce((count, area) => count + area.tasksToCreate.length, 0);
    const reactivatedTaskCount = plan.areas.reduce((count, area) => count + area.tasksToKeep.filter(({ task }) => task.archived).length, 0);
    const removedTasks = plan.areas.flatMap((area) => area.tasksToArchive.map((task) => `${area.areaName} · ${task.name}`));
    const summaryLines = [
      'Restore the regular (cleaning) checklist to its 6 original areas: Porch, Garage, Bathrooms, Kitchen/Dining Room, Rooms, Exterior & Porch.',
      '',
      `Areas to create: ${createdAreas.length > 0 ? createdAreas.join(', ') : 'none'}`,
      `Tasks to add: ${createdTaskCount} · to bring back: ${reactivatedTaskCount}`,
      `Tasks to remove from those areas: ${removedTasks.length}${removedTasks.length > 0 ? ` (${removedTasks.slice(0, 8).join('; ')}${removedTasks.length > 8 ? '…' : ''})` : ''}`,
      `Areas to mark back as Carpet: ${plan.placesToMarkCarpet.length > 0 ? plan.placesToMarkCarpet.map((place) => place.name).join(', ') : 'none'}`,
      '',
      'Nothing is deleted: removed tasks stay in old reports. Continue?',
    ];
    if (!window.confirm(summaryLines.join('\n'))) return;
    const otherPlaceNames = plan.otherPlaces.map((otherPlace) => `${otherPlace.place.name} (${otherPlace.activeTasks.length})`);
    const shouldClearOtherPlaces = otherPlaceNames.length > 0 && window.confirm(
      `These other areas are also in the regular checklist: ${otherPlaceNames.join(', ')}.\n\nOK = take them out of the regular checklist (their tasks are archived).\nCancel = leave them as they are.`,
    );
    setIsSaving(true);
    try {
      await restoreRegularChecklist(plan, places, shouldClearOtherPlaces);
      alert('Regular checklist restored.');
    } catch (error) {
      console.error('Error restoring the regular checklist:', error);
      alert('Could not restore the regular checklist.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenDetail = (item: SettingItem) => {
    setSelectedItem(item);
    setNewTaskInput('');
    setShowQuickAdd(false);
    setIsDetailModalOpen(true);
  };

  // Editar y borrar al final de cada fila de catálogo.
  const actionsCell = (item: SettingItem) => (
    <td data-label="Actions" className="stv-td right">
      <div className="stv-actions-cell">
        <button className="stv-icon-btn" onClick={(e) => { e.stopPropagation(); handleOpenForm(item); }}><Edit2 size={16} /></button>
        <button className="stv-icon-btn delete" onClick={(e) => { e.stopPropagation(); handleDeleteClick(item.id); }}><Trash2 size={16} /></button>
      </div>
    </td>
  );

  // Fila de un registro de sistema (Job Types Carpet / Normal / Cavalry): se edita, no se borra.
  const editOnlyCell = (item: SettingItem) => (
    <td data-label="Actions" className="stv-td right">
      <div className="stv-actions-cell">
        <button className="stv-icon-btn" onClick={(e) => { e.stopPropagation(); handleOpenForm(item); }}><Edit2 size={16} /></button>
      </div>
    </td>
  );

  // ¿Lo que se edita o se ve es un Job Type de sistema? (nombre fijo y sin borrar)
  const isSystemJobTypeItem = currentSettingView === 'job_type' && !!selectedItem && isSystemJobType(selectedItem.id);

  const handleDeleteClick = (id: string) => {
    setItemToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const confirmDeleteTask = async (taskId: string) => {
    if (window.confirm("Delete this task?")) {
      setIsSaving(true);
      try {
        await settingsService.delete(collectionMap.task, taskId);
      } catch(err) { console.error(err); }
      finally { setIsSaving(false); }
    }
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    setIsSaving(true);
    const colName = collectionMap[currentSettingView];

    try {
      await settingsService.delete(colName, itemToDelete);
      
      setItemToDelete(null);
      setIsDeleteModalOpen(false);
      setIsDetailModalOpen(false); 
    } catch(err) {
      console.error(err);
      alert("Failed to delete item.");
    } finally {
      setIsSaving(false);
    }
  };

  // Las archivadas (quitadas de un área) no se listan: solo sirven para leer reportes viejos.
  const sortedTasks = tasks.filter((task) => !task.archived).sort((a, b) => {
    const placeA = places.find(p => p.id === a.placeId)?.name || '';
    const placeB = places.find(p => p.id === b.placeId)?.name || '';
    return placeA.localeCompare(placeB);
  });

  return (
    <div className="settings-wrapper fade-in stv-page">

      {currentSettingView === 'menu' && (
        <>
          <header className="settings-header">
            <div className="header-titles">
              <div className="stv-menu-header-row view-header-title-group">
                <MenuButton onClick={onOpenMenu} />
                <h2 className="stv-menu-title">Settings</h2>
              </div>
              <p className="stv-menu-subtitle">Manage your system parameters and lists</p>
            </div>
          </header>

          <div className="stv-menu-grid">
            {settingsOptions.map((option) => {
              const Icon = option.icon;
              return (
                <button
                  key={option.id}
                  onClick={() => setCurrentSettingView(option.id)}
                  className="stv-menu-card"
                >
                  <div className="stv-menu-card-icon-box">
                    <Icon size={24} />
                  </div>
                  <span className="stv-menu-card-label">{option.label}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {currentSettingView !== 'menu' && activeSettingOption && (
        <div className="table-view-container fade-in">
          <header className="table-view-header stv-table-view-header">
            <div className="table-view-title-group stv-table-view-title-group">
              <div className="stv-menu-header-row view-header-title-group">
                <MenuButton onClick={onOpenMenu} />
                <button className="stv-back-btn" onClick={() => setCurrentSettingView('menu')}>&lt; Back to Settings</button>
              </div>
              <div className="stv-title-icon-row">
                <activeSettingOption.icon size={28} color="#3b82f6" />
                <h2 className="stv-table-title">{activeSettingOption.label}</h2>
              </div>
            </div>

            <div className="stv-header-actions">
              {currentSettingView === 'team_catalog' && (
                <div className="stv-team-filter-group">
                  <span className="stv-team-filter-label">Filter:</span>
                  <select
                    className="stv-input stv-filter-select"
                    value={selectedTeamFilter}
                    onChange={e => setSelectedTeamFilter(e.target.value)}
                  >
                    <option value="All">All Employees</option>
                    <option value="Unassigned">Unassigned</option>
                    {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
              )}

              {currentSettingView === 'place' && (
                <button onClick={handleLoadCarpetChecklist} className="stv-btn-outline" disabled={isSaving} type="button">
                  Add Carpet checklist
                </button>
              )}
              {currentSettingView === 'place' && (
                <button onClick={handleRestoreRegularChecklist} className="stv-btn-outline" disabled={isSaving} type="button">
                  Restore regular checklist
                </button>
              )}

              {currentSettingView !== 'tax' && currentSettingView !== 'team_catalog' && (
                <button onClick={() => handleOpenForm()} className="stv-btn-primary"><Plus size={18} /> Add New</button>
              )}
            </div>
          </header>

          <div className="stv-table-card">
            <div className="stv-table-scroll">
              {isLoading ? (
                 <div className="stv-loading">Loading data...</div>
              ) : (
                <table className="responsive-settings-table stv-table">
                  <thead>
                    <tr>
                      {currentSettingView === 'team_catalog' ? (
                        <>
                          <th className="stv-th">Employee</th>
                          <th className="stv-th">Email</th>
                          <th className="stv-th">Assigned Team</th>
                        </>
                      ) : (
                        <>
                          {currentSettingView === 'status' && (
                            <>
                              <th className="stv-th">Order</th>
                              <th className="stv-th">Cavalry Order</th>
                              <th className="stv-th">Name</th>
                              <th className="stv-th">Job Types</th>
                              <th className="stv-th center">In Dash?</th>
                              <th className="stv-th center">Dash Order</th>
                              <th className="stv-th">Color</th>
                            </>
                          )}

                          {currentSettingView !== 'status' && (
                            <>
                              {currentSettingView === 'task' && <th className="stv-th">Place</th>}

                              {currentSettingView === 'task' ? <th className="stv-th">Task</th> :
                               currentSettingView === 'tax' ? <th className="stv-th">Tax %</th> :
                               currentSettingView === 'business' ? <th className="stv-th">Business</th> :
                               currentSettingView === 'payment' ? <th className="stv-th">Payment Method</th> :
                               <th className="stv-th">Name</th>}

                              {currentSettingView === 'place' && <th className="stv-th">Checklist</th>}
                              {currentSettingView === 'product' && <th className="stv-th">Price</th>}
                              {currentSettingView === 'service' && <th className="stv-th">Estimated time</th>}

                              {(currentSettingView === 'team' || currentSettingView === 'priority' || currentSettingView === 'service') && <th className="stv-th">Business</th>}
                              {(currentSettingView === 'team' || currentSettingView === 'responsable' || currentSettingView === 'priority' || currentSettingView === 'job_type') && <th className="stv-th">Color</th>}
                              {currentSettingView === 'job_type' && <th className="stv-th">Description</th>}
                            </>
                          )}
                        </>
                      )}

                      <th className="stv-th right actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentSettingView === 'team_catalog' && systemUsers
                      .filter(u => {
                        if (selectedTeamFilter === 'All') return true;
                        if (selectedTeamFilter === 'Unassigned') return !u.teamId;
                        return u.teamId === selectedTeamFilter;
                      })
                      .map((u) => {
                        const t = teams.find(team => team.id === u.teamId);
                        return (
                          <tr key={u.id} onClick={() => handleOpenDetail(u)} className="stv-row">
                            <td data-label="Employee" className="stv-td strong">{u.firstName} {u.lastName}</td>
                            <td data-label="Email" className="stv-td muted">{u.email}</td>
                            <td data-label="Assigned Team" className="stv-td">
                              {t ? (
                                <div className="stv-team-cell">
                                  <span className="stv-color-dot sz-12" style={{ '--dot-color': t.color } as CSSProperties}></span>
                                  <span className="stv-team-name">{t.name}</span>
                                </div>
                              ) : (
                                <span className="stv-unassigned-text">Unassigned</span>
                              )}
                            </td>
                            <td data-label="Actions" className="stv-td right">
                              <div className="stv-actions-cell">
                                <button className="stv-icon-btn" onClick={(e) => { e.stopPropagation(); handleOpenForm(u); }}>
                                  <Edit2 size={16} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                    })}

                    {currentSettingView === 'category' && categories.map((cat) => (
                      <tr key={cat.id} onClick={() => handleOpenDetail(cat)} className="stv-row">
                        <td data-label="Name" className="stv-td">{cat.name}</td>
                        {actionsCell(cat)}
                      </tr>
                    ))}

                    {currentSettingView === 'team' && teams.map((team) => (
                      <tr key={team.id} onClick={() => handleOpenDetail(team)} className="stv-row">
                        <td data-label="Name" className="stv-td">{team.name}</td><td data-label="Business" className="stv-td muted">{team.business || '-'}</td><td data-label="Color" className="stv-td"><span className="stv-color-dot sz-16" style={{ '--dot-color': team.color } as CSSProperties}></span></td>
                        {actionsCell(team)}
                      </tr>
                    ))}

                    {currentSettingView === 'responsable' && responsables.map((resp) => (
                      <tr key={resp.id} onClick={() => handleOpenDetail(resp)} className="stv-row">
                        <td data-label="Name" className="stv-td">{resp.name}</td><td data-label="Color" className="stv-td"><span className="stv-color-dot sz-16" style={{ '--dot-color': resp.color } as CSSProperties}></span></td>
                        {actionsCell(resp)}
                      </tr>
                    ))}

                    {currentSettingView === 'priority' && priorities.map((priority) => (
                      <tr key={priority.id} onClick={() => handleOpenDetail(priority)} className="stv-row">
                        <td data-label="Name" className="stv-td">{priority.name}</td><td data-label="Business" className="stv-td muted">{priority.business || '-'}</td><td data-label="Color" className="stv-td"><span className="stv-color-dot sz-16" style={{ '--dot-color': priority.color } as CSSProperties}></span></td>
                        {actionsCell(priority)}
                      </tr>
                    ))}

                    {currentSettingView === 'status' && statuses.map((status) => (
                      <tr key={status.id} onClick={() => handleOpenDetail(status)} className="stv-row">
                        <td data-label="Order" className="stv-td">{status.order}</td>
                        <td data-label="Cavalry Order" className="stv-td">{isCavalryStatus(status.business) && status.cavalryOrder ? status.cavalryOrder : '-'}</td>
                        <td data-label="Name" className="stv-td strong">{status.name}</td>
                        <td data-label="Job Types" className="stv-td muted">{statusJobTypeNames(status.business)}</td>
                        <td data-label="In Dash?" className="stv-td center">
                          <span className={`stv-dash-badge${status.showInDashboard ? ' on' : ''}`}>
                            {status.showInDashboard ? 'Yes' : 'No'}
                          </span>
                        </td>
                        <td data-label="Dash Order" className="stv-td center">{status.showInDashboard ? status.dashboardOrder : '-'}</td>
                        <td data-label="Color" className="stv-td"><span className="stv-color-dot sz-16" style={{ '--dot-color': status.color } as CSSProperties}></span></td>
                        {actionsCell(status)}
                      </tr>
                    ))}

                    {currentSettingView === 'place' && places.map((place) => (
                      <tr key={place.id} onClick={() => handleOpenDetail(place)} className="stv-row">
                        <td data-label="Name" className="stv-td">{place.name}</td>
                        <td data-label="Checklist" className="stv-td muted">{checklistName(place)}</td>
                        {actionsCell(place)}
                      </tr>
                    ))}

                    {currentSettingView === 'task' && sortedTasks.map((task) => {
                      const placeName = placeLabel(task.placeId);
                      return (
                        <tr key={task.id} onClick={() => handleOpenDetail(task)} className="stv-row">
                          <td data-label="Place" className="stv-td muted">{placeName}</td><td data-label="Task" className="stv-td medium">{task.name}</td>
                          {actionsCell(task)}
                        </tr>
                      )
                    })}

                    {currentSettingView === 'product' && products.map((product) => (
                      <tr key={product.id} onClick={() => handleOpenDetail(product)} className="stv-row">
                        <td data-label="Name" className="stv-td">{product.name}</td><td data-label="Price" className="stv-td muted">{product.price ? `$${Number(product.price).toFixed(2)}` : '-'}</td>
                        {actionsCell(product)}
                      </tr>
                    ))}

                    {currentSettingView === 'business' && businesses.map((bus) => (
                      <tr key={bus.id} onClick={() => handleOpenDetail(bus)} className="stv-row">
                        <td data-label="Name" className="stv-td">{bus.name}</td>
                        {actionsCell(bus)}
                      </tr>
                    ))}

                    {currentSettingView === 'job_type' && jobTypes.map((jobType) => (
                      <tr key={jobType.id} onClick={() => handleOpenDetail(jobType)} className="stv-row">
                        <td data-label="Name" className="stv-td medium">{jobType.name}</td>
                        <td data-label="Color" className="stv-td">
                          <span className="stv-color-dot sz-16" style={{ '--dot-color': jobTypeColor(jobType) } as CSSProperties}></span>
                        </td>
                        <td data-label="Description" className="stv-td muted">{jobType.description || '-'}</td>
                        {isSystemJobType(jobType.id) ? editOnlyCell(jobType) : actionsCell(jobType)}
                      </tr>
                    ))}

                    {currentSettingView === 'service' && services.map((srv) => (
                      <tr key={srv.id} onClick={() => handleOpenDetail(srv)} className="stv-row">
                        <td data-label="Name" className="stv-td">{srv.name}</td><td data-label="Est. Time" className="stv-td muted">{srv.estimatedTime || '-'}</td><td data-label="Business" className="stv-td muted">{srv.business || '-'}</td>
                        {actionsCell(srv)}
                      </tr>
                    ))}

                    {currentSettingView === 'payment' && paymentMethods.map((payment) => (
                      <tr key={payment.id} onClick={() => handleOpenDetail(payment)} className="stv-row">
                        <td data-label="Name" className="stv-td">{payment.name}</td>
                        {actionsCell(payment)}
                      </tr>
                    ))}

                    {currentSettingView === 'tax' && (
                      <tr onClick={() => handleOpenDetail(taxValue)} className="stv-row">
                        <td data-label="Tax %" className="stv-td tax-value">{taxValue.percentage}%</td>
                        <td data-label="Actions" className="stv-td right"><div className="stv-actions-cell"><button className="stv-icon-btn" onClick={(e) => { e.stopPropagation(); handleOpenForm(taxValue); }}><Edit2 size={16} /></button></div></td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL DE FORMULARIO (CREAR / EDITAR) BLINDADO CENTRADO --- */}
      {isFormModalOpen && (
        <div className="stv-modal-overlay" onClick={handleCloseForm}>
          <div className={`stv-modal${currentSettingView === 'place' ? ' wide' : ''}`} onClick={e => e.stopPropagation()}>
            <header className="stv-modal-header">
              <h3 className="stv-modal-title">{selectedItem ? 'Edit' : 'New'} {activeSettingOption?.label}</h3>
              <button className="stv-modal-close" onClick={handleCloseForm}><X size={20} /></button>
            </header>
            <div className="stv-modal-body">

              {currentSettingView === 'team_catalog' && (
                <div className="stv-form-group">
                  <div className="stv-employee-summary-box">
                    <strong className="stv-employee-summary-name">{selectedItem?.firstName} {selectedItem?.lastName}</strong>
                    <span className="stv-employee-summary-email">{selectedItem?.email}</span>
                  </div>
                  <label className="stv-label">Assign to Team</label>
                  <CustomSelect
                    options={teams}
                    value={formData.teamId}
                    onChange={(val: string) => setFormData({ ...formData, teamId: val })}
                    placeholder="Select Team..."
                    icon={Users}
                  />
                </div>
              )}

              {currentSettingView === 'task' && (
                <fieldset className="stv-form-group stv-fieldset">
                  <legend className="stv-label">Places <span className="stv-required-mark">*</span></legend>
                  <div className="stv-place-actions">
                    <button type="button" className="stv-place-action" onClick={handleCheckAllTaskPlaces}>Check all</button>
                    <button type="button" className="stv-place-action" onClick={handleClearTaskPlaces}>Clear</button>
                    <span className="stv-place-count">{formData.placeIds.length} checked</span>
                  </div>
                  <div className="stv-place-checks">
                    {placeOptions.map((placeOption) => (
                      <label key={placeOption.id} className="stv-place-check">
                        <input
                          type="checkbox"
                          className="stv-checkbox"
                          checked={formData.placeIds.includes(placeOption.id)}
                          onChange={() => handleToggleTaskPlace(placeOption.id)}
                        />
                        <span>{placeOption.name}</span>
                      </label>
                    ))}
                  </div>
                  <p className="stv-field-note">The task shows in every checked place. Unchecking a place removes it from new inspections there; old reports keep it.</p>
                </fieldset>
              )}

              {currentSettingView === 'tax' ? (
                 <div className="stv-form-group">
                  <label className="stv-label">Tax Percentage (%) <span className="stv-required-mark">*</span></label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoFocus
                    className="stv-input"
                    placeholder="Ej. 8.25"
                    value={formData.percentage}
                    onChange={(e) => {
                      const v = e.target.value;
                      // Permite vacío y decimales con punto: 8, 8., 8.25, .5
                      if (v === '' || /^\d*\.?\d*$/.test(v)) {
                        setFormData({ ...formData, percentage: v });
                      }
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                  />
                </div>
              ) : currentSettingView !== 'team_catalog' && (
                <>
                  {currentSettingView === 'status' && (
                    <>
                      <div className="stv-form-group">
                        <label className="stv-label">Form Order (Dropdown) <span className="stv-required-mark">*</span></label>
                        <input type="number" autoFocus className="stv-input" value={formData.order} onChange={(e) => setFormData({ ...formData, order: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && handleSave()} />
                      </div>

                      {/* NUEVOS CAMPOS PARA STATUS DASHBOARD */}
                      <div className="stv-form-group checkbox-row">
                        <input type="checkbox" id="showDash" checked={formData.showInDashboard} onChange={(e) => setFormData({ ...formData, showInDashboard: e.target.checked })} className="stv-checkbox" />
                        <label htmlFor="showDash" className="stv-label inline">Show as Tab in Dashboard?</label>
                      </div>

                      {formData.showInDashboard && (
                        <div className="stv-form-group">
                          <label className="stv-label">Dashboard Tab Order <span className="stv-required-mark">*</span></label>
                          <input type="number" className="stv-input" value={formData.dashboardOrder} onChange={(e) => setFormData({ ...formData, dashboardOrder: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && handleSave()} />
                        </div>
                      )}
                    </>
                  )}

                  <div className="stv-form-group">
                    <label className="stv-label">
                      {currentSettingView === 'task' ? 'Task Name' :
                       currentSettingView === 'business' ? 'Business Name' :
                       currentSettingView === 'payment' ? 'Payment Method' : 'Name'} <span className="stv-required-mark">*</span>
                    </label>
                    <input type="text" autoFocus={currentSettingView !== 'status'} className="stv-input" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && handleSave()} />
                    {isSystemJobTypeItem && (
                      <p className="stv-field-note">System job type: you can rename it, but it cannot be deleted.</p>
                    )}
                  </div>

                  {currentSettingView === 'job_type' && (
                    <div className="stv-form-group">
                      <label className="stv-label">Description</label>
                      <input type="text" className="stv-input" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && handleSave()} />
                    </div>
                  )}

                  {currentSettingView === 'task' && (
                    <div className="stv-form-group">
                      <label className="stv-label">Description (what to check)</label>
                      <input type="text" className="stv-input" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && handleSave()} />
                    </div>
                  )}

                  {currentSettingView === 'place' && (
                    <div className="stv-form-group">
                      <label className="stv-label">Checklist</label>
                      <CustomSelect
                        options={checklistOptions}
                        value={formData.checklist}
                        onChange={(val: string) => setFormData({ ...formData, checklist: val === 'carpet' ? 'carpet' : 'normal' })}
                        placeholder="Select a checklist..."
                        icon={ClipboardList}
                      />
                    </div>
                  )}

                  {currentSettingView === 'product' && (
                    <div className="stv-form-group">
                      <label className="stv-label">Price ($)</label>
                      <input type="number" step="0.01" className="stv-input" value={formData.price} onChange={(e) => setFormData({ ...formData, price: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && handleSave()} placeholder="0.00" />
                    </div>
                  )}

                  {currentSettingView === 'service' && (
                    <div className="stv-form-group">
                      <label className="stv-label">Estimated time (min)</label>
                      <input type="number" className="stv-input" value={formData.estimatedTime} onChange={(e) => setFormData({ ...formData, estimatedTime: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && handleSave()} />
                    </div>
                  )}

                  {currentSettingView === 'status' && (
                    <fieldset className="stv-form-group stv-fieldset">
                      <legend className="stv-label">Job Types <span className="stv-required-mark">*</span></legend>
                      <div className="stv-business-options">
                        {jobTypes.map((jobType) => {
                          const isChecked = formStatusJobTypeIds.includes(jobType.id);
                          return (
                            <label key={jobType.id} className="stv-form-group checkbox-row">
                              <input type="checkbox" className="stv-checkbox" checked={isChecked} disabled={isChecked && formStatusJobTypeIds.length === 1} onChange={() => handleToggleStatusJobType(jobType.id)} />
                              <span className="stv-color-dot sz-16" style={{ '--dot-color': jobTypeColor(jobType) } as CSSProperties}></span>
                              <span className="stv-label inline">{jobType.name}</span>
                            </label>
                          );
                        })}
                      </div>
                      <p className="stv-field-note">The status shows in the pipeline of each checked job type. A job type with no status of its own uses the Normal ones.</p>
                    </fieldset>
                  )}

                  {currentSettingView === 'status' && formStatusJobTypeIds.includes(CAVALRY_JOB_TYPE_ID) && (
                    <div className="stv-form-group">
                      <label className="stv-label">Form Order (Cavalry)</label>
                      <input type="number" className="stv-input" placeholder="Same as Form Order" value={formData.cavalryOrder} onChange={(e) => setFormData({ ...formData, cavalryOrder: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && handleSave()} />
                    </div>
                  )}

                  {(currentSettingView === 'team' || currentSettingView === 'priority' || currentSettingView === 'service') && (
                    <div className="stv-form-group">
                      <label className="stv-label">Business</label>
                      <input type="text" className="stv-input" value={formData.business} onChange={(e) => setFormData({ ...formData, business: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && handleSave()} />
                    </div>
                  )}

                  {(currentSettingView === 'team' || currentSettingView === 'responsable' || currentSettingView === 'priority' || currentSettingView === 'status' || currentSettingView === 'job_type') && (
                    <div className="stv-form-group">
                      <label className="stv-label">Color Identifier</label>
                      <div className="stv-color-picker-row">
                        <input type="color" className="stv-color-native-input" value={formData.color.length === 7 ? formData.color : '#000000'} onChange={(e) => setFormData({ ...formData, color: e.target.value })} />
                        <input type="text" className="stv-input narrow" value={formData.color.toUpperCase()} onChange={handleColorTextChange} placeholder="#000000" />
                      </div>
                    </div>
                  )}

                  {currentSettingView === 'place' && (
                    <div className="stv-form-group spaced">
                      <label className="stv-label">Tasks associated with this Place</label>
                      <div className="stv-place-tasks-row">
                        <input type="text" className="stv-input grow" placeholder="Add a new task..." value={newTaskInput} onChange={(e) => setNewTaskInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAddTempTask(e)} />
                        <button className="stv-btn-outline small" onClick={() => handleAddTempTask()}>Add</button>
                      </div>
                      <ul className="stv-place-tasks-list">
                        {formData.placeTasks.length === 0 && <li className="stv-place-task-empty">No tasks added yet.</li>}
                        {formData.placeTasks.map((t) => (
                          <li key={t.id} className="stv-place-task-item">
                            <span className="stv-place-task-name">{t.name}</span>
                            <button className="stv-place-task-remove-btn" onClick={() => setFormData({...formData, placeTasks: formData.placeTasks.filter(pt => pt.id !== t.id)})}><Trash2 size={16}/></button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}

            </div>
            <footer className="stv-modal-footer">
              <button className="stv-btn-outline" onClick={handleCloseForm} disabled={isSaving}>Cancel</button>
              <button className="stv-btn-primary" onClick={handleSave} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save'}</button>
            </footer>
          </div>
        </div>
      )}

      {/* --- MODAL DE DETALLES BLINDADO CENTRADO --- */}
      {isDetailModalOpen && selectedItem && (
        <div className="stv-modal-overlay" onClick={() => setIsDetailModalOpen(false)}>
          <div className={`stv-modal${currentSettingView === 'place' ? ' wide' : ''}`} onClick={e => e.stopPropagation()}>
            <header className="stv-modal-header">
              <h3 className="stv-modal-title">{activeSettingOption?.label} Details</h3>
              <button className="stv-modal-close" onClick={() => setIsDetailModalOpen(false)}><X size={20} /></button>
            </header>
            <div className="stv-modal-body">

              {currentSettingView === 'team_catalog' ? (
                <dl className="stv-detail-list">
                  <div className="stv-detail-item"><dt className="stv-detail-label">Employee Name</dt><dd className="stv-detail-value">{selectedItem.firstName} {selectedItem.lastName}</dd></div>
                  <div className="stv-detail-item"><dt className="stv-detail-label">Email Address</dt><dd className="stv-detail-value">{selectedItem.email}</dd></div>
                  <div className="stv-detail-item">
                    <dt className="stv-detail-label">Assigned Team</dt>
                    {teams.find(t => t.id === selectedItem.teamId) ? (
                      <dd className="stv-detail-value-row">
                        <span className="stv-color-dot sz-16" style={{ '--dot-color': teams.find(t => t.id === selectedItem.teamId)?.color } as CSSProperties}></span>
                        <span className="stv-detail-value">{teams.find(t => t.id === selectedItem.teamId)?.name}</span>
                      </dd>
                    ) : (
                      <dd className="stv-detail-value muted-italic">Unassigned</dd>
                    )}
                  </div>
                </dl>
              ) : currentSettingView === 'place' ? (
                <>
                  <div className="stv-detail-item">
                    <span className="stv-detail-label">PLACE NAME:</span>
                    <span className="stv-detail-value">{selectedItem.name}</span>
                  </div>

                  <div className="stv-place-detail-header">
                    <h4 className="stv-place-detail-title">Associated Tasks</h4>
                    <button className="stv-add-task-btn" onClick={() => setShowQuickAdd(!showQuickAdd)}>+ Add Task</button>
                  </div>

                  <div className="stv-place-tasks-table-wrap">
                    <table className="responsive-settings-table stv-table">
                      <thead>
                        <tr><th className="stv-th">TASK NAME</th><th className="stv-th right actions">ACTION</th></tr>
                      </thead>
                      <tbody>
                        {tasks.filter(t => t.placeId === selectedItem.id).length === 0 && !showQuickAdd && (
                          <tr><td colSpan={2} className="stv-td empty">No tasks linked.</td></tr>
                        )}

                        {tasks.filter(t => t.placeId === selectedItem.id).map(t => (
                          <tr key={t.id}>
                            <td data-label="Task Name" className="stv-td">{t.name}</td>
                            <td data-label="Action" className="stv-td right"><button className="stv-remove-task-btn" onClick={() => confirmDeleteTask(t.id)} disabled={isSaving}>{isSaving ? '...' : 'Remove'}</button></td>
                          </tr>
                        ))}

                        {showQuickAdd && (
                          <tr>
                            <td className="stv-td"><input type="text" className="stv-input" placeholder="Type new task and press Enter..." value={newTaskInput} onChange={(e) => setNewTaskInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleQuickAddTask(); } }} autoFocus /></td>
                            <td className="stv-td right"><button className="stv-save-task-btn" onClick={handleQuickAddTask} disabled={isSaving}>Save</button></td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : currentSettingView === 'tax' ? (
                <div className="stv-detail-item"><span className="stv-detail-label">Current Tax</span><span className="stv-detail-value large">{selectedItem.percentage}%</span></div>
              ) : (
                <dl className="stv-detail-list">
                  {currentSettingView === 'status' && (
                    <div className="stv-detail-item"><dt className="stv-detail-label">Form Order</dt><dd className="stv-detail-value">{selectedItem.order}</dd></div>
                  )}
                  {currentSettingView === 'status' && isCavalryStatus(selectedItem.business) && (
                    <div className="stv-detail-item"><dt className="stv-detail-label">Form Order (Cavalry)</dt><dd className="stv-detail-value">{selectedItem.cavalryOrder || 'Same as Form Order'}</dd></div>
                  )}
                  {currentSettingView === 'task' && (
                    <div className="stv-detail-item"><dt className="stv-detail-label">Place</dt><dd className="stv-detail-value">{placeLabel(selectedItem.placeId)}</dd></div>
                  )}
                  {(currentSettingView === 'task' || currentSettingView === 'job_type') && selectedItem.description && (
                    <div className="stv-detail-item"><dt className="stv-detail-label">Description</dt><dd className="stv-detail-value">{selectedItem.description}</dd></div>
                  )}

                  <div className="stv-detail-item">
                    <dt className="stv-detail-label">
                      {currentSettingView === 'task' ? 'Task Name' : currentSettingView === 'business' ? 'Business Name' : currentSettingView === 'payment' ? 'Payment Method' : 'Name'}
                    </dt>
                    <dd className="stv-detail-value">{selectedItem.name}</dd>
                  </div>

                  {currentSettingView === 'product' && (
                    <div className="stv-detail-item"><dt className="stv-detail-label">Price</dt><dd className="stv-detail-value">{selectedItem.price ? `$${Number(selectedItem.price).toFixed(2)}` : 'N/A'}</dd></div>
                  )}

                  {currentSettingView === 'service' && (
                    <div className="stv-detail-item"><dt className="stv-detail-label">Estimated time (min)</dt><dd className="stv-detail-value">{selectedItem.estimatedTime || 'N/A'}</dd></div>
                  )}

                  {(currentSettingView === 'team' || currentSettingView === 'priority' || currentSettingView === 'status' || currentSettingView === 'service') && (
                    <div className="stv-detail-item"><dt className="stv-detail-label">{currentSettingView === 'status' ? 'Job Types' : 'Business'}</dt><dd className="stv-detail-value">{currentSettingView === 'status' ? statusJobTypeNames(selectedItem.business) : (selectedItem.business || 'N/A')}</dd></div>
                  )}

                  {currentSettingView === 'status' && (
                    <>
                      <div className="stv-detail-item"><dt className="stv-detail-label">Show in Dashboard?</dt><dd className="stv-detail-value">{selectedItem.showInDashboard ? 'Yes' : 'No'}</dd></div>
                      {selectedItem.showInDashboard && (
                         <div className="stv-detail-item"><dt className="stv-detail-label">Dashboard Tab Order</dt><dd className="stv-detail-value">{selectedItem.dashboardOrder}</dd></div>
                      )}
                    </>
                  )}

                  {(currentSettingView === 'team' || currentSettingView === 'responsable' || currentSettingView === 'priority' || currentSettingView === 'status' || currentSettingView === 'job_type') && (
                    <div className="stv-detail-item">
                      <dt className="stv-detail-label">Color</dt>
                      <dd className="stv-detail-value-row">
                        <span className="stv-color-dot sz-24" style={{ '--dot-color': selectedItem.color } as CSSProperties}></span>
                        <span className="stv-detail-value mono">{selectedItem.color?.toUpperCase()}</span>
                      </dd>
                    </div>
                  )}
                </dl>
              )}

            </div>

            <footer className={`stv-modal-footer${(currentSettingView === 'tax' || currentSettingView === 'team_catalog') ? '' : ' between'}`}>
              {currentSettingView !== 'tax' && currentSettingView !== 'team_catalog' && !isSystemJobTypeItem && (
                <button className="stv-btn-danger-light" onClick={() => handleDeleteClick(selectedItem.id)}>
                  <Trash2 size={16}/> Delete {activeSettingOption?.label}
                </button>
              )}

              <div className="stv-detail-footer-actions">
                <button className="stv-btn-outline borderless" onClick={() => setIsDetailModalOpen(false)}>Close</button>
                <button className="stv-btn-primary" onClick={() => handleOpenForm(selectedItem)}>
                  <Edit2 size={16}/> Edit {activeSettingOption?.label}
                </button>
              </div>
            </footer>

          </div>
        </div>
      )}

      {/* --- MODAL DE CONFIRMACIÓN DE ELIMINACIÓN BLINDADO CENTRADO --- */}
      {isDeleteModalOpen && (
        <div className="stv-modal-overlay" onClick={() => setIsDeleteModalOpen(false)}>
          <div className="stv-modal" onClick={e => e.stopPropagation()}>
            <header className="stv-modal-header">
              <h3 className="stv-modal-title">Confirm Deletion</h3>
              <button className="stv-modal-close" onClick={() => setIsDeleteModalOpen(false)}><X size={20} /></button>
            </header>
            <div className="stv-modal-body">
              <p className="stv-delete-confirm-text">Are you sure you want to delete this record? This action cannot be undone.</p>
            </div>
            <footer className="stv-modal-footer">
              <button className="stv-btn-outline" onClick={() => setIsDeleteModalOpen(false)} disabled={isSaving}>Cancel</button>
              <button className="stv-btn-primary danger" onClick={confirmDelete} disabled={isSaving}>{isSaving ? 'Deleting...' : 'Delete'}</button>
            </footer>
          </div>
        </div>
      )}

    </div>
  );
}