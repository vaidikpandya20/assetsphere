import { useState } from 'react';
import {
  Laptop,
  Plus,
  Pencil,
  Trash2,
  UserPlus,
  RotateCcw,
  Wrench,
  LifeBuoy,
  Search,
  CheckCircle2,
} from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import HowItWorks from '../../components/ui/HowItWorks';
import { useLiveData, formatLocalDateTime } from '../../hooks/useLiveData';
import { useToast } from '../../context/ToastContext';
import { opsService } from '../../services/opsService';
import {
  OrgConfirm,
  OrgEmpty,
  OrgField,
  OrgHeroHeader,
  OrgKpiCard,
  OrgModal,
  orgInputClass,
  orgSelectClass,
  statusBadgeVariant,
} from './orgUi';

export default function ItAssetsDashboard() {
  const { notify } = useToast();
  const [search, setSearch] = useState('');
  const [assetModal, setAssetModal] = useState(null);
  const [allocModal, setAllocModal] = useState(null);
  const [maintModal, setMaintModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [saving, setSaving] = useState(false);

  const { data, loading, lastSyncedAt, refresh } = useLiveData(
    async () => {
      const [assets, allocations, employees, maintenance, tickets] = await Promise.all([
        opsService.listAssets(),
        opsService.listAllocations(),
        opsService.listEmployees(),
        opsService.listMaintenance(),
        opsService.listTickets(),
      ]);
      return {
        assets: assets.assets || [],
        allocations: allocations.allocations || [],
        employees: employees.employees || [],
        maintenance: maintenance.maintenance || [],
        tickets: tickets.tickets || [],
      };
    },
    [],
    { intervalMs: 25000 }
  );

  const assets = data?.assets || [];
  const allocations = data?.allocations || [];
  const employees = data?.employees || [];
  const maintenance = data?.maintenance || [];
  const tickets = data?.tickets || [];

  const filteredAssets = assets.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      a.name?.toLowerCase().includes(q) ||
      a.assetTag?.toLowerCase().includes(q) ||
      a.category?.toLowerCase().includes(q) ||
      a.assignedToName?.toLowerCase().includes(q)
    );
  });

  const handleSaveAsset = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    setSaving(true);
    try {
      if (assetModal?.id) {
        await opsService.updateAsset(assetModal.id, {
          name: raw.name,
          category: raw.category,
          brand: raw.brand,
          serialNumber: raw.serialNumber,
          value: Number(raw.value || 0),
          status: raw.status,
        });
        notify({ title: 'Asset updated', variant: 'success' });
      } else {
        await opsService.createAsset({
          name: raw.name,
          assetTag: raw.assetTag || undefined,
          category: raw.category,
          brand: raw.brand,
          serialNumber: raw.serialNumber,
          value: Number(raw.value || 0),
        });
        notify({ title: 'Asset registered in MongoDB', variant: 'success' });
      }
      setAssetModal(null);
      refresh();
    } catch (err) {
      notify({ title: 'Save failed', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleAllocate = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    setSaving(true);
    try {
      await opsService.allocateAsset({
        assetId: allocModal.id,
        employeeId: raw.employeeId,
        notes: raw.notes,
      });
      notify({
        title: 'Asset allocated',
        description: `${allocModal.name} assigned and synced to employee dashboard.`,
        variant: 'success',
      });
      setAllocModal(null);
      refresh();
    } catch (err) {
      notify({ title: 'Allocation failed', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleReturn = async (allocId) => {
    try {
      await opsService.returnAsset(allocId);
      notify({ title: 'Asset marked returned & available', variant: 'success' });
      refresh();
    } catch (err) {
      notify({ title: 'Return failed', description: err.message, variant: 'error' });
    }
  };

  const handleCreateMaint = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    setSaving(true);
    try {
      await opsService.createMaintenance({
        title: raw.title,
        assetTag: raw.assetTag,
        priority: raw.priority,
        description: raw.description,
      });
      notify({ title: 'Maintenance request logged', variant: 'success' });
      setMaintModal(false);
      refresh();
    } catch (err) {
      notify({ title: 'Failed', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <OrgHeroHeader
        badge="IT / Asset Manager · Hardware & Support"
        badgeVariant="accent"
        title="IT Assets & Operations"
        subtitle="Track hardware inventory, allocate assets atomically to employees, manage maintenance, and resolve IT tickets."
        lastSyncedAt={lastSyncedAt}
        loading={loading}
        onRefresh={refresh}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setMaintModal(true)}>
              <Wrench className="w-3.5 h-3.5" /> Log Maintenance
            </Button>
            <Button size="sm" onClick={() => setAssetModal({})}>
              <Plus className="w-3.5 h-3.5" /> Register Asset
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <OrgKpiCard label="Total Assets" value={assets.length} subtitle="Registered inventory" icon={Laptop} tone="brand" />
        <OrgKpiCard label="Allocated" value={assets.filter((a) => a.status === 'allocated').length} subtitle={`${assets.filter((a) => a.status === 'available').length} available`} icon={CheckCircle2} tone="success" />
        <OrgKpiCard label="Maintenance Open" value={maintenance.filter((m) => m.status !== 'completed' && m.status !== 'closed').length} subtitle={`${maintenance.length} total`} icon={Wrench} tone="warning" />
        <OrgKpiCard label="Support Tickets" value={tickets.filter((t) => t.status !== 'resolved' && t.status !== 'closed').length} subtitle={`${tickets.length} logged`} icon={LifeBuoy} tone="accent" />
      </div>

      {/* Asset Registry Table */}
      <HowItWorks
        title="How IT Assets & Support works"
        whatItDoes="Tracks company hardware, assigns or returns assets to employees, logs maintenance, and resolves IT tickets."
        whyUseful="Prevents lost equipment, records custody history, and links each asset to the assigned employee in the 3D Digital Twin."
        dataUsed="Live MongoDB assets, assetAllocations, employees, maintenance, and supportTickets collections."
        result="Atomic status updates (available/allocated), employee notifications, and complete audit trail entries."
      />

      <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-ink">Asset Inventory ({filteredAssets.length})</h2>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tag, name, assignee..."
              className={`${orgInputClass} pl-8`}
            />
          </div>
        </div>
        {filteredAssets.length === 0 ? (
          <OrgEmpty
            icon={Laptop}
            title="No IT assets registered"
            description="Register laptops, monitors, licenses, or network gear to begin tracking allocations."
            action={
              <Button size="sm" onClick={() => setAssetModal({})}>
                <Plus className="w-3.5 h-3.5" /> Register Asset
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-subtle border-b border-border text-[10.5px] uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="py-3 px-4 font-semibold">Asset</th>
                  <th className="py-3 px-4 font-semibold">Tag</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold">Assigned To</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {filteredAssets.map((a) => {
                  const activeAlloc = allocations.find((al) => al.assetId === a.id && al.status === 'active');
                  return (
                    <tr key={a.id} className="hover:bg-surface-subtle/50">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-ink">{a.name}</p>
                        <p className="text-[11px] text-ink-muted">{[a.brand, a.serialNumber].filter(Boolean).join(' · ') || '—'}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-brand-700">{a.assetTag}</td>
                      <td className="py-3 px-4 text-ink-secondary">{a.category}</td>
                      <td className="py-3 px-4 text-ink">{a.assignedToName || <span className="text-ink-muted">Unassigned</span>}</td>
                      <td className="py-3 px-4"><Badge variant={statusBadgeVariant(a.status)}>{a.status}</Badge></td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                        {a.status !== 'allocated' ? (
                          <button
                            type="button"
                            onClick={() => setAllocModal(a)}
                            className="p-1.5 rounded-lg hover:bg-brand-50 text-brand-700 cursor-pointer"
                            title="Allocate to Employee"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                          </button>
                        ) : activeAlloc ? (
                          <button
                            type="button"
                            onClick={() => handleReturn(activeAlloc.id)}
                            className="p-1.5 rounded-lg hover:bg-warning-50 text-warning-600 cursor-pointer"
                            title="Mark Returned"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setAssetModal(a)}
                          className="p-1.5 rounded-lg hover:bg-surface-subtle text-ink-secondary cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirm(a)}
                          className="p-1.5 rounded-lg hover:bg-danger-50 text-danger-600 cursor-pointer"
                          title="Retire / Soft Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Maintenance + Support Tickets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">Maintenance Queue ({maintenance.length})</h3>
          </div>
          {maintenance.length === 0 ? (
            <OrgEmpty icon={Wrench} title="No maintenance requests" description="Hardware servicing and repair tasks appear here." />
          ) : (
            <ul className="divide-y divide-border/80 text-xs max-h-[300px] overflow-y-auto">
              {maintenance.map((m) => (
                <li key={m.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-ink">{m.title}</p>
                      <Badge variant={statusBadgeVariant(m.priority)}>{m.priority}</Badge>
                      <Badge variant={statusBadgeVariant(m.status)}>{m.status}</Badge>
                    </div>
                    <p className="text-ink-muted mt-0.5">{m.assetTag ? `${m.assetTag} · ` : ''}{formatLocalDateTime(m.createdAt)}</p>
                  </div>
                  {m.status !== 'completed' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        await opsService.updateMaintenance(m.id, { status: 'completed' });
                        notify({ title: 'Maintenance completed', variant: 'success' });
                        refresh();
                      }}
                    >
                      Complete
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-sm font-semibold text-ink">IT Support Tickets ({tickets.length})</h3>
          </div>
          {tickets.length === 0 ? (
            <OrgEmpty icon={LifeBuoy} title="No support tickets" description="Tickets raised by employees show up here instantly." />
          ) : (
            <ul className="divide-y divide-border/80 text-xs max-h-[300px] overflow-y-auto">
              {tickets.map((t) => (
                <li key={t.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-brand-700 font-semibold">{t.ticketCode}</span>
                      <p className="font-semibold text-ink truncate">{t.subject}</p>
                      <Badge variant={statusBadgeVariant(t.status)}>{t.status}</Badge>
                    </div>
                    <p className="text-ink-muted mt-0.5">{t.requesterName} · {t.priority} · {formatLocalDateTime(t.createdAt)}</p>
                  </div>
                  {t.status !== 'resolved' && t.status !== 'closed' && (
                    <Button
                      size="sm"
                      onClick={async () => {
                        await opsService.updateTicket(t.id, { status: 'resolved' });
                        notify({ title: `Ticket ${t.ticketCode} resolved`, variant: 'success' });
                        refresh();
                      }}
                    >
                      Resolve
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Register/Edit Asset Modal */}
      <OrgModal open={Boolean(assetModal)} onClose={() => setAssetModal(null)} title={assetModal?.id ? 'Edit Asset' : 'Register Asset'}>
        <form onSubmit={handleSaveAsset} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OrgField label="Asset Name"><input name="name" required defaultValue={assetModal?.name || ''} placeholder='MacBook Pro 14"' className={orgInputClass} /></OrgField>
            <OrgField label="Category"><input name="category" required defaultValue={assetModal?.category || 'Laptop'} className={orgInputClass} /></OrgField>
            {!assetModal?.id && (
              <OrgField label="Asset Tag" optional><input name="assetTag" placeholder="Auto-generated" className={orgInputClass} /></OrgField>
            )}
            <OrgField label="Brand" optional><input name="brand" defaultValue={assetModal?.brand || ''} className={orgInputClass} /></OrgField>
            <OrgField label="Serial Number" optional><input name="serialNumber" defaultValue={assetModal?.serialNumber || ''} className={orgInputClass} /></OrgField>
            <OrgField label="Value (USD)" optional><input name="value" type="number" min={0} defaultValue={assetModal?.value || 0} className={orgInputClass} /></OrgField>
            {assetModal?.id && (
              <OrgField label="Status">
                <select name="status" defaultValue={assetModal.status} className={orgSelectClass}>
                  <option value="available">Available</option>
                  <option value="allocated">Allocated</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="retired">Retired</option>
                </select>
              </OrgField>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => setAssetModal(null)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving}>Save Asset</Button>
          </div>
        </form>
      </OrgModal>

      {/* Allocate Asset Modal */}
      <OrgModal open={Boolean(allocModal)} onClose={() => setAllocModal(null)} title={`Allocate · ${allocModal?.name || ''}`}>
        <form onSubmit={handleAllocate} className="space-y-3.5">
          {employees.length === 0 ? (
            <p className="text-xs text-danger-600">Add an employee in the HR dashboard first before allocating assets.</p>
          ) : (
            <>
              <OrgField label="Assign to Employee">
                <select name="employeeId" required className={orgSelectClass}>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>{e.fullName} ({e.employeeCode})</option>
                  ))}
                </select>
              </OrgField>
              <OrgField label="Notes" optional><input name="notes" placeholder="Handover notes..." className={orgInputClass} /></OrgField>
            </>
          )}
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => setAllocModal(null)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving} disabled={employees.length === 0}>Allocate Asset</Button>
          </div>
        </form>
      </OrgModal>

      {/* Log Maintenance Modal */}
      <OrgModal open={maintModal} onClose={() => setMaintModal(false)} title="Log Maintenance Request">
        <form onSubmit={handleCreateMaint} className="space-y-3.5">
          <OrgField label="Title"><input name="title" required placeholder="Battery replacement" className={orgInputClass} /></OrgField>
          <div className="grid grid-cols-2 gap-3">
            <OrgField label="Asset Tag" optional><input name="assetTag" placeholder="AST-..." className={orgInputClass} /></OrgField>
            <OrgField label="Priority">
              <select name="priority" defaultValue="medium" className={orgSelectClass}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </OrgField>
          </div>
          <OrgField label="Description" optional><textarea name="description" rows={3} className={`${orgInputClass} h-auto py-2`} /></OrgField>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => setMaintModal(false)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving}>Submit Request</Button>
          </div>
        </form>
      </OrgModal>

      <OrgConfirm
        open={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        title={`Retire "${deleteConfirm?.name}"?`}
        message="This asset will be soft-deleted (isDeleted: true) and marked retired in the audit log."
        confirmLabel="Retire Asset"
        onConfirm={async () => {
          try {
            await opsService.deleteAsset(deleteConfirm.id);
            notify({ title: 'Asset retired', variant: 'warning' });
            setDeleteConfirm(null);
            refresh();
          } catch (err) {
            notify({ title: 'Failed', description: err.message, variant: 'error' });
          }
        }}
      />
    </div>
  );
}
