import { useState } from 'react';
import { CheckSquare, Users, CalendarClock, Plus, Laptop, CheckCircle2 } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { useLiveData, formatLocalDate } from '../../hooks/useLiveData';
import { useToast } from '../../context/ToastContext';
import { opsService } from '../../services/opsService';
import {
  OrgEmpty,
  OrgField,
  OrgHeroHeader,
  OrgKpiCard,
  OrgModal,
  orgInputClass,
  orgSelectClass,
  statusBadgeVariant,
} from './orgUi';

export default function DeptManagerDashboard() {
  const { notify } = useToast();
  const [taskModal, setTaskModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data, loading, lastSyncedAt, refresh } = useLiveData(
    async () => {
      const [summary, employees, tasks, leaves, users] = await Promise.all([
        opsService.getSummary(),
        opsService.listEmployees(),
        opsService.listTasks(),
        opsService.listLeaves(),
        opsService.listUsers().catch(() => ({ users: [] })),
      ]);
      return {
        summary,
        employees: employees.employees || [],
        tasks: tasks.tasks || [],
        leaves: leaves.leaves || [],
        users: users.users || [],
      };
    },
    [],
    { intervalMs: 25000 }
  );

  const employees = data?.employees || [];
  const tasks = data?.tasks || [];
  const leaves = data?.leaves || [];
  const users = data?.users || [];
  const pendingLeaves = leaves.filter((l) => l.status === 'pending');

  const handleCreateTask = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    const assignedUser = users.find((u) => u.id === raw.assignedToUserId);
    setSaving(true);
    try {
      await opsService.createTask({
        title: raw.title,
        description: raw.description,
        priority: raw.priority,
        dueDate: raw.dueDate || null,
        assignedToUserId: raw.assignedToUserId || null,
        assignedToName: assignedUser?.fullName || 'Unassigned',
      });
      notify({ title: 'Task assigned', description: 'Assignee has been notified automatically.', variant: 'success' });
      setTaskModal(false);
      refresh();
    } catch (err) {
      notify({ title: 'Failed', description: err.message, variant: 'error' });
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
      notify({ title: 'Failed', description: err.message, variant: 'error' });
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <OrgHeroHeader
        badge="Department Manager · Team Oversight"
        badgeVariant="amber"
        title="Team Operations & Tasks"
        subtitle="Track team attendance, delegate tasks with notifications, and handle first-level leave approvals."
        lastSyncedAt={lastSyncedAt}
        loading={loading}
        onRefresh={refresh}
        actions={
          <Button size="sm" onClick={() => setTaskModal(true)}>
            <Plus className="w-3.5 h-3.5" /> Assign Task
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <OrgKpiCard label="Team Directory" value={employees.length} subtitle={`${data?.summary?.stats?.todayPresent || 0} present today`} icon={Users} tone="brand" />
        <OrgKpiCard label="Open Tasks" value={tasks.filter((t) => t.status !== 'completed').length} subtitle={`${tasks.filter((t) => t.status === 'completed').length} completed`} icon={CheckSquare} tone="accent" />
        <OrgKpiCard label="Pending Leaves" value={pendingLeaves.length} subtitle="First-level approvals" icon={CalendarClock} tone="warning" />
        <OrgKpiCard label="Org Assets" value={data?.summary?.stats?.allocatedAssets || 0} subtitle="Currently allocated" icon={Laptop} tone="success" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Assigned Tasks ({tasks.length})</h2>
            <Button variant="ghost" size="sm" onClick={() => setTaskModal(true)}>
              <Plus className="w-3.5 h-3.5" /> New
            </Button>
          </div>
          {tasks.length === 0 ? (
            <OrgEmpty icon={CheckSquare} title="No tasks assigned yet" description="Create tasks to track deliverables across your team." />
          ) : (
            <ul className="divide-y divide-border/80 text-xs">
              {tasks.map((t) => (
                <li key={t.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-ink">{t.title}</p>
                      <Badge variant={statusBadgeVariant(t.priority)}>{t.priority}</Badge>
                      <Badge variant={statusBadgeVariant(t.status)}>{t.status}</Badge>
                    </div>
                    <p className="text-ink-muted mt-0.5">
                      Assignee: {t.assignedToName} {t.dueDate ? `· Due ${formatLocalDate(t.dueDate)}` : ''}
                    </p>
                  </div>
                  {t.status !== 'completed' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        await opsService.updateTask(t.id, { status: 'completed' });
                        notify({ title: 'Task marked complete', variant: 'success' });
                        refresh();
                      }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5 bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h2 className="text-sm font-semibold text-ink">Leave Approval Queue ({pendingLeaves.length})</h2>
          </div>
          {pendingLeaves.length === 0 ? (
            <OrgEmpty icon={CalendarClock} title="No pending leaves" description="Team leave requests awaiting decision appear here." />
          ) : (
            <ul className="divide-y divide-border/80 text-xs">
              {pendingLeaves.map((l) => (
                <li key={l.id} className="px-5 py-3 space-y-2">
                  <div>
                    <p className="font-semibold text-ink">{l.applicantName}</p>
                    <p className="text-ink-muted capitalize">{l.leaveType} · {l.startDate} → {l.endDate}</p>
                    <p className="text-ink-secondary">{l.reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" onClick={() => handleLeaveDecision(l.id, 'approved')}>Approve</Button>
                    <Button variant="danger" size="sm" onClick={() => handleLeaveDecision(l.id, 'rejected')}>Reject</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h3 className="text-sm font-semibold text-ink">Team Roster ({employees.length})</h3>
        </div>
        {employees.length === 0 ? (
          <OrgEmpty icon={Users} title="No team members listed" description="Employees added by HR appear here automatically." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
            {employees.map((e) => (
              <div key={e.id} className="rounded-xl border border-border bg-canvas/50 p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-ink truncate">{e.fullName}</p>
                  <Badge variant={statusBadgeVariant(e.status)}>{e.status}</Badge>
                </div>
                <p className="text-ink-secondary mt-0.5">{e.designation}</p>
                <p className="text-ink-muted mt-0.5 truncate">{e.email}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <OrgModal open={taskModal} onClose={() => setTaskModal(false)} title="Assign New Task">
        <form onSubmit={handleCreateTask} className="space-y-3.5">
          <OrgField label="Task Title"><input name="title" required placeholder="Prepare Q2 inventory audit" className={orgInputClass} /></OrgField>
          <OrgField label="Description" optional><textarea name="description" rows={2} className={`${orgInputClass} h-auto py-2`} /></OrgField>
          <div className="grid grid-cols-2 gap-3">
            <OrgField label="Assign To" optional>
              <select name="assignedToUserId" className={orgSelectClass}>
                <option value="">Unassigned</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
              </select>
            </OrgField>
            <OrgField label="Priority">
              <select name="priority" defaultValue="medium" className={orgSelectClass}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </OrgField>
          </div>
          <OrgField label="Due Date" optional><input name="dueDate" type="date" className={orgInputClass} /></OrgField>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => setTaskModal(false)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving}>Assign Task</Button>
          </div>
        </form>
      </OrgModal>
    </div>
  );
}
