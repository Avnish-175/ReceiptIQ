import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, CreditCard, FileText, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import { receiptService } from '../../services/receiptService';
import { purchaseService } from '../../services/purchaseService';
import type { LineItem, ReceiptReviewPayload } from '../../types';

interface ReceiptDetailModalProps {
  receiptId: number;
  onClose: () => void;
}

export function ReceiptDetailModal({ receiptId, onClose }: ReceiptDetailModalProps) {
  const queryClient = useQueryClient();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: receipt, isLoading, isError } = useQuery({
    queryKey: ['receipt', receiptId],
    queryFn: () => receiptService.getById(receiptId),
    refetchInterval: (query) => {
      const status = query.state.data?.processing_status;
      return status === 'pending' || status === 'processing' ? 3000 : false;
    },
  });

  const [form, setForm] = useState<ReceiptReviewPayload>({});
  const [lineItems, setLineItems] = useState<LineItem[]>([]);

  useEffect(() => {
    if (receipt) {
      setForm({
        merchant_name: receipt.merchant_name ?? '',
        merchant_address: receipt.merchant_address ?? '',
        merchant_phone: receipt.merchant_phone ?? '',
        receipt_date: receipt.receipt_date ?? '',
        receipt_time: receipt.receipt_time ?? '',
        invoice_number: receipt.invoice_number ?? '',
        subtotal: receipt.subtotal ?? '',
        tax_amount: receipt.tax_amount ?? '',
        discount_amount: receipt.discount_amount ?? '',
        total_amount: receipt.total_amount ?? '',
        currency: receipt.currency ?? '',
        payment_method: receipt.payment_method ?? '',
      });
      setLineItems(receipt.extracted_line_items ?? []);
    }
  }, [receipt]);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    receiptService.getFileBlobUrl(receiptId).then((url) => {
      if (active) {
        objectUrl = url;
        setPreviewUrl(url);
      } else {
        URL.revokeObjectURL(url);
      }
    }).catch(() => {});

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [receiptId]);

  const saveMutation = useMutation({
    mutationFn: (payload: ReceiptReviewPayload) => receiptService.review(receiptId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['receipt', receiptId] });
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => receiptService.remove(receiptId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      queryClient.invalidateQueries({ queryKey: ['search'] });
      onClose();
    },
  });

  const convertMutation = useMutation({
    mutationFn: () => purchaseService.convertFromReceipt(receiptId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['receipt', receiptId] });
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['intelligence'] });
      queryClient.invalidateQueries({ queryKey: ['search'] });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate({
      ...form,
      merchant_name: form.merchant_name || null,
      merchant_address: form.merchant_address || null,
      merchant_phone: form.merchant_phone || null,
      receipt_date: form.receipt_date || null,
      receipt_time: form.receipt_time || null,
      invoice_number: form.invoice_number || null,
      subtotal: form.subtotal || null,
      tax_amount: form.tax_amount || null,
      discount_amount: form.discount_amount || null,
      total_amount: form.total_amount || null,
      currency: form.currency || null,
      payment_method: form.payment_method || null,
      extracted_line_items: lineItems.filter((item) => item.description.trim().length > 0),
      review_status: 'reviewed',
    });
  };

  const uncertain = new Set(receipt?.uncertain_fields ?? []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {receipt?.original_filename || 'Receipt Details'}
            </h3>
            {receipt && (
              <p className="text-xs text-slate-500">
                Status: <span className="font-semibold capitalize">{receipt.processing_status}</span> ·{' '}
                Review: <span className="font-semibold">{receipt.review_status.replace('_', ' ')}</span>
                {receipt.overall_confidence && ` · OCR Confidence: ${(Number(receipt.overall_confidence) * 100).toFixed(1)}%`}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
          </div>
        ) : isError || !receipt ? (
          <div className="p-8 text-center text-sm text-rose-600">Failed to load receipt details.</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 overflow-y-auto divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            {/* Left: File Preview & OCR Text */}
            <div className="p-6 space-y-4 bg-slate-50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Original Document
                </span>
                <button
                  type="button"
                  onClick={() => setShowRawOcr((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {showRawOcr ? 'Show Preview' : 'View Raw OCR Text'}
                </button>
              </div>

              {showRawOcr ? (
                <pre className="max-h-[460px] overflow-auto rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-700 whitespace-pre-wrap">
                  {receipt.raw_ocr_text || 'No OCR text available.'}
                </pre>
              ) : previewUrl ? (
                receipt.file_type === 'pdf' ? (
                  <iframe src={previewUrl} title="Receipt PDF" className="h-[460px] w-full rounded-xl border border-slate-200 bg-white" />
                ) : (
                  <img src={previewUrl} alt={receipt.original_filename} className="max-h-[460px] w-full object-contain rounded-xl border border-slate-200 bg-white" />
                )
              ) : (
                <div className="flex h-64 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs text-slate-400">
                  Loading preview...
                </div>
              )}

              {receipt.extracted_line_items && receipt.extracted_line_items.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Extracted Line Items
                  </h4>
                  <div className="divide-y divide-slate-100 text-xs">
                    {receipt.extracted_line_items.map((item, idx) => (
                      <div key={idx} className="flex justify-between py-1.5">
                        <span className="text-slate-700">{item.description} (×{item.quantity ?? 1})</span>
                        <span className="font-semibold text-slate-900">{item.total ?? '-'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Editable Extracted Fields */}
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {receipt.processing_error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                  Processing error: {receipt.processing_error}
                </div>
              )}

              {saveMutation.isSuccess && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Corrections saved and marked as reviewed.
                </div>
              )}

              {convertMutation.isSuccess && (
                <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Purchase created from this receipt.
                </div>
              )}

              {convertMutation.isError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                  {(convertMutation.error as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
                    'Could not create purchase from receipt.'}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1">
                    Merchant Name
                    {uncertain.has('merchant_name') && <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />}
                  </label>
                  <input
                    type="text"
                    value={form.merchant_name ?? ''}
                    onChange={(e) => setForm({ ...form, merchant_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1">
                    Receipt Date
                    {uncertain.has('receipt_date') && <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />}
                  </label>
                  <input
                    type="date"
                    value={form.receipt_date ?? ''}
                    onChange={(e) => setForm({ ...form, receipt_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Receipt Time</label>
                  <input
                    type="time"
                    step="1"
                    value={form.receipt_time ?? ''}
                    onChange={(e) => setForm({ ...form, receipt_time: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Merchant Phone</label>
                  <input
                    type="text"
                    value={form.merchant_phone ?? ''}
                    onChange={(e) => setForm({ ...form, merchant_phone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Merchant Address</label>
                  <input
                    type="text"
                    value={form.merchant_address ?? ''}
                    onChange={(e) => setForm({ ...form, merchant_address: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Invoice Number</label>
                  <input
                    type="text"
                    value={form.invoice_number ?? ''}
                    onChange={(e) => setForm({ ...form, invoice_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Currency</label>
                  <input
                    type="text"
                    value={form.currency ?? ''}
                    placeholder="INR, USD..."
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Payment Method</label>
                  <input
                    type="text"
                    value={form.payment_method ?? ''}
                    placeholder="UPI, Card, Cash..."
                    onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Subtotal</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.subtotal ?? ''}
                    onChange={(e) => setForm({ ...form, subtotal: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tax</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.tax_amount ?? ''}
                    onChange={(e) => setForm({ ...form, tax_amount: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Discount</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.discount_amount ?? ''}
                    onChange={(e) => setForm({ ...form, discount_amount: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1">
                    Total Amount
                    {uncertain.has('total_amount') && <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.total_amount ?? ''}
                    onChange={(e) => setForm({ ...form, total_amount: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Editable Line Items */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Line Items
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setLineItems([...lineItems, { description: '', quantity: 1, unit_price: null, total: null }])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Item
                  </button>
                </div>
                {lineItems.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Description"
                      value={item.description}
                      onChange={(e) => {
                        const next = [...lineItems];
                        next[idx] = { ...next[idx], description: e.target.value };
                        setLineItems(next);
                      }}
                      className="col-span-6 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Qty"
                      value={item.quantity ?? ''}
                      onChange={(e) => {
                        const next = [...lineItems];
                        next[idx] = { ...next[idx], quantity: e.target.value ? Number(e.target.value) : null };
                        setLineItems(next);
                      }}
                      className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Total"
                      value={item.total ?? ''}
                      onChange={(e) => {
                        const next = [...lineItems];
                        next[idx] = { ...next[idx], total: e.target.value ? Number(e.target.value) : null };
                        setLineItems(next);
                      }}
                      className="col-span-3 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setLineItems(lineItems.filter((_, i) => i !== idx))}
                      className="col-span-1 text-slate-400 hover:text-rose-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              {(saveMutation.isError || convertMutation.isError || deleteMutation.isError) && (
                <p className="text-xs text-rose-600 pt-2">
                  {(saveMutation.error as any)?.response?.data?.detail ||
                    (convertMutation.error as any)?.response?.data?.detail ||
                    (deleteMutation.error as any)?.response?.data?.detail ||
                    'Operation failed. Please try again.'}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-200">
                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-rose-600">Delete receipt?</span>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate()}
                      disabled={deleteMutation.isPending}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      {deleteMutation.isPending ? 'Deleting...' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </button>
                )}

                <div className="flex items-center gap-2">
                  {receipt.purchase_id ? (
                    <Link
                      to={`/purchases?purchaseId=${receipt.purchase_id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                    >
                      <CheckCircle2 className="h-4 w-4" /> View Purchase (#{receipt.purchase_id})
                    </Link>
                  ) : (
                    receipt.processing_status === 'completed' &&
                    receipt.review_status === 'reviewed' && (
                      <button
                        type="button"
                        onClick={() => convertMutation.mutate()}
                        disabled={convertMutation.isPending}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                      >
                        <CreditCard className="h-4 w-4" />
                        {convertMutation.isPending ? 'Creating...' : 'Create Purchase'}
                      </button>
                    )
                  )}

                  <button
                    type="submit"
                    disabled={saveMutation.isPending}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {saveMutation.isPending ? 'Saving...' : 'Save Corrections'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
