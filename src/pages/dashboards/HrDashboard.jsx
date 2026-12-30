import { useState } from 'react';
import {
  Users,
  CalendarClock,
  CheckCircle2,
  Plus,
  Pencil,
  Trash2,
  Search,
  Clock,
  UserCheck,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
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

export default function HrDashboard() {
  const { notify } = useToast();
  const [search, setSearch] = useState('');
  const [empModal, setEmpModal] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [saving, setSaving] = useState(false);

  const { data, loading, lastSyncedAt, refresh } = useLiveData(
    async () => {
      const [summary, emps, leaves, attendance] = await Promise.all([
        opsService.getSummary(),
        opsService.listEmployees(),
        opsService.listLeaves(),
        opsService.listAttendance(),
      ]);
      return {
        summary,
        employees: emps.employees || [],
        leaves: leaves.leaves || [],
        attendance: attendance.attendance || [],
      };
    },
    [],
    { intervalMs: 25000 }
  );

  const employees = data?.employees || [];
  const leaves = data?.leaves || [];
  const attendance = data?.attendance || [];
  const departments = data?.summary?.departments || [];
  const branches = data?.summary?.branches || [];
  const deptDist = data?.summary?.charts?.departmentDistribution || [];

  const filteredEmployees = employees.filter((e) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      e.fullName?.toLowerCase().includes(q) ||
      e.email?.toLowerCase().includes(q) ||
      e.employeeCode?.toLowerCase().includes(q) ||
      e.designation?.toLowerCase().includes(q)
    );
  });

  const pendingLeaves = leaves.filter((l) => l.status === 'pending');

  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    if (!raw.departmentId) delete raw.departmentId;
    if (!raw.locationId) delete raw.locationId;
    setSaving(true);
    try {
      if (empModal?.id) {
        await opsService.updateEmployee(empModal.id, raw);
        notify({ title: 'Employee updated', variant: 'success' });
      } else {
        await opsService.createEmployee(raw);
        notify({ title: 'Employee added to MongoDB', description: `${raw.fullName} is now synced across authorized dashboards.`, variant: 'success' });
      }
      setEmpModal(null);
      refresh();
    } catch (err) {
      notify({ title: 'Save failed', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleLeaveDecision = async (id, decision) => {
    try {
      await opsService.decideLeave(id, { decision });
      notify({ title: `Leave request ${decision}`, description: 'Applicant has been notified automatically.', variant: decision === 'approved' ? 'success' : 'warning' });
      refresh();
    } catch (err) {
      notify({ title: 'Action failed', description: err.message, variant: 'error' });
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <OrgHeroHeader
        badge="HR Manager · People & Workforce"
        badgeVariant="emerald"
        title="People Operations"
        subtitle="Manage the employee directory, review live attendance check-ins, and approve or reject leave requests."
        lastSyncedAt={lastSyncedAt}
        loading={loading}
        onRefresh={refresh}
        actions={
          <Button size="sm" onClick={() => setEmpModal({})}>
            <Plus className="w-3.5 h-3.5" /> Add Employee
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <OrgKpiCard label="Total Employees" value={employees.length} subtitle={`${employees.filter((e) => e.status === 'active').length} active`} icon={Users} tone="brand" />
        <OrgKpiCard label="Pending Leaves" value={pendingLeaves.length} subtitle="Needs review" icon={CalendarClock} tone="warning" />
        <OrgKpiCard label="Approved Leaves" value={leaves.filter((l) => l.status === 'approved').length} subtitle="Processed" icon={CheckCircle2} tone="success" />
        <OrgKpiCard label="Checked In Today" value={data?.summary?.stats?.todayPresent || 0} subtitle={`${attendance.length} total logs`} icon={UserCheck} tone="accent" />
      </div>

      {/* Employee Directory CRUD */}
      <HowItWorks
        title="How Employee & Leave Management works"
        whatItDoes="Manage employee profiles, departments, branches, attendance logs, and leave approvals from one screen."
        whyUseful="Keeps HR records synchronized with IT asset assignments and manager dashboards automatically."
        dataUsed="Live MongoDB employees, leaves, attendance, branches, and departments collections for your organization."
        result="Updated employee directory, notified applicants after leave approval/rejection, and recorded audit logs."
      />

      <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-ink">Employee Directory ({filteredEmployees.length})</h2>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, code..."
              className={`${orgInputClass} pl-8`}
            />
          </div>
        </div>
        {filteredEmployees.length === 0 ? (
          <OrgEmpty
            icon={Users}
            title="No employees in directory yet"
            description="Add your first employee — updates sync automatically to Owner, Admin, IT Assets, and Auditor views."
            action={
              <Button size="sm" onClick={() => setEmpModal({})}>
                <Plus className="w-3.5 h-3.5" /> Add Employee
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-subtle border-b border-border text-[10.5px] uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="py-3 px-4 font-semibold">Employee</th>
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Role / Dept</th>
                  <th className="py-3 px-4 font-semibold">Branch</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {filteredEmployees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-surface-subtle/50">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-ink">{emp.fullName}</p>
                      <p className="text-[11px] text-ink-muted">{emp.email}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-brand-700">{emp.employeeCode}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-ink">{emp.designation}</p>
                      <p className="text-[11px] text-ink-muted">{emp.departmentName || '—'}</p>
                    </td>
                    <td className="py-3 px-4 text-ink-secondary">{emp.branchName || '—'}</td>
                    <td className="py-3 px-4">
                      <Badge variant={statusBadgeVariant(emp.status)}>{emp.status}</Badge>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => setEmpModal(emp)}
                        className="p-1.5 rounded-lg hover:bg-surface-subtle text-ink-secondary cursor-pointer"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirm(emp)}
                        className="p-1.5 rounded-lg hover:bg-danger-50 text-danger-600 cursor-pointer"
                        title="Soft Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Leave Queue + Department Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-sm font-semibold text-ink">Leave Approvals Queue ({pendingLeaves.length} pending)</h3>
          </div>
          {leaves.length === 0 ? (
            <OrgEmpty icon={CalendarClock} title="No leave requests yet" description="Requests submitted by employees appear here in real time." />
          ) : (
            <ul className="divide-y divide-border/80 text-xs max-h-[340px] overflow-y-auto">
              {leaves.map((l) => (
                <li key={l.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-ink">{l.applicantName}</p>
                      <Badge variant={statusBadgeVariant(l.status)}>{l.status}</Badge>
                    </div>
                    <p className="text-ink-muted mt-0.5 capitalize">
                      {l.leaveType} · {l.startDate} → {l.endDate}
                    </p>
                    <p className="text-ink-secondary mt-0.5">{l.reason}</p>
                  </div>
                  {l.status === 'pending' && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button size="sm" onClick={() => handleLeaveDecision(l.id, 'approved')}>Approve</Button>
                      <Button variant="danger" size="sm" onClick={() => handleLeaveDecision(l.id, 'rejected')}>Reject</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5 bg-white rounded-2xl border border-border p-5 shadow-[var(--shadow-card)]">
          <h3 className="text-sm font-semibold text-ink">Department Distribution</h3>
          <p className="text-xs text-ink-muted mb-3">Headcount by department</p>
          <div className="h-[220px]">
            {deptDist.length === 0 ? (
              <OrgEmpty icon={Users} title="No data yet" description="Assign employees to departments to visualize headcount." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptDist}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E6DA" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#65715D', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#65715D', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="value" name="Employees" fill="#4D8060" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Recent Attendance */}
      <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h3 className="text-sm font-semibold text-ink inline-flex items-center gap-2">
            <Clock className="w-4 h-4 text-brand-600" /> Recent Attendance Logs
          </h3>
        </div>
        {attendance.length === 0 ? (
          <OrgEmpty icon={Clock} title="No check-ins logged" description="Employee check-ins and check-outs will appear here automatically." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-subtle border-b border-border text-[10.5px] uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Member</th>
                  <th className="py-2.5 px-4 font-semibold">Date</th>
                  <th className="py-2.5 px-4 font-semibold">Check-In</th>
                  <th className="py-2.5 px-4 font-semibold">Check-Out</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {attendance.slice(0, 12).map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 px-4 font-medium text-ink">{a.userName}</td>
                    <td className="py-2.5 px-4 font-mono text-ink-secondary">{a.date}</td>
                    <td className="py-2.5 px-4 text-ink-muted">{formatLocalDateTime(a.checkInAt)}</td>
                    <td className="py-2.5 px-4 text-ink-muted">{a.checkOutAt ? formatLocalDateTime(a.checkOutAt) : '—'}</td>
                    <td className="py-2.5 px-4"><Badge variant={statusBadgeVariant(a.status)}>{a.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add/Edit Employee Modal */}
      <OrgModal open={Boolean(empModal)} onClose={() => setEmpModal(null)} title={empModal?.id ? 'Edit Employee' : 'Add Employee'}>
        <form onSubmit={handleSaveEmployee} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OrgField label="Full Name"><input name="fullName" required defaultValue={empModal?.fullName || ''} className={orgInputClass} /></OrgField>
            <OrgField label="Work Email"><input name="email" type="email" required defaultValue={empModal?.email || ''} className={orgInputClass} /></OrgField>
            <OrgField label="Designation"><input name="designation" required defaultValue={empModal?.designation || ''} placeholder="Software Engineer" className={orgInputClass} /></OrgField>
            <OrgField label="Employee Code" optional><input name="employeeCode" defaultValue={empModal?.employeeCode || ''} placeholder="Auto-generated" className={orgInputClass} /></OrgField>
            <OrgField label="Department" optional>
              <select name="departmentId" defaultValue={empModal?.departmentId || ''} className={orgSelectClass}>
                <option value="">Unassigned</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </OrgField>
            <OrgField label="Branch" optional>
              <select name="locationId" defaultValue={empModal?.locationId || ''} className={orgSelectClass}>
                <option value="">Unassigned</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </OrgField>
            <OrgField label="Phone" optional><input name="phoneNumber" defaultValue={empModal?.phoneNumber || ''} className={orgInputClass} /></OrgField>
            <OrgField label="Status">
              <select name="status" defaultValue={empModal?.status || 'active'} className={orgSelectClass}>
                <option value="active">Active</option>
                <option value="on_leave">On Leave</option>
                <option value="inactive">Inactive</option>
              </select>
            </OrgField>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => setEmpModal(null)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving}>Save Employee</Button>
          </div>
        </form>
      </OrgModal>

      <OrgConfirm
        open={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        title={`Remove "${deleteConfirm?.fullName}"?`}
        message="This employee record will be soft-deleted (isDeleted: true) and preserved in the immutable audit trail."
        confirmLabel="Remove Employee"
        onConfirm={async () => {
          try {
            await opsService.deleteEmployee(deleteConfirm.id);
            notify({ title: 'Employee removed', variant: 'warning' });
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
