import { useState } from 'react';
import { UserPlus, Laptop, CalendarClock, Wrench } from 'lucide-react';
import Badge from '../ui/Badge';

const TYPE_CONFIG = {
  employee: { label: 'People', Icon: UserPlus, cls: 'bg-brand-50 text-brand-700' },
  asset: { label: 'Assets', Icon: Laptop, cls: 'bg-accent-50 text-accent-600' },
  leave: { label: 'Leave', Icon: CalendarClock, cls: 'bg-warning-50 text-warning-600' },
  maintenance: { label: 'Maintenance', Icon: Wrench, cls: 'bg-success-50 text-success-600' },
};

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'employee', label: 'People' },
  { id: 'asset', label: 'Assets' },
  { id: 'leave', label: 'Leave' },
  { id: 'maintenance', label: 'Maintenance' },
];

export default function RecentActivities({ activities }) {
  const [filter, setFilter] = useState('all');

  const visible =
    filter === 'all' ? activities : activities.filter((item) => item.type === filter);

  return (
    <section className="bg-white rounded-2xl border border-border shadow-[var(--shadow-card)] p-5 flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-[15px] font-semibold text-ink tracking-tight">
            Recent Activities
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Latest registrations, allocations, leave updates, and tickets
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-surface-subtle p-0.5 border border-border">
          {FILTERS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
                filter === tab.id
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="py-10 text-center text-xs text-ink-muted">
          No recent {filter} events in this tenant snapshot.
        </div>
      ) : (
        <ul className="divide-y divide-border/70">
          {visible.map((item) => {
            const cfg = TYPE_CONFIG[item.type] || TYPE_CONFIG.asset;
            const Icon = cfg.Icon;
            return (
              <li
                key={item.id}
                className="flex items-start gap-3 py-3 first:pt-1 last:pb-1"
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${cfg.cls}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] font-semibold text-ink">{item.title}</p>
                    <Badge variant="neutral" size="xs">
                      {item.meta}
                    </Badge>
                  </div>
                  <p className="text-xs text-ink-secondary mt-0.5 leading-relaxed">
                    {item.description}
                  </p>
                  <p className="text-[11px] text-ink-muted mt-1">
                    By <span className="font-medium text-ink-secondary">{item.actor}</span> ·{' '}
                    {item.time}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
