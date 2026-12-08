import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Eye, Plus, Search, Trash2, X } from 'lucide-react';
import { PurchaseDetailModal } from '../components/purchases/PurchaseDetailModal';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { purchaseService } from '../services/purchaseService';
import { settingsService } from '../services/settingsService';
import type { Purchase, PurchasePayload } from '../types';

export function PurchasesPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'purchase_date' | 'total'>('purchase_date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [searchParams, setSearchParams] = useSearchParams();
  const rawPurchaseId = searchParams.get('purchaseId');
  const parsedPurchaseId = rawPurchaseId ? Number(rawPurchaseId) : NaN;
  const selectedPurchaseId =
    Number.isInteger(parsedPurchaseId) && parsedPurchaseId > 0 ? parsedPurchaseId : null;

  const [editing, setEditing] = useState<Purchase | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const openPurchaseDetail = (id: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('purchaseId', String(id));
    setSearchParams(next);
  };

  const closePurchaseDetail = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('purchaseId');
    setSearchParams(next, { replace: true });
  };

  const { data: userSettings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsService.get(),
  });
  const defaultCurrency = userSettings?.currency || 'INR';

  const [form, setForm] = useState<PurchasePayload>({
    merchant_name: '',
    purchase_date: new Date().toISOString().slice(0, 10),
    subtotal: '0.00',
    tax: '0.00',
    discount_amount: '0.00',
    total: '',
    currency: defaultCurrency,
    payment_method: '',
    category_id: null,
    notes: '',
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => purchaseService.listCategories(),
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['purchases', page, search, categoryId, paymentMethod, dateFrom, dateTo, sortBy, sortOrder],
    queryFn: () =>
      purchaseService.list({
        page,
        page_size: 15,
        search: search || undefined,
        category_id: categoryId ? Number(categoryId) : undefined,
        payment_method: paymentMethod || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      }),
  });

  const cachedSelectedPurchase =
    selectedPurchaseId !== null
      ? data?.items.find((item) => item.id === selectedPurchaseId) ?? null
      : null;

  const selectedPurchaseQuery = useQuery({
    queryKey: ['purchase', selectedPurchaseId],
    queryFn: () => purchaseService.getById(selectedPurchaseId!),
    enabled: selectedPurchaseId !== null && cachedSelectedPurchase === null,
    retry: false,
  });

  const viewing = cachedSelectedPurchase ?? selectedPurchaseQuery.data ?? null;

  const saveMutation = useMutation({
    mutationFn: (payload: PurchasePayload) =>
      editing ? purchaseService.update(editing.id, payload) : purchaseService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['intelligence'] });
      queryClient.invalidateQueries({ queryKey: ['search'] });
      setCreating(false);
      setEditing(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => purchaseService.remove(id),
    onSuccess: (_data, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['intelligence'] });
      queryClient.invalidateQueries({ queryKey: ['search'] });
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      if (selectedPurchaseId === deletedId) {
        closePurchaseDetail();
      }
      setConfirmDeleteId(null);
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      merchant_name: '',
      purchase_date: new Date().toISOString().slice(0, 10),
      subtotal: '0.00',
      tax: '0.00',
      discount_amount: '0.00',
      total: '',
      currency: defaultCurrency,
      payment_method: '',
      category_id: null,
      notes: '',
    });
    setCreating(true);
  };

  const openEdit = (p: Purchase) => {
    setCreating(false);
    setEditing(p);
    setForm({
      merchant_name: p.merchant_name,
      purchase_date: p.purchase_date,
      subtotal: p.subtotal,
      tax: p.tax,
      discount_amount: p.discount_amount,
      total: p.total,
      currency: p.currency,
      payment_method: p.payment_method ?? '',
      category_id: p.category_id,
      notes: p.notes ?? '',
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate({
      ...form,
      payment_method: form.payment_method || null,
      notes: form.notes || null,
    });
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Purchases</h2>
          <p className="text-sm text-slate-500">Search, filter, and manage your purchase records.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Purchase
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search merchant or notes..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <select
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={paymentMethod}
          onChange={(e) => {
            setPaymentMethod(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Methods</option>
          <option value="UPI">UPI</option>
          <option value="Card">Card</option>
          <option value="Cash">Cash</option>
        </select>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          aria-label="Date from"
        />

        <div className="flex gap-2">
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            aria-label="Date to"
          />
          <select
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split(':') as ['purchase_date' | 'total', 'asc' | 'desc'];
              setSortBy(sb);
              setSortOrder(so);
            }}
            className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
          >
            <option value="purchase_date:desc">Newest</option>
            <option value="purchase_date:asc">Oldest</option>
            <option value="total:desc">Highest</option>
            <option value="total:asc">Lowest</option>
          </select>
        </div>
      </div>

      {/* List */}
      {isLoading ? (
        <LoadingState message="Loading purchases..." />
      ) : isError ? (
        <ErrorState message="Could not load purchases." onRetry={() => refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No purchases found"
          description="Add a purchase manually or convert a reviewed receipt."
          actionLabel="Add Purchase"
          onAction={openCreate}
        />
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Merchant</th>
                    <th className="px-5 py-3.5">Date</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Payment</th>
                    <th className="px-5 py-3.5">Total</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">{p.merchant_name}</td>
                      <td className="px-5 py-3.5 text-slate-600">{p.purchase_date}</td>
                      <td className="px-5 py-3.5">
                        {p.category ? (
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-700"
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: p.category.color }}
                            />
                            {p.category.name}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Uncategorized</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{p.payment_method || '—'}</td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {p.currency} {p.total}
                      </td>
                      <td className="px-5 py-3.5 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => openPurchaseDetail(p.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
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
      {(creating || editing) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit Purchase' : 'Add Purchase'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCreating(false);
                  setEditing(null);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Merchant Name</label>
                <input
                  type="text"
                  required
                  value={form.merchant_name}
                  onChange={(e) => setForm({ ...form, merchant_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={form.purchase_date}
                    onChange={(e) => setForm({ ...form, purchase_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category_id ?? ''}
                    onChange={(e) =>
                      setForm({ ...form, category_id: e.target.value ? Number(e.target.value) : null })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Auto-categorize</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Total</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={form.total}
                    onChange={(e) => setForm({ ...form, total: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Currency</label>
                  <input
                    type="text"
                    required
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Payment</label>
                  <input
                    type="text"
                    placeholder="UPI, Card..."
                    value={form.payment_method ?? ''}
                    onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={form.notes ?? ''}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setCreating(false);
                    setEditing(null);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  {saveMutation.isPending ? 'Saving...' : 'Save Purchase'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Purchase Details Modal */}
      {selectedPurchaseId !== null && selectedPurchaseQuery.isError && !viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Purchase Not Found</h3>
            <p className="text-sm text-slate-600">
              This purchase record could not be loaded or may have been deleted.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={closePurchaseDetail}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {viewing && (
        <PurchaseDetailModal purchase={viewing} onClose={closePurchaseDetail} />
      )}

      {/* Delete Confirmation */}
      {confirmDeleteId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <Trash2 className="h-5 w-5" />
              <h3 className="text-base font-bold text-slate-900">Delete Purchase?</h3>
            </div>
            <p className="text-sm text-slate-600">
              This removes the purchase record. Any linked receipt will be preserved.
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
