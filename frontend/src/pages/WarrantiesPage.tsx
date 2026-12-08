import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  Eye,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { purchaseService } from '../services/purchaseService';
import { returnPolicyService } from '../services/returnPolicyService';
import { warrantyService } from '../services/warrantyService';
import type {
  ReturnPolicy,
  ReturnPolicyStatus,
  Warranty,
  WarrantyStatus,
} from '../types';

type ActiveTab = 'warranties' | 'returns';
type WarrantyFilter = 'all' | 'active' | 'expiring_soon' | 'expired';
type ReturnFilter = 'all' | 'upcoming' | 'expired';

function formatRemainingDays(days: number): string {
  if (days < 0) {
    const abs = Math.abs(days);
    return `${abs} day${abs === 1 ? '' : 's'} ago`;
  }
  if (days === 0) return 'Today';
  return `${days} day${days === 1 ? '' : 's'} left`;
}

function WarrantyStatusBadge({ status }: { status: WarrantyStatus }) {
  const styles: Record<WarrantyStatus, string> = {
    active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    expiring_soon: 'bg-amber-50 text-amber-700 border-amber-200',
    expired: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  const labels: Record<WarrantyStatus, string> = {
    active: 'Active',
    expiring_soon: 'Expiring Soon',
    expired: 'Expired',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}

function ReturnStatusBadge({ status }: { status: ReturnPolicyStatus }) {
  const styles: Record<ReturnPolicyStatus, string> = {
    upcoming: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    expiring_soon: 'bg-amber-50 text-amber-700 border-amber-200',
    expired: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  const labels: Record<ReturnPolicyStatus, string> = {
    upcoming: 'Upcoming',
    expiring_soon: 'Closing Soon',
    expired: 'Expired',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}

export function WarrantiesPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: ActiveTab = searchParams.get('tab') === 'returns' ? 'returns' : 'warranties';
  const rawWarrantyId = searchParams.get('warrantyId');
  const parsedWarrantyId = rawWarrantyId ? Number(rawWarrantyId) : NaN;
  const selectedWarrantyId =
    Number.isInteger(parsedWarrantyId) && parsedWarrantyId > 0 ? parsedWarrantyId : null;

  const setActiveTab = (tab: ActiveTab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'returns') {
      next.set('tab', 'returns');
    } else {
      next.delete('tab');
    }
    next.delete('warrantyId');
    setSearchParams(next, { replace: true });
  };

  const openWarrantyDetails = (id: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('warrantyId', String(id));
    setSearchParams(next);
  };

  const closeWarrantyDetails = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('warrantyId');
    setSearchParams(next, { replace: true });
  };

  // Warranties state
  const [wPage, setWPage] = useState(1);
  const [wStatus, setWStatus] = useState<WarrantyFilter>('all');
  const [wSearch, setWSearch] = useState('');
  const [wModalOpen, setWModalOpen] = useState(false);
  const [editingWarranty, setEditingWarranty] = useState<Warranty | null>(null);
  const [confirmDeleteWarrantyId, setConfirmDeleteWarrantyId] = useState<number | null>(null);
  const [wFormError, setWFormError] = useState<string | null>(null);

  const [wForm, setWForm] = useState({
    purchase_id: '',
    purchase_item_id: '',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: '',
    duration_months: '12',
    notes: '',
  });

  // Return policies state
  const [rPage, setRPage] = useState(1);
  const [rStatus, setRStatus] = useState<ReturnFilter>('all');
  const [rSearch, setRSearch] = useState('');
  const [rModalOpen, setRModalOpen] = useState(false);
  const [editingReturn, setEditingReturn] = useState<ReturnPolicy | null>(null);
  const [confirmDeleteReturnId, setConfirmDeleteReturnId] = useState<number | null>(null);
  const [rFormError, setRFormError] = useState<string | null>(null);

  const [rForm, setRForm] = useState({
    purchase_id: '',
    return_deadline: new Date().toISOString().slice(0, 10),
    policy_details: '',
  });

  const { data: purchasesData } = useQuery({
    queryKey: ['purchases', 'selector'],
    queryFn: () => purchaseService.list({ page: 1, page_size: 100 }),
  });
  const purchases = purchasesData?.items ?? [];

  const warrantiesQuery = useQuery({
    queryKey: ['warranties', wPage, wStatus, wSearch],
    queryFn: () =>
      warrantyService.list({
        page: wPage,
        page_size: 15,
        status: wStatus,
        search: wSearch || undefined,
      }),
  });

  const cachedWarranty =
    selectedWarrantyId !== null
      ? warrantiesQuery.data?.items.find((w) => w.id === selectedWarrantyId) ?? null
      : null;

  const selectedWarrantyQuery = useQuery({
    queryKey: ['warranty', selectedWarrantyId],
    queryFn: () => warrantyService.getById(selectedWarrantyId!),
    enabled: selectedWarrantyId !== null && cachedWarranty === null,
    retry: false,
  });

  const viewingWarranty = cachedWarranty ?? selectedWarrantyQuery.data ?? null;

  const returnsQuery = useQuery({
    queryKey: ['return-policies', rPage, rStatus, rSearch],
    queryFn: () =>
      returnPolicyService.list({
        page: rPage,
        page_size: 15,
        status: rStatus,
        search: rSearch || undefined,
      }),
  });

  const saveWarrantyMutation = useMutation({
    mutationFn: async () => {
      const duration = wForm.duration_months ? Number(wForm.duration_months) : null;
      const endDate = wForm.end_date || null;
      if (editingWarranty) {
        return warrantyService.update(editingWarranty.id, {
          purchase_item_id: wForm.purchase_item_id ? Number(wForm.purchase_item_id) : null,
          start_date: wForm.start_date,
          ...(endDate ? { end_date: endDate } : {}),
          ...(duration ? { duration_months: duration } : {}),
          notes: wForm.notes || null,
        });
      }
      return warrantyService.create({
        purchase_id: Number(wForm.purchase_id),
        purchase_item_id: wForm.purchase_item_id ? Number(wForm.purchase_item_id) : null,
        start_date: wForm.start_date,
        end_date: endDate,
        duration_months: duration,
        notes: wForm.notes || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['warranties'] });
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      setWModalOpen(false);
      setEditingWarranty(null);
      setWFormError(null);
    },
    onError: (err: any) => {
      setWFormError(err?.response?.data?.detail || 'Could not save warranty.');
    },
  });

  const deleteWarrantyMutation = useMutation({
    mutationFn: (id: number) => warrantyService.remove(id),
    onSuccess: (_data, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['warranties'] });
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      if (selectedWarrantyId === deletedId) {
        closeWarrantyDetails();
      }
      setConfirmDeleteWarrantyId(null);
    },
  });

  const saveReturnMutation = useMutation({
    mutationFn: async () => {
      if (editingReturn) {
        return returnPolicyService.update(editingReturn.id, {
          return_deadline: rForm.return_deadline,
          policy_details: rForm.policy_details || null,
        });
      }
      return returnPolicyService.create({
        purchase_id: Number(rForm.purchase_id),
        return_deadline: rForm.return_deadline,
        policy_details: rForm.policy_details || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['return-policies'] });
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      setRModalOpen(false);
      setEditingReturn(null);
      setRFormError(null);
    },
    onError: (err: any) => {
      setRFormError(err?.response?.data?.detail || 'Could not save return policy.');
    },
  });

  const deleteReturnMutation = useMutation({
    mutationFn: (id: number) => returnPolicyService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['return-policies'] });
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      setConfirmDeleteReturnId(null);
    },
  });

  const openCreateWarranty = () => {
    setEditingWarranty(null);
    setWFormError(null);
    const defaultPurchase = purchases[0];
    setWForm({
      purchase_id: defaultPurchase ? String(defaultPurchase.id) : '',
      purchase_item_id: '',
      start_date: defaultPurchase?.purchase_date || new Date().toISOString().slice(0, 10),
      end_date: '',
      duration_months: '12',
      notes: '',
    });
    setWModalOpen(true);
  };

  const openEditWarranty = (w: Warranty) => {
    setEditingWarranty(w);
    setWFormError(null);
    setWForm({
      purchase_id: String(w.purchase_id),
      purchase_item_id: w.purchase_item_id ? String(w.purchase_item_id) : '',
      start_date: w.start_date,
      end_date: w.end_date,
      duration_months: w.duration_months !== null ? String(w.duration_months) : '',
      notes: w.notes ?? '',
    });
    setWModalOpen(true);
  };

  const openCreateReturn = () => {
    setEditingReturn(null);
    setRFormError(null);
    const defaultPurchase = purchases[0];
    setRForm({
      purchase_id: defaultPurchase ? String(defaultPurchase.id) : '',
      return_deadline: new Date().toISOString().slice(0, 10),
      policy_details: '',
    });
    setRModalOpen(true);
  };

  const openEditReturn = (rp: ReturnPolicy) => {
    setEditingReturn(rp);
    setRFormError(null);
    setRForm({
      purchase_id: String(rp.purchase_id),
      return_deadline: rp.return_deadline,
      policy_details: rp.policy_details ?? '',
    });
    setRModalOpen(true);
  };

  const selectedPurchase = purchases.find((p) => String(p.id) === wForm.purchase_id);
  const wTotalPages = warrantiesQuery.data
    ? Math.max(1, Math.ceil(warrantiesQuery.data.total / warrantiesQuery.data.page_size))
    : 1;
  const rTotalPages = returnsQuery.data
    ? Math.max(1, Math.ceil(returnsQuery.data.total / returnsQuery.data.page_size))
    : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Warranties & Returns</h2>
          <p className="text-sm text-slate-500">
            Track product warranties, return deadlines, and automatic expiry alerts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {activeTab === 'warranties' ? (
            <button
              type="button"
              onClick={openCreateWarranty}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Add Warranty
            </button>
          ) : (
            <button
              type="button"
              onClick={openCreateReturn}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Add Return Policy
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('warranties')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
            activeTab === 'warranties'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          Warranties
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('returns')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
            activeTab === 'returns'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <RotateCcw className="h-4 w-4" />
          Return Policies
        </button>
      </div>

      {activeTab === 'warranties' ? (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3 justify-between rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'active', label: 'Active' },
                  { id: 'expiring_soon', label: 'Expiring Soon' },
                  { id: 'expired', label: 'Expired' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setWStatus(f.id);
                    setWPage(1);
                  }}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    wStatus === f.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search merchant or item..."
                value={wSearch}
                onChange={(e) => {
                  setWSearch(e.target.value);
                  setWPage(1);
                }}
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {warrantiesQuery.isLoading ? (
            <LoadingState message="Loading warranties..." />
          ) : warrantiesQuery.isError ? (
            <ErrorState message="Could not load warranties." onRetry={() => warrantiesQuery.refetch()} />
          ) : !warrantiesQuery.data || warrantiesQuery.data.items.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No warranties found"
              description="Add warranty coverage for a purchase to track expiry dates and reminders."
              actionLabel="Add Warranty"
              onAction={openCreateWarranty}
            />
          ) : (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3.5">Merchant / Item</th>
                        <th className="px-5 py-3.5">Start Date</th>
                        <th className="px-5 py-3.5">Expiry Date</th>
                        <th className="px-5 py-3.5">Remaining</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {warrantiesQuery.data.items.map((w) => (
                        <tr key={w.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-900">
                              {w.merchant_name || `Purchase #${w.purchase_id}`}
                            </p>
                            {w.item_name && <p className="text-xs text-slate-500">{w.item_name}</p>}
                          </td>
                          <td className="px-5 py-3.5 text-slate-600">{w.start_date}</td>
                          <td className="px-5 py-3.5 text-slate-900 font-medium">{w.end_date}</td>
                          <td className="px-5 py-3.5 text-slate-600">
                            {formatRemainingDays(w.remaining_days)}
                          </td>
                          <td className="px-5 py-3.5">
                            <WarrantyStatusBadge status={w.status} />
                          </td>
                          <td className="px-5 py-3.5 text-right space-x-3">
                            <button
                              type="button"
                              onClick={() => openWarrantyDetails(w.id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Details
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditWarranty(w)}
                              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteWarrantyId(w.id)}
                              className="text-xs font-semibold text-rose-600 hover:text-rose-700"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  Page {wPage} of {wTotalPages} ({warrantiesQuery.data.total} total)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={wPage <= 1}
                    onClick={() => setWPage((p) => p - 1)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={wPage >= wTotalPages}
                    onClick={() => setWPage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Return Policy Filters */}
          <div className="flex flex-col sm:flex-row gap-3 justify-between rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'upcoming', label: 'Upcoming' },
                  { id: 'expired', label: 'Expired' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setRStatus(f.id);
                    setRPage(1);
                  }}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    rStatus === f.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search merchant or policy..."
                value={rSearch}
                onChange={(e) => {
                  setRSearch(e.target.value);
                  setRPage(1);
                }}
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {returnsQuery.isLoading ? (
            <LoadingState message="Loading return policies..." />
          ) : returnsQuery.isError ? (
            <ErrorState message="Could not load return policies." onRetry={() => returnsQuery.refetch()} />
          ) : !returnsQuery.data || returnsQuery.data.items.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No return policies found"
              description="Track return deadlines for your purchases so you never miss a return window."
              actionLabel="Add Return Policy"
              onAction={openCreateReturn}
            />
          ) : (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3.5">Merchant</th>
                        <th className="px-5 py-3.5">Return Deadline</th>
                        <th className="px-5 py-3.5">Remaining</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5">Details</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {returnsQuery.data.items.map((rp) => (
                        <tr key={rp.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-3.5 font-semibold text-slate-900">
                            {rp.merchant_name || `Purchase #${rp.purchase_id}`}
                          </td>
                          <td className="px-5 py-3.5 text-slate-900 font-medium">{rp.return_deadline}</td>
                          <td className="px-5 py-3.5 text-slate-600">
                            {formatRemainingDays(rp.remaining_days)}
                          </td>
                          <td className="px-5 py-3.5">
                            <ReturnStatusBadge status={rp.status} />
                          </td>
                          <td className="px-5 py-3.5 text-slate-600 max-w-xs truncate">
                            {rp.policy_details || '—'}
                          </td>
                          <td className="px-5 py-3.5 text-right space-x-3">
                            <button
                              type="button"
                              onClick={() => openEditReturn(rp)}
                              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteReturnId(rp.id)}
                              className="text-xs font-semibold text-rose-600 hover:text-rose-700"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  Page {rPage} of {rTotalPages} ({returnsQuery.data.total} total)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={rPage <= 1}
                    onClick={() => setRPage((p) => p - 1)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={rPage >= rTotalPages}
                    onClick={() => setRPage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create/Edit Warranty Modal */}
      {wModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingWarranty ? 'Edit Warranty' : 'Add Warranty'}
              </h3>
              <button
                type="button"
                onClick={() => setWModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                saveWarrantyMutation.mutate();
              }}
              className="space-y-3"
            >
              {!editingWarranty && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Purchase</label>
                  <select
                    required
                    value={wForm.purchase_id}
                    onChange={(e) =>
                      setWForm({ ...wForm, purchase_id: e.target.value, purchase_item_id: '' })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Select a purchase...</option>
                    {purchases.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.merchant_name} ({p.purchase_date}) - {p.currency} {p.total}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selectedPurchase && selectedPurchase.items.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Specific Item (optional)
                  </label>
                  <select
                    value={wForm.purchase_item_id}
                    onChange={(e) => setWForm({ ...wForm, purchase_item_id: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Entire purchase</option>
                    {selectedPurchase.items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.item_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={wForm.start_date}
                    onChange={(e) => setWForm({ ...wForm, start_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Duration (months)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={240}
                    placeholder="e.g. 12"
                    value={wForm.duration_months}
                    onChange={(e) =>
                      setWForm({ ...wForm, duration_months: e.target.value, end_date: '' })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Or End Date
                  </label>
                  <input
                    type="date"
                    value={wForm.end_date}
                    onChange={(e) =>
                      setWForm({ ...wForm, end_date: e.target.value, duration_months: '' })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={wForm.notes}
                  onChange={(e) => setWForm({ ...wForm, notes: e.target.value })}
                  placeholder="Coverage terms, serial number, claim URL..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {wFormError && <p className="text-xs text-rose-600">{wFormError}</p>}

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setWModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveWarrantyMutation.isPending}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saveWarrantyMutation.isPending ? 'Saving...' : 'Save Warranty'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Warranty Details Modal */}
      {viewingWarranty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Warranty Details</h3>
              <button
                type="button"
                onClick={closeWarrantyDetails}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Merchant</span>
                <Link
                  to={`/purchases?purchaseId=${viewingWarranty.purchase_id}`}
                  className="font-semibold text-emerald-600 hover:text-emerald-700"
                >
                  {viewingWarranty.merchant_name || `Purchase #${viewingWarranty.purchase_id}`}
                </Link>
              </div>
              {viewingWarranty.item_name && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Item</span>
                  <span className="font-medium text-slate-900">{viewingWarranty.item_name}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Start Date</span>
                <span className="text-slate-900">{viewingWarranty.start_date}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Expiry Date</span>
                <span className="font-semibold text-slate-900">{viewingWarranty.end_date}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Duration</span>
                <span className="text-slate-900">
                  {viewingWarranty.duration_months !== null
                    ? `${viewingWarranty.duration_months} months`
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Status</span>
                <WarrantyStatusBadge status={viewingWarranty.status} />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Remaining</span>
                <span className="text-slate-900">
                  {formatRemainingDays(viewingWarranty.remaining_days)}
                </span>
              </div>
              {viewingWarranty.notes && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs font-medium text-slate-500 mb-1">Notes</p>
                  <p className="text-slate-700 whitespace-pre-wrap">{viewingWarranty.notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Return Policy Modal */}
      {rModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingReturn ? 'Edit Return Policy' : 'Add Return Policy'}
              </h3>
              <button
                type="button"
                onClick={() => setRModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                saveReturnMutation.mutate();
              }}
              className="space-y-3"
            >
              {!editingReturn && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Purchase</label>
                  <select
                    required
                    value={rForm.purchase_id}
                    onChange={(e) => setRForm({ ...rForm, purchase_id: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Select a purchase...</option>
                    {purchases.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.merchant_name} ({p.purchase_date}) - {p.currency} {p.total}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Return Deadline</label>
                <input
                  type="date"
                  required
                  value={rForm.return_deadline}
                  onChange={(e) => setRForm({ ...rForm, return_deadline: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Policy Details
                </label>
                <textarea
                  rows={3}
                  value={rForm.policy_details}
                  onChange={(e) => setRForm({ ...rForm, policy_details: e.target.value })}
                  placeholder="Return window terms, restocking fee, receipt requirements..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {rFormError && <p className="text-xs text-rose-600">{rFormError}</p>}

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setRModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveReturnMutation.isPending}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saveReturnMutation.isPending ? 'Saving...' : 'Save Return Policy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Warranty Confirmation */}
      {confirmDeleteWarrantyId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <Trash2 className="h-5 w-5" />
              <h3 className="text-base font-bold text-slate-900">Delete Warranty?</h3>
            </div>
            <p className="text-sm text-slate-600">
              This removes the warranty and any auto-generated warranty reminders.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteWarrantyId(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => deleteWarrantyMutation.mutate(confirmDeleteWarrantyId)}
                disabled={deleteWarrantyMutation.isPending}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                {deleteWarrantyMutation.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Return Policy Confirmation */}
      {confirmDeleteReturnId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <Trash2 className="h-5 w-5" />
              <h3 className="text-base font-bold text-slate-900">Delete Return Policy?</h3>
            </div>
            <p className="text-sm text-slate-600">
              This removes the return policy and any auto-generated return reminders.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteReturnId(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => deleteReturnMutation.mutate(confirmDeleteReturnId)}
                disabled={deleteReturnMutation.isPending}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                {deleteReturnMutation.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
