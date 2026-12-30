import { useState } from 'react';
import {
  Clock,
  Laptop,
  CalendarPlus,
  LifeBuoy,
  CheckSquare,
  LogIn,
  LogOut,
  CheckCircle2,
} from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import HowItWorks from '../../components/ui/HowItWorks';
import { useAuth } from '../../context/AuthContext';
import { useLiveData, formatLocalDateTime } from '../../hooks/useLiveData';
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

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [leaveModal, setLeaveModal] = useState(false);
  const [ticketModal, setTicketModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data, loading, lastSyncedAt, refresh } = useLiveData(
    async () => {
      const [summary, allocations, leaves, tickets, tasks] = await Promise.all([
        opsService.getSummary(),
        opsService.listAllocations(),
        opsService.listLeaves(),
        opsService.listTickets(),
        opsService.listTasks(),
      ]);
      return {
        summary,
        allocations: allocations.allocations || [],
        leaves: leaves.leaves || [],
        tickets: tickets.tickets || [],
        tasks: tasks.tasks || [],
      };
    },
    [],
    { intervalMs: 25000 }
  );

  const todayAtt = data?.summary?.myTodayAttendance;
  const allocations = (data?.allocations || []).filter((a) => a.status === 'active');
  const leaves = data?.leaves || [];
  const tickets = data?.tickets || [];
  const tasks = data?.tasks || [];

  const handleCheckIn = async () => {
    setSaving(true);
    try {
      await opsService.checkIn({});
      notify({ title: 'Checked in successfully', description: 'Timestamp saved in MongoDB.', variant: 'success' });
      refresh();
    } catch (err) {
      notify({ title: 'Check-in failed', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleCheckOut = async () => {
    if (!todayAtt?.id) return;
    setSaving(true);
    try {
      await opsService.checkOut(todayAtt.id);
      notify({ title: 'Checked out successfully', variant: 'success' });
      refresh();
    } catch (err) {
      notify({ title: 'Check-out failed', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleApplyLeave = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    setSaving(true);
    try {
      await opsService.applyLeave(raw);
      notify({ title: 'Leave request submitted', description: 'HR and managers were notified automatically.', variant: 'success' });
      setLeaveModal(false);
      refresh();
    } catch (err) {
      notify({ title: 'Submission failed', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    setSaving(true);
    try {
      await opsService.createTicket(raw);
      notify({ title: 'IT support ticket submitted', variant: 'success' });
      setTicketModal(false);
      refresh();
    } catch (err) {
      notify({ title: 'Submission failed', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <OrgHeroHeader
        badge="Employee · Self-Service Workspace"
        badgeVariant="neutral"
        title={`Welcome, ${user?.fullName || user?.name || 'Team Member'}`}
        subtitle="Mark daily attendance, view assigned IT assets, submit leave requests, manage tasks, and raise support tickets."
        lastSyncedAt={lastSyncedAt}
        loading={loading}
        onRefresh={refresh}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setTicketModal(true)}>
              <LifeBuoy className="w-3.5 h-3.5" /> IT Support
            </Button>
            <Button size="sm" onClick={() => setLeaveModal(true)}>
              <CalendarPlus className="w-3.5 h-3.5" /> Apply for Leave
            </Button>
          </>
        }
      />

      {/* Attendance Action Card */}
      <HowItWorks
        title="How your Employee Workspace works"
        whatItDoes="Lets you check in and out, view company equipment assigned to you, apply for leave, complete tasks, and submit IT help tickets."
        whyUseful="Gives every employee a single simple self-service screen with instant updates from HR and IT."
        dataUsed="Your personal MongoDB attendance, leave requests, asset allocations, tasks, and support tickets only."
        result="Real UTC timestamps saved to the database and automatic notifications when requests are updated."
      />

      <section className="bg-white rounded-2xl border border-border p-5 shadow-[var(--shadow-card)] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-sage/60 text-brand-700 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-ink">Today&apos;s Attendance</p>
            <p className="text-xs text-ink-muted mt-0.5">
              {!todayAtt
                ? 'Not checked in yet today.'
                : todayAtt.checkOutAt
                ? `Checked in ${formatLocalDateTime(todayAtt.checkInAt)} · Out ${formatLocalDateTime(todayAtt.checkOutAt)}`
                : `Checked in at ${formatLocalDateTime(todayAtt.checkInAt)}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!todayAtt ? (
            <Button size="sm" onClick={handleCheckIn} loading={saving}>
              <LogIn className="w-3.5 h-3.5" /> Check In
            </Button>
          ) : !todayAtt.checkOutAt ? (
            <Button variant="secondary" size="sm" onClick={handleCheckOut} loading={saving}>
              <LogOut className="w-3.5 h-3.5" /> Check Out
            </Button>
          ) : (
            <Badge variant="emerald">Completed Today</Badge>
          )}
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <OrgKpiCard label="My Assigned Assets" value={allocations.length} subtitle="Active custody" icon={Laptop} tone="brand" />
        <OrgKpiCard label="Pending Leaves" value={leaves.filter((l) => l.status === 'pending').length} subtitle={`${leaves.length} total`} icon={CalendarPlus} tone="warning" />
        <OrgKpiCard label="My Open Tasks" value={tasks.filter((t) => t.status !== 'completed').length} subtitle="Assigned to you" icon={CheckSquare} tone="accent" />
        <OrgKpiCard label="Open Tickets" value={tickets.filter((t) => t.status !== 'resolved' && t.status !== 'closed').length} subtitle="IT support" icon={LifeBuoy} tone="success" />
      </div>

      {/* Assets & Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h2 className="text-sm font-semibold text-ink">My Assigned Assets ({allocations.length})</h2>
          </div>
          {allocations.length === 0 ? (
            <OrgEmpty icon={Laptop} title="No assets assigned" description="Devices allocated to you by IT appear here automatically." />
          ) : (
            <ul className="divide-y divide-border/80 text-xs">
              {allocations.map((al) => (
                <li key={al.id} className="px-5 py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-ink">{al.assetName}</p>
                    <p className="text-ink-muted font-mono">{al.assetTag} · Assigned {formatLocalDateTime(al.allocatedAt)}</p>
                  </div>
                  <Badge variant="blue">Active</Badge>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h2 className="text-sm font-semibold text-ink">My Tasks ({tasks.length})</h2>
          </div>
          {tasks.length === 0 ? (
            <OrgEmpty icon={CheckSquare} title="No assigned tasks" description="Tasks delegated by your manager appear here." />
          ) : (
            <ul className="divide-y divide-border/80 text-xs">
              {tasks.map((t) => (
                <li key={t.id} className="px-5 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-ink truncate">{t.title}</p>
                      <Badge variant={statusBadgeVariant(t.status)}>{t.status}</Badge>
                    </div>
                    <p className="text-ink-muted">{t.priority} priority</p>
                  </div>
                  {t.status !== 'completed' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        await opsService.updateTask(t.id, { status: 'completed' });
                        notify({ title: 'Task completed', variant: 'success' });
                        refresh();
                      }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Done
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Leaves & Support Tickets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-sm font-semibold text-ink">My Leave Requests ({leaves.length})</h3>
          </div>
          {leaves.length === 0 ? (
            <OrgEmpty icon={CalendarPlus} title="No leave history" description="Click Apply for Leave above to submit a new request." />
          ) : (
            <ul className="divide-y divide-border/80 text-xs">
              {leaves.map((l) => (
                <li key={l.id} className="px-5 py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-ink capitalize">{l.leaveType} Leave · {l.startDate} → {l.endDate}</p>
                    <p className="text-ink-muted">{l.reason}</p>
                  </div>
                  <Badge variant={statusBadgeVariant(l.status)}>{l.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-sm font-semibold text-ink">My IT Support Tickets ({tickets.length})</h3>
          </div>
          {tickets.length === 0 ? (
            <OrgEmpty icon={LifeBuoy} title="No support tickets" description="Need help with hardware or access? Submit a ticket." />
          ) : (
            <ul className="divide-y divide-border/80 text-xs">
              {tickets.map((t) => (
                <li key={t.id} className="px-5 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink truncate"><span className="font-mono text-brand-700">{t.ticketCode}</span> · {t.subject}</p>
                    <p className="text-ink-muted">{t.priority} · {formatLocalDateTime(t.createdAt)}</p>
                  </div>
                  <Badge variant={statusBadgeVariant(t.status)}>{t.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Apply Leave Modal */}
      <OrgModal open={leaveModal} onClose={() => setLeaveModal(false)} title="Apply for Leave">
        <form onSubmit={handleApplyLeave} className="space-y-3.5">
          <OrgField label="Leave Type">
            <select name="leaveType" defaultValue="annual" className={orgSelectClass}>
              <option value="annual">Annual</option>
              <option value="sick">Sick</option>
              <option value="casual">Casual</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </OrgField>
          <div className="grid grid-cols-2 gap-3">
            <OrgField label="Start Date"><input name="startDate" type="date" required className={orgInputClass} /></OrgField>
            <OrgField label="End Date"><input name="endDate" type="date" required className={orgInputClass} /></OrgField>
          </div>
          <OrgField label="Reason"><textarea name="reason" required rows={3} className={`${orgInputClass} h-auto py-2`} placeholder="Brief reason for leave..." /></OrgField>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => setLeaveModal(false)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving}>Submit Request</Button>
          </div>
        </form>
      </OrgModal>

      {/* Submit Ticket Modal */}
      <OrgModal open={ticketModal} onClose={() => setTicketModal(false)} title="Submit IT Support Ticket">
        <form onSubmit={handleCreateTicket} className="space-y-3.5">
          <OrgField label="Subject"><input name="subject" required placeholder="VPN access issue" className={orgInputClass} /></OrgField>
          <div className="grid grid-cols-2 gap-3">
            <OrgField label="Category"><input name="category" defaultValue="IT Support" className={orgInputClass} /></OrgField>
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
            <Button variant="secondary" size="sm" onClick={() => setTicketModal(false)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving}>Submit Ticket</Button>
          </div>
        </form>
      </OrgModal>
    </div>
  );
}
