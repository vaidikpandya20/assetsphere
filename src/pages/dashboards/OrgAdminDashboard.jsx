import { useState } from 'react';
import { GitBranch, Layers, MailPlus, Plus, Trash2, Users, Laptop, CalendarClock } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { useLiveData, formatLocalDate } from '../../hooks/useLiveData';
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
  statusBadgeVariant,
} from './orgUi';

export default function OrgAdminDashboard() {
  const { notify } = useToast();
  const [branchModal, setBranchModal] = useState(false);
  const [deptModal, setDeptModal] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [saving, setSaving] = useState(false);

  const { data, loading, lastSyncedAt, refresh } = useLiveData(
    async () => {
      const [summary, locs, depts, leaves, invs] = await Promise.all([
        opsService.getSummary(),
        opsService.listLocations().catch(() => ({ locations: [] })),
        opsService.listDepartments().catch(() => ({ departments: [] })),
        opsService.listLeaves({ status: 'pending' }).catch(() => ({ leaves: [] })),
        opsService.listInvitations().catch(() => ({ invitations: [] })),
      ]);
      return {
        summary,
        locations: locs.locations || [],
        departments: depts.departments || [],
        pendingLeaves: leaves.leaves || [],
        invitations: invs.invitations || [],
      };
    },
    [],
    { intervalMs: 25000 }
  );

  const stats = data?.summary?.stats || {};
  const locations = data?.locations || [];
  const departments = data?.departments || [];
  const pendingLeaves = data?.pendingLeaves || [];
  const invitations = data?.invitations || [];

  const handleCreateBranch = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    setSaving(true);
    try {
      await opsService.createLocation({
        name: raw.name,
        branchCode: raw.branchCode,
        city: raw.city,
        country: raw.country,
      });
      notify({ title: 'Branch created', variant: 'success' });
      setBranchModal(false);
      refresh();
    } catch (err) {
      notify({ title: 'Failed to create branch', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateDept = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    setSaving(true);
    try {
      await opsService.createDepartment({
        name: raw.name,
        code: raw.code,
        description: raw.description,
      });
      notify({ title: 'Department created', variant: 'success' });
      setDeptModal(false);
      refresh();
    } catch (err) {
      notify({ title: 'Failed to create department', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleLeaveDecision = async (id, decision) => {
    try {
      await opsService.decideLeave(id, { decision });
      notify({ title: `Leave ${decision}`, variant: decision === 'approved' ? 'success' : 'warning' });
      refresh();
    } catch (err) {
      notify({ title: 'Action failed', description: err.message, variant: 'error' });
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <OrgHeroHeader
        badge="Organization Admin · Structure & Operations"
        badgeVariant="blue"
        title="Organization Operations"
        subtitle="Manage office branches, departments, pending team invitations, and cross-functional leave approvals."
        lastSyncedAt={lastSyncedAt}
        loading={loading}
        onRefresh={refresh}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setBranchModal(true)}>
              <Plus className="w-3.5 h-3.5" /> Add Branch
            </Button>
            <Button size="sm" onClick={() => setDeptModal(true)}>
              <Plus className="w-3.5 h-3.5" /> Add Department
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <OrgKpiCard label="Branches" value={locations.length} subtitle="Office locations" icon={GitBranch} tone="brand" />
        <OrgKpiCard label="Departments" value={departments.length} subtitle="Active units" icon={Layers} tone="accent" />
        <OrgKpiCard label="Employees" value={stats.totalEmployees} subtitle={`${stats.pendingInvitations || 0} pending invites`} icon={Users} tone="success" />
        <OrgKpiCard label="Pending Leaves" value={pendingLeaves.length} subtitle={`${stats.totalAssets || 0} total assets`} icon={CalendarClock} tone="warning" />
      </div>

      {/* Branches & Departments CRUD */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink inline-flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-brand-600" /> Office Branches ({locations.length})
            </h2>
            <Button variant="ghost" size="sm" onClick={() => setBranchModal(true)}>
              <Plus className="w-3.5 h-3.5" /> New
            </Button>
          </div>
          {locations.length === 0 ? (
            <OrgEmpty icon={GitBranch} title="No branches added" description="Create headquarters and regional office locations." />
          ) : (
            <ul className="divide-y divide-border/80 text-xs">
              {locations.map((loc) => (
                <li key={loc.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{loc.name}</p>
                    <p className="text-ink-muted">
                      {[loc.branchCode, loc.city, loc.country].filter(Boolean).join(' · ') || 'Active branch'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={statusBadgeVariant(loc.status)}>{loc.status}</Badge>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirm({
                          title: `Delete branch "${loc.name}"?`,
                          message: 'Branches with assigned users cannot be deleted.',
                          action: () => opsService.deleteLocation(loc.id),
                        })
                      }
                      className="p-1.5 rounded-lg text-danger-600 hover:bg-danger-50 cursor-pointer"
                      title="Delete branch"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink inline-flex items-center gap-2">
              <Layers className="w-4 h-4 text-accent-500" /> Departments ({departments.length})
            </h2>
            <Button variant="ghost" size="sm" onClick={() => setDeptModal(true)}>
              <Plus className="w-3.5 h-3.5" /> New
            </Button>
          </div>
          {departments.length === 0 ? (
            <OrgEmpty icon={Layers} title="No departments added" description="Organize employees into departments for scoped oversight." />
          ) : (
            <ul className="divide-y divide-border/80 text-xs">
              {departments.map((d) => (
                <li key={d.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{d.name}</p>
                    <p className="text-ink-muted">
                      {d.code ? `${d.code} · ` : ''}{d.memberCount || 0} member(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={statusBadgeVariant(d.status)}>{d.status}</Badge>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirm({
                          title: `Delete department "${d.name}"?`,
                          message: 'Departments with assigned members cannot be deleted.',
                          action: () => opsService.deleteDepartment(d.id),
                        })
                      }
                      className="p-1.5 rounded-lg text-danger-600 hover:bg-danger-50 cursor-pointer"
                      title="Delete department"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Pending Approvals & Invitations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-sm font-semibold text-ink">Pending Leave Approvals</h3>
          </div>
          {pendingLeaves.length === 0 ? (
            <OrgEmpty icon={CalendarClock} title="All caught up" description="No leave requests waiting for review." />
          ) : (
            <ul className="divide-y divide-border/80 text-xs">
              {pendingLeaves.map((l) => (
                <li key={l.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-ink">{l.applicantName} <span className="font-normal text-ink-muted capitalize">({l.leaveType})</span></p>
                    <p className="text-ink-muted">{l.startDate} → {l.endDate} · {l.reason}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" onClick={() => handleLeaveDecision(l.id, 'approved')}>Approve</Button>
                    <Button variant="danger" size="sm" onClick={() => handleLeaveDecision(l.id, 'rejected')}>Reject</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink inline-flex items-center gap-2">
              <MailPlus className="w-4 h-4 text-brand-600" /> Recent Invitations
            </h3>
            <span className="text-xs text-ink-muted">{invitations.length} total</span>
          </div>
          {invitations.length === 0 ? (
            <OrgEmpty icon={MailPlus} title="No invitations yet" description="Use the Invitations module to onboard employees by code." />
          ) : (
            <ul className="divide-y divide-border/80 text-xs">
              {invitations.slice(0, 6).map((inv) => (
                <li key={inv.id} className="px-5 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink truncate">{inv.email}</p>
                    <p className="text-ink-muted">{inv.roleName} · Code: <span className="font-mono">{inv.code}</span> · {formatLocalDate(inv.createdAt)}</p>
                  </div>
                  <Badge variant={statusBadgeVariant(inv.status)}>{inv.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <OrgModal open={branchModal} onClose={() => setBranchModal(false)} title="Add Office Branch">
        <form onSubmit={handleCreateBranch} className="space-y-3.5">
          <OrgField label="Branch Name"><input name="name" required placeholder="Bengaluru Tech Hub" className={orgInputClass} /></OrgField>
          <div className="grid grid-cols-2 gap-3">
            <OrgField label="Branch Code" optional><input name="branchCode" placeholder="BLR-02" className={orgInputClass} /></OrgField>
            <OrgField label="City" optional><input name="city" placeholder="Bengaluru" className={orgInputClass} /></OrgField>
          </div>
          <OrgField label="Country" optional><input name="country" defaultValue="India" className={orgInputClass} /></OrgField>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => setBranchModal(false)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving}>Create Branch</Button>
          </div>
        </form>
      </OrgModal>

      <OrgModal open={deptModal} onClose={() => setDeptModal(false)} title="Add Department">
        <form onSubmit={handleCreateDept} className="space-y-3.5">
          <OrgField label="Department Name"><input name="name" required placeholder="Engineering" className={orgInputClass} /></OrgField>
          <OrgField label="Code" optional><input name="code" placeholder="ENG" className={orgInputClass} /></OrgField>
          <OrgField label="Description" optional><input name="description" className={orgInputClass} /></OrgField>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => setDeptModal(false)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving}>Create Department</Button>
          </div>
        </form>
      </OrgModal>

      <OrgConfirm
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={confirm?.title || ''}
        message={confirm?.message || ''}
        onConfirm={async () => {
          try {
            await confirm.action();
            notify({ title: 'Removed successfully', variant: 'warning' });
            setConfirm(null);
            refresh();
          } catch (err) {
            notify({ title: 'Action blocked', description: err.message, variant: 'error' });
          }
        }}
      />
    </div>
  );
}
