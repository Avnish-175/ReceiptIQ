import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  CheckCircle2,
  Circle,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { purchaseService } from '../services/purchaseService';
import { reminderService } from '../services/reminderService';
import type { Reminder, ReminderStatus } from '../types';

type ReminderFilter = 'upcoming' | 'overdue' | 'completed' | 'pending' | 'all';

function toLocalDatetimeInputValue(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function ReminderStatusBadge({ status }: { status: ReminderStatus }) {
  const styles: Record<ReminderStatus, string> = {
    upcoming: 'bg-sky-50 text-sky-700 border-sky-200',
    overdue: 'bg-rose-50 text-rose-700 border-rose-200',
    completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
  const labels: Record<ReminderStatus, string> = {
    upcoming: 'Upcoming',
    overdue: 'Overdue',
    completed: 'Completed',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}

function NotificationStatusBadge({
  status,
}: {
  status: 'pending' | 'delivered' | 'dismissed';
}) {
  const styles = {
    pending: 'bg-slate-100 text-slate-600 border-slate-200',
    delivered: 'bg-amber-50 text-amber-700 border-amber-200',
    dismissed: 'bg-slate-50 text-slate-400 border-slate-200',
  };
  const labels = {
    pending: 'Alert Pending',
    delivered: 'Alert Delivered',
    dismissed: 'Alert Dismissed',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}

export function RemindersPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<ReminderFilter>('upcoming');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    reminder_date: toLocalDatetimeInputValue(new Date(Date.now() + 86400000).toISOString()),
    purchase_id: '',
  });

  const { data: purchasesData } = useQuery({
    queryKey: ['purchases', 'selector'],
    queryFn: () => purchaseService.list({ page: 1, page_size: 100 }),
  });
  const purchases = purchasesData?.items ?? [];

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reminders', page, statusFilter, sortOrder],
    queryFn: () =>
      reminderService.list({
        page,
        page_size: 20,
        status: statusFilter,
        sort_order: sortOrder,
      }),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const isoDate = new Date(form.reminder_date).toISOString();
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        reminder_date: isoDate,
        purchase_id: form.purchase_id ? Number(form.purchase_id) : null,
      };
      if (editing) {
        return reminderService.update(editing.id, payload);
      }
      return reminderService.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      setModalOpen(false);
      setEditing(null);
      setFormError(null);
    },
    onError: (err: any) => {
      setFormError(err?.response?.data?.detail || 'Could not save reminder.');
    },
  });

  const toggleCompleteMutation = useMutation({
    mutationFn: ({ id, is_completed }: { id: number; is_completed: boolean }) =>
      reminderService.setCompletion(id, is_completed),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
    },
  });

  const dismissNotificationMutation = useMutation({
    mutationFn: (id: number) =>
      reminderService.update(id, { notification_status: 'dismissed' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => reminderService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      setConfirmDeleteId(null);
    },
  });

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setForm({
      title: '',
      description: '',
      reminder_date: toLocalDatetimeInputValue(new Date(Date.now() + 86400000).toISOString()),
      purchase_id: '',
    });
    setModalOpen(true);
  };

  const openEdit = (r: Reminder) => {
    setEditing(r);
    setFormError(null);
    setForm({
      title: r.title,
      description: r.description ?? '',
      reminder_date: toLocalDatetimeInputValue(r.reminder_date),
      purchase_id: r.purchase_id ? String(r.purchase_id) : '',
    });
    setModalOpen(true);
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Reminders</h2>
          <p className="text-sm text-slate-500">
            Stay ahead of return windows, warranty expirations, and custom alerts.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Reminder
        </button>
      </div>

      {/* Filters & Sort */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'overdue', label: 'Overdue' },
              { id: 'completed', label: 'Completed' },
              { id: 'pending', label: 'All Pending' },
              { id: 'all', label: 'All' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setStatusFilter(f.id);
                setPage(1);
              }}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === f.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value as 'asc' | 'desc')}
          className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700"
        >
          <option value="asc">Soonest First</option>
          <option value="desc">Latest First</option>
        </select>
      </div>

      {isLoading ? (
        <LoadingState message="Loading reminders..." />
      ) : isError ? (
        <ErrorState message="Could not load reminders." onRetry={() => refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No reminders found"
          description="Create custom reminders or add warranties and return policies to generate automatic alerts."
          actionLabel="Add Reminder"
          onAction={openCreate}
        />
      ) : (
        <div className="space-y-4">
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {data.items.map((r) => (
              <div
                key={r.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      toggleCompleteMutation.mutate({ id: r.id, is_completed: !r.is_completed })
                    }
                    title={r.is_completed ? 'Mark incomplete' : 'Mark complete'}
                    className="mt-0.5 text-slate-400 hover:text-emerald-600 transition-colors"
                  >
                    {r.is_completed ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <Circle className="h-5 w-5" />
                    )}
                  </button>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={`text-sm font-semibold ${
                          r.is_completed ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {r.title}
                      </p>
                      <ReminderStatusBadge status={r.status} />
                      <NotificationStatusBadge status={r.notification_status} />
                      {r.is_auto_generated && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                          <Sparkles className="h-3 w-3" />
                          Auto ({r.interval_days}d)
                        </span>
                      )}
                    </div>
                    {r.description && <p className="text-xs text-slate-600">{r.description}</p>}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>Due: {new Date(r.reminder_date).toLocaleString()}</span>
                      {r.purchase_id && (
                        <Link
                          to={`/purchases?purchaseId=${r.purchase_id}`}
                          className="font-medium text-emerald-600 hover:text-emerald-700"
                        >
                          · {r.merchant_name || `Purchase #${r.purchase_id}`}
                        </Link>
                      )}
                      {r.warranty_id && (
                        <Link
                          to={`/warranties?warrantyId=${r.warranty_id}`}
                          className="font-medium text-indigo-600 hover:text-indigo-700"
                        >
                          · View Warranty
                        </Link>
                      )}
                      {r.return_policy_id && (
                        <Link
                          to="/warranties?tab=returns"
                          className="font-medium text-amber-600 hover:text-amber-700"
                        >
                          · View Return Policy
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center">
                  {!r.is_completed && r.notification_status === 'delivered' && (
                    <button
                      type="button"
                      onClick={() => dismissNotificationMutation.mutate(r.id)}
                      className="text-xs font-semibold text-amber-600 hover:text-amber-700"
                    >
                      Dismiss
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(r)}
                    className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(r.id)}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-700"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Page {page} of {totalPages} ({data.total} total)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit Reminder' : 'Add Reminder'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                saveMutation.mutate();
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Cancel subscription or return item"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Reminder Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={form.reminder_date}
                    onChange={(e) => setForm({ ...form, reminder_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Linked Purchase (optional)
                  </label>
                  <select
                    value={form.purchase_id}
                    onChange={(e) => setForm({ ...form, purchase_id: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">None</option>
                    {purchases.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.merchant_name} ({p.purchase_date})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {formError && <p className="text-xs text-rose-600">{formError}</p>}

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saveMutation.isPending ? 'Saving...' : 'Save Reminder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {confirmDeleteId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <Trash2 className="h-5 w-5" />
              <h3 className="text-base font-bold text-slate-900">Delete Reminder?</h3>
            </div>
            <p className="text-sm text-slate-600">
              This permanently deletes the reminder.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => deleteMutation.mutate(confirmDeleteId)}
                disabled={deleteMutation.isPending}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
