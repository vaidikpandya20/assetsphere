import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Plus,
  Download,
  RotateCcw,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import {
  SaBadge,
  SaButton,
  SaConfirmDialog,
  SaEmptyState,
  SaField,
  SaModal,
  SaPageHeader,
} from './saUi';
import { superAdminService } from '../../services/superAdminService';
import { useToast } from '../../context/ToastContext';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

export default function BackupsPage() {
  const { notify } = useToast();
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [creating, setCreating] = useState(false);

  const [restoreTarget, setRestoreTarget] = useState(null);
  const [restoreConfirmText, setRestoreConfirmText] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await superAdminService.listBackups();
      setBackups(res.backups || []);
    } catch (err) {
      notify({ title: 'Load error', description: err.message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await superAdminService.createBackup({
        label: label.trim() || `Manual Backup ${new Date().toLocaleDateString()}`,
      });
      notify({
        title: 'Backup created',
        description: `${res.backup.documentCount} documents archived (${formatBytes(res.backup.sizeBytes)}).`,
        variant: 'success',
      });
      setLabel('');
      setCreateOpen(false);
      load();
    } catch (err) {
      notify({ title: 'Backup failed', description: err.message, variant: 'error' });
    } finally {
      setCreating(false);
    }
  };

  const handleRestore = async (e) => {
    e.preventDefault();
    if (!restoreTarget) return;
    setRestoring(true);
    try {
      await superAdminService.restoreBackup(restoreTarget.id, restoreConfirmText.trim());
      notify({
        title: 'Backup restored',
        description: 'Automatic pre-restore safety backup was preserved.',
        variant: 'success',
      });
      setRestoreTarget(null);
      setRestoreConfirmText('');
      load();
    } catch (err) {
      notify({ title: 'Restore failed', description: err.message, variant: 'error' });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <SaPageHeader
        badge={
          <SaBadge variant="success" dot>
            SHA-256 Verified Archives
          </SaBadge>
        }
        title="Backups & Restore"
        subtitle="Create protected server-side MongoDB archives, download authorized copies, and restore safely with automatic pre-restore safety snapshots."
        actions={
          <>
            <SaButton variant="secondary" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </SaButton>
            <SaButton size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" /> Create Backup
            </SaButton>
          </>
        }
      />

      <div className="sa-card overflow-x-auto sa-scroll">
        {backups.length === 0 ? (
          <SaEmptyState
            icon={Archive}
            title="No backups created yet"
            description="Create a verified MongoDB snapshot stored inside the protected server backup directory."
            action={
              <SaButton size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="w-4 h-4" /> Create First Backup
              </SaButton>
            }
          />
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-[#171719] border-b border-[#343438] text-[10.5px] uppercase tracking-wider text-[#A5A5AA]">
              <tr>
                <th className="py-3 px-4 font-semibold">Backup Label / Date</th>
                <th className="py-3 px-3 font-semibold">Type</th>
                <th className="py-3 px-3 font-semibold">Size / Docs</th>
                <th className="py-3 px-3 font-semibold">SHA-256</th>
                <th className="py-3 px-3 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2B2B2F]">
              {backups.map((b) => (
                <tr key={b.id} className="hover:bg-[#27272B]/55 transition-colors">
                  <td className="py-3 px-4 max-w-[230px]">
                    <p className="font-semibold text-[#F5F5F5] truncate" title={b.label}>
                      {b.label}
                    </p>
                    <p className="text-[10.5px] text-[#76767D] font-mono truncate">
                      {new Date(b.createdAt).toLocaleString()}
                    </p>
                  </td>
                  <td className="py-3 px-3">
                    <SaBadge variant={b.type === 'pre_restore' ? 'warning' : 'neutral'}>
                      {b.type === 'pre_restore' ? 'Pre-Restore' : 'Manual'}
                    </SaBadge>
                  </td>
                  <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                    <p className="font-semibold text-[#F5F5F5]">{formatBytes(b.sizeBytes)}</p>
                    <p className="text-[10.5px] text-[#76767D]">
                      {b.documentCount} docs · {b.collectionCount} cols
                    </p>
                  </td>
                  <td className="py-3 px-3 font-mono text-[10.5px] text-[#A5A5AA] whitespace-nowrap">
                    {b.checksumSha256?.slice(0, 10)}…
                  </td>
                  <td className="py-3 px-3">
                    <SaBadge variant={b.fileExists ? 'success' : 'error'} dot>
                      {b.fileExists ? b.status : 'Missing'}
                    </SaBadge>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                    {b.fileExists && (
                      <>
                        <a
                          href={`/api/v1/backups/${b.id}/download`}
                          className="inline-flex items-center gap-1 h-7 px-2 rounded-lg border border-[#343438] bg-[#27272B] hover:bg-[#313136] text-[#D4D4D8] font-medium text-[11px]"
                        >
                          <Download className="w-3 h-3" /> Export
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setRestoreTarget(b);
                            setRestoreConfirmText('');
                          }}
                          className="inline-flex items-center gap-1 h-7 px-2 rounded-lg border border-[#B3263A]/40 bg-[#8F1D2C]/20 hover:bg-[#8F1D2C]/35 text-[#F4B4BD] font-semibold text-[11px] cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> Restore
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(b)}
                      className="inline-flex items-center justify-center h-7 w-7 rounded-lg border border-[#D94B55]/35 bg-[#D94B55]/10 hover:bg-[#D94B55]/20 text-[#F29BA1] cursor-pointer align-middle"
                      title="Delete backup"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <SaModal open={createOpen} onClose={() => setCreateOpen(false)} title="Create MongoDB Backup">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="rounded-xl bg-[#171719] border border-[#343438] p-3.5 text-xs text-[#A5A5AA] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#36966B] shrink-0 mt-0.5" />
            <span>
              Archives are written to a protected server directory with SHA-256 integrity hashing. Only authenticated Super Admin sessions may download them.
            </span>
          </div>
          <SaField label="Backup Label">
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Pre-Deployment Full Snapshot"
              className="sa-input"
            />
          </SaField>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#2B2B2F]">
            <SaButton variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </SaButton>
            <SaButton type="submit" size="sm" loading={creating}>
              Create Archive
            </SaButton>
          </div>
        </form>
      </SaModal>

      <SaModal
        open={Boolean(restoreTarget)}
        onClose={() => setRestoreTarget(null)}
        title="Confirm Backup Restore"
        subtitle={restoreTarget?.label}
      >
        <form onSubmit={handleRestore} className="space-y-4">
          <div className="rounded-xl bg-[#D69B42]/10 border border-[#D69B42]/35 p-3.5 text-xs text-[#EFC378] flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Restoring verifies the SHA-256 checksum and automatically creates a{' '}
              <strong>pre-restore safety backup</strong> before replacing records. Append-only audit logs and backup history are preserved.
            </p>
          </div>
          <SaField label="Type RESTORE to confirm">
            <input
              type="text"
              required
              value={restoreConfirmText}
              onChange={(e) => setRestoreConfirmText(e.target.value)}
              placeholder="RESTORE"
              className="sa-input font-mono uppercase"
            />
          </SaField>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#2B2B2F]">
            <SaButton variant="secondary" size="sm" onClick={() => setRestoreTarget(null)}>
              Cancel
            </SaButton>
            <SaButton
              type="submit"
              variant="danger"
              size="sm"
              loading={restoring}
              disabled={restoreConfirmText.trim() !== 'RESTORE'}
            >
              Restore Archive
            </SaButton>
          </div>
        </form>
      </SaModal>

      <SaConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete backup "${deleteTarget?.label}"?`}
        message="This removes the backup archive file from server disk permanently."
        onConfirm={async () => {
          try {
            await superAdminService.deleteBackup(deleteTarget.id);
            notify({ title: 'Backup deleted', variant: 'warning' });
            setDeleteTarget(null);
            load();
          } catch (err) {
            notify({ title: 'Error', description: err.message, variant: 'error' });
          }
        }}
      />
    </div>
  );
}
