import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { returnPolicyService } from '../../services/returnPolicyService';
import { warrantyService } from '../../services/warrantyService';
import type { Purchase } from '../../types';

interface PurchaseDetailModalProps {
  purchase: Purchase;
  onClose: () => void;
}

export function PurchaseDetailModal({ purchase, onClose }: PurchaseDetailModalProps) {
  const queryClient = useQueryClient();
  const [showWarrantyForm, setShowWarrantyForm] = useState(false);
  const [showReturnForm, setShowReturnForm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [wForm, setWForm] = useState({
    purchase_item_id: '',
    start_date: purchase.purchase_date,
    duration_months: '12',
    end_date: '',
    notes: '',
  });

  const [rForm, setRForm] = useState({
    return_deadline: purchase.purchase_date,
    policy_details: '',
  });

  const warrantiesQuery = useQuery({
    queryKey: ['warranties', 'purchase', purchase.id],
    queryFn: () => warrantyService.list({ purchase_id: purchase.id, page_size: 50 }),
  });

  const returnsQuery = useQuery({
    queryKey: ['return-policies', 'purchase', purchase.id],
    queryFn: () => returnPolicyService.list({ purchase_id: purchase.id, page_size: 50 }),
  });

  const createWarrantyMutation = useMutation({
    mutationFn: () =>
      warrantyService.create({
        purchase_id: purchase.id,
        purchase_item_id: wForm.purchase_item_id ? Number(wForm.purchase_item_id) : null,
        start_date: wForm.start_date,
        end_date: wForm.end_date || null,
        duration_months: wForm.duration_months ? Number(wForm.duration_months) : null,
        notes: wForm.notes || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['warranties'] });
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      setShowWarrantyForm(false);
      setErrorMsg(null);
    },
    onError: (err: any) => {
      setErrorMsg(err?.response?.data?.detail || 'Could not add warranty.');
    },
  });

  const createReturnMutation = useMutation({
    mutationFn: () =>
      returnPolicyService.create({
        purchase_id: purchase.id,
        return_deadline: rForm.return_deadline,
        policy_details: rForm.policy_details || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['return-policies'] });
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      setShowReturnForm(false);
      setErrorMsg(null);
    },
    onError: (err: any) => {
      setErrorMsg(err?.response?.data?.detail || 'Could not add return policy.');
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{purchase.merchant_name}</h3>
            <p className="text-xs text-slate-500">
              {purchase.purchase_date} · {purchase.currency} {purchase.total}
              {purchase.payment_method ? ` · ${purchase.payment_method}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {purchase.items.length > 0 && (
          <div className="rounded-xl border border-slate-200 p-4 space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Items</h4>
            <div className="divide-y divide-slate-100 text-sm">
              {purchase.items.map((item) => (
                <div key={item.id ?? item.item_name} className="flex justify-between py-1.5">
                  <span className="text-slate-800">
                    {item.item_name} × {item.quantity}
                  </span>
                  <span className="font-medium text-slate-900">
                    {purchase.currency} {item.total_price}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {errorMsg && <p className="text-xs text-rose-600">{errorMsg}</p>}

        {/* Warranties Section */}
        <div className="rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <h4 className="text-sm font-semibold text-slate-900">Warranties</h4>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowWarrantyForm((v) => !v);
                setShowReturnForm(false);
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Warranty
            </button>
          </div>

          {showWarrantyForm && (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                createWarrantyMutation.mutate();
              }}
              className="rounded-lg bg-slate-50 p-3 space-y-2.5"
            >
              {purchase.items.length > 0 && (
                <select
                  value={wForm.purchase_item_id}
                  onChange={(e) => setWForm({ ...wForm, purchase_item_id: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                >
                  <option value="">Entire purchase</option>
                  {purchase.items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.item_name}
                    </option>
                  ))}
                </select>
              )}
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="date"
                  required
                  value={wForm.start_date}
                  onChange={(e) => setWForm({ ...wForm, start_date: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Months"
                  value={wForm.duration_months}
                  onChange={(e) =>
                    setWForm({ ...wForm, duration_months: e.target.value, end_date: '' })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="date"
                  value={wForm.end_date}
                  onChange={(e) =>
                    setWForm({ ...wForm, end_date: e.target.value, duration_months: '' })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <input
                type="text"
                placeholder="Notes (optional)"
                value={wForm.notes}
                onChange={(e) => setWForm({ ...wForm, notes: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowWarrantyForm(false)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createWarrantyMutation.isPending}
                  className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white"
                >
                  {createWarrantyMutation.isPending ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          )}

          {warrantiesQuery.isLoading ? (
            <p className="text-xs text-slate-500">Loading warranties...</p>
          ) : !warrantiesQuery.data || warrantiesQuery.data.items.length === 0 ? (
            <p className="text-xs text-slate-500">No warranties linked to this purchase.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {warrantiesQuery.data.items.map((w) => (
                <div key={w.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {w.item_name || 'Purchase Warranty'} · Ends {w.end_date}
                    </p>
                    {w.notes && <p className="text-slate-500">{w.notes}</p>}
                  </div>
                  <span
                    className={`font-semibold ${
                      w.remaining_days < 0
                        ? 'text-rose-600'
                        : w.remaining_days <= 30
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                    }`}
                  >
                    {w.remaining_days < 0 ? 'Expired' : `${w.remaining_days}d left`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Return Policies Section */}
        <div className="rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <RotateCcw className="h-4 w-4 text-amber-600" />
              <h4 className="text-sm font-semibold text-slate-900">Return Policies</h4>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowReturnForm((v) => !v);
                setShowWarrantyForm(false);
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Return Policy
            </button>
          </div>

          {showReturnForm && (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                createReturnMutation.mutate();
              }}
              className="rounded-lg bg-slate-50 p-3 space-y-2.5"
            >
              <input
                type="date"
                required
                value={rForm.return_deadline}
                onChange={(e) => setRForm({ ...rForm, return_deadline: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                placeholder="Policy details (optional)"
                value={rForm.policy_details}
                onChange={(e) => setRForm({ ...rForm, policy_details: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReturnForm(false)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createReturnMutation.isPending}
                  className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white"
                >
                  {createReturnMutation.isPending ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          )}

          {returnsQuery.isLoading ? (
            <p className="text-xs text-slate-500">Loading return policies...</p>
          ) : !returnsQuery.data || returnsQuery.data.items.length === 0 ? (
            <p className="text-xs text-slate-500">No return policy linked to this purchase.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {returnsQuery.data.items.map((rp) => (
                <div key={rp.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-semibold text-slate-900">Deadline {rp.return_deadline}</p>
                    {rp.policy_details && <p className="text-slate-500">{rp.policy_details}</p>}
                  </div>
                  <span
                    className={`font-semibold ${
                      rp.remaining_days < 0
                        ? 'text-rose-600'
                        : rp.remaining_days <= 7
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                    }`}
                  >
                    {rp.remaining_days < 0 ? 'Expired' : `${rp.remaining_days}d left`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
