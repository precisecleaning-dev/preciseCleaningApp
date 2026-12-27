// src/features/client-portal/ClientPortalView.tsx
// ============================================================================
// CLIENT PORTAL (versión de prueba) — lo que verá un cliente (property manager)
// de sus propiedades: estado de cada trabajo, fotos e historial.
//
// Por ahora es una VISTA PREVIA dentro de la app del equipo: quien la abre
// elige un cliente y ve su portal. Los clientes todavía no tienen usuario ni
// contraseña; eso llega en un paso siguiente, junto con las reglas de
// Firestore que limiten a cada cliente a sus propias casas.
//
// Solo lectura: no escribe nada.
// ============================================================================
import { useState } from 'react';
import { Menu } from 'lucide-react';
import type { ClientPortalJob, Customer, Property } from '../../types/index';
import { useLiveCollection, useLiveData } from '../../shared/data/liveCollections';
import { buildClientPortalJobs, housesOfCustomer, summarizeClientPortalJobs } from './clientPortalModel';
import ClientPortalJobDetail from './components/ClientPortalJobDetail';
import ClientPortalJobRow from './components/ClientPortalJobRow';
import './ClientPortalView.css';

interface ClientPortalViewProps {
  properties: Property[];
  onOpenMenu: () => void;
}

/** Secciones del portal. Solo "Properties" está construida en esta versión. */
const PORTAL_SECTIONS = ['Properties', 'Schedule', 'Messages', 'Requests', 'Invoices'] as const;
const ACTIVE_SECTION = 'Properties';

const sortCustomersByName = (customers: Customer[]): Customer[] =>
  [...customers].sort((firstCustomer, secondCustomer) => (firstCustomer.name || '').localeCompare(secondCustomer.name || ''));

const monthLabel = (today: Date): string => today.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

const ClientPortalView = ({ properties, onOpenMenu }: ClientPortalViewProps) => {
  const { data: customers, loaded: areCustomersLoaded } = useLiveCollection('customers');
  const statuses = useLiveData('statuses');
  const services = useLiveData('services');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedHouseId, setSelectedHouseId] = useState<string | null>(null);

  const today = new Date();
  const sortedCustomers = sortCustomersByName(customers);
  const selectedCustomer = sortedCustomers.find((customer) => customer.id === selectedCustomerId) ?? null;
  const jobs = selectedCustomer
    ? buildClientPortalJobs(housesOfCustomer(properties, selectedCustomer, customers), statuses, services, today)
    : [];
  const summary = summarizeClientPortalJobs(jobs, today);
  // Sin propiedad elegida (o si ya no está en la lista) se muestra la primera.
  const selectedJob = jobs.find((job) => job.house.id === selectedHouseId) ?? jobs[0] ?? null;

  const handleSelectCustomer = (customerId: string) => {
    setSelectedCustomerId(customerId);
    setSelectedHouseId(null);
  };
  const handleSelectJob = (job: ClientPortalJob) => setSelectedHouseId(job.house.id);

  return (
    <div className="cpv-page">
      <div className="cpv-preview-bar">
        <button type="button" className="cpv-menu-btn" aria-label="Open menu" onClick={onOpenMenu}><Menu size={20} /></button>
        <span className="cpv-preview-text">
          <strong>Client Portal · preview.</strong> This is what the client will see. Client logins are not enabled yet.
        </span>
        <label className="cpv-customer-picker">
          <span className="cpv-customer-label">View as client</span>
          <select
            className="cpv-customer-select"
            value={selectedCustomerId}
            onChange={(event) => handleSelectCustomer(event.target.value)}
          >
            <option value="">{areCustomersLoaded ? 'Choose a client…' : 'Loading clients…'}</option>
            {sortedCustomers.map((customer) => (
              <option key={customer.id} value={customer.id}>{customer.name}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="cpv-portal">
        <header className="cpv-topbar">
          <span className="cpv-brand">
            <span className="cpv-brand-mark" aria-hidden="true">PC</span>
            Precise Cleaning
            <span className="cpv-brand-tag">Client portal</span>
          </span>
          <nav className="cpv-nav" aria-label="Portal sections">
            {PORTAL_SECTIONS.map((section) => (
              <button
                key={section}
                type="button"
                className={`cpv-nav-item${section === ACTIVE_SECTION ? ' active' : ''}`}
                disabled={section !== ACTIVE_SECTION}
                title={section === ACTIVE_SECTION ? undefined : 'Coming soon'}
              >
                {section}
              </button>
            ))}
          </nav>
          <span className="cpv-client-name">{selectedCustomer?.name ?? 'No client selected'}</span>
        </header>

        {selectedCustomer ? (
          <main className="cpv-content">
            <div className="cpv-heading-row">
              <div>
                <h1 className="cpv-title">Your properties</h1>
                <p className="cpv-subtitle">Cleaning, carpet and repairs — status and photos for every unit.</p>
              </div>
              <button type="button" className="cpv-request-btn" disabled title="Coming soon">+ Request a service</button>
            </div>

            <div className="cpv-summary">
              <div className="cpv-summary-card">
                <span className="cpv-summary-label">Active jobs</span>
                <span className="cpv-summary-value">{summary.activeJobs}</span>
                <span className="cpv-summary-note">{summary.cleaningNow} cleaning now · {summary.scheduled} scheduled</span>
              </div>
              <div className="cpv-summary-card">
                <span className="cpv-summary-label">Done this month</span>
                <span className="cpv-summary-value">{summary.doneThisMonth}</span>
                <span className="cpv-summary-note">{monthLabel(today)}</span>
              </div>
              <div className="cpv-summary-card">
                <span className="cpv-summary-label">Open invoices</span>
                <span className={`cpv-summary-value${summary.openInvoices > 0 ? ' alert' : ''}`}>{summary.openInvoices}</span>
                <span className="cpv-summary-note">Invoice sent · waiting for payment</span>
              </div>
            </div>

            {jobs.length > 0 && selectedJob ? (
              <div className="cpv-columns">
                <div className="cpv-list">
                  {jobs.map((job) => (
                    <ClientPortalJobRow
                      key={job.house.id}
                      job={job}
                      isSelected={job.house.id === selectedJob.house.id}
                      onSelectJob={handleSelectJob}
                    />
                  ))}
                </div>
                {/* key: al cambiar de propiedad el panel arranca de nuevo (fotos en "After"). */}
                <ClientPortalJobDetail key={selectedJob.house.id} job={selectedJob} />
              </div>
            ) : (
              <p className="cpv-empty">This client has no recent properties to show.</p>
            )}
          </main>
        ) : (
          <p className="cpv-empty">Choose a client above to preview their portal.</p>
        )}
      </div>
    </div>
  );
};

export default ClientPortalView;
