import { useEffect, useState } from 'react';
import { Check, X, RotateCcw, CalendarClock, Wrench, CheckCircle2 } from 'lucide-react';
import Avatar from '../ui/Avatar';
import Badge from '../ui/Badge';
import { useToast } from '../../context/ToastContext';

const PRIORITY_META = {
  high: { variant: 'rose', label: 'Urgent' },
  normal: { variant: 'blue', label: 'Normal' },
  low: { variant: 'neutral', label: 'Low' },
};

export default function PendingApprovals({ initialApprovals, orgKey }) {
  const [items, setItems] = useState(initialApprovals);
  const [category, setCategory] = useState('all');
  const { notify } = useToast();

  useEffect(() => {
    setItems(initialApprovals);
    setCategory('all');
  }, [orgKey, initialApprovals]);

  const pendingCount = items.filter((item) => item.status === 'pending').length;

  const handleDecision = (id, status) => {
    const target = items.find((i) => i.id === id);
    if (!target) return;
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item))
    );
    notify({
      title: status === 'approved' ? 'Request approved' : 'Request declined',
      description: `${target.title} · ${target.requester}`,
      variant: status === 'approved' ? 'success' : 'warning',
    });
  };

  const handleReset = (id) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'pending' } : item))
    );
  };

  const filtered =
    category === 'all' ? items : items.filter((item) => item.category === category);

  return (
    <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] p-5 flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[15px] font-semibold text-ink tracking-tight">
              Pending Approvals
            </h3>
            <Badge variant={pendingCount > 0 ? 'amber' : 'emerald'} size="xs">
              {pendingCount} pending
            </Badge>
          </div>
          <p className="text-xs text-ink-muted mt-0.5">
            Leave requests and maintenance tickets awaiting administrator review
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg bg-surface-subtle p-0.5 border border-border">
          {[
            { id: 'all', label: 'All' },
            { id: 'leave', label: 'Leave' },
            { id: 'maintenance', label: 'Maintenance' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
                category === tab.id
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-10 text-center">
          <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
          <p className="text-xs font-medium text-ink-secondary">No items in this queue</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {filtered.map((item) => {
            const pMeta = PRIORITY_META[item.priority] || PRIORITY_META.normal;
            const isLeave = item.category === 'leave';
            const decided = item.status !== 'pending';

            return (
              <li
                key={item.id}
                className={`rounded-xl border p-3.5 transition-all ${
                  item.status === 'approved'
                    ? 'bg-success-50/70 border-success-100'
                    : item.status === 'declined'
                    ? 'bg-danger-50/60 border-danger-100'
                    : 'bg-surface-subtle/60 border-border hover:border-border-strong/70'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Avatar
                    initials={item.initials}
                    color={isLeave ? 'blue' : 'purple'}
                    size="sm"
                    className="mt-0.5"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-ink">{item.title}</p>
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-ink-muted">
                          {isLeave ? (
                            <CalendarClock className="w-3 h-3" />
                          ) : (
                            <Wrench className="w-3 h-3" />
                          )}
                          {isLeave ? 'Leave' : 'Maintenance'}
                        </span>
                        <Badge variant={pMeta.variant} size="xs">
                          {pMeta.label}
                        </Badge>
                      </div>
                    </div>

                    <p className="text-xs text-ink-secondary mt-0.5">
                      <span className="font-medium">{item.requester}</span> · {item.department}{' '}
                      <span className="text-slate-400">· {item.submitted}</span>
                    </p>
                    <p className="text-[11.5px] text-ink-muted mt-1 leading-relaxed">
                      {item.detail}
                    </p>

                    <div className="mt-3 flex items-center justify-end gap-2">
                      {decided ? (
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={item.status === 'approved' ? 'emerald' : 'rose'}
                            dot
                            size="sm"
                          >
                            {item.status === 'approved' ? 'Approved' : 'Declined'}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => handleReset(item.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-ink px-2 py-1 rounded-md hover:bg-white transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Undo
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDecision(item.id, 'declined')}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11.5px] font-semibold text-danger-600 bg-white border border-danger-100 hover:bg-danger-50 transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            Decline
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecision(item.id, 'approved')}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11.5px] font-semibold text-white bg-success-600 hover:bg-success-700 transition-colors cursor-pointer shadow-xs"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
