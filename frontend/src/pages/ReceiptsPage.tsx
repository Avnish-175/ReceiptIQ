import { useRef, useState, type DragEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, FileUp, Receipt as ReceiptIcon, XCircle } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { ReceiptDetailModal } from '../components/receipts/ReceiptDetailModal';
import { receiptService } from '../services/receiptService';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_SIZE_MB = 10;

export function ReceiptsPage() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const rawReceiptId = searchParams.get('receiptId');
  const parsedReceiptId = rawReceiptId ? Number(rawReceiptId) : NaN;
  const selectedId = Number.isInteger(parsedReceiptId) && parsedReceiptId > 0 ? parsedReceiptId : null;

  const openReceipt = (id: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('receiptId', String(id));
    setSearchParams(next);
  };

  const closeReceipt = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('receiptId');
    setSearchParams(next, { replace: true });
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['receipts'],
    queryFn: () => receiptService.list(1, 20),
    refetchInterval: (query) => {
      const items = query.state.data?.items ?? [];
      const hasActive = items.some(
        (r) => r.processing_status === 'pending' || r.processing_status === 'processing'
      );
      return hasActive ? 3000 : false;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => receiptService.upload(file, (pct) => setUploadProgress(pct)),
    onSuccess: (created) => {
      setUploadProgress(null);
      setUploadError(null);
      setUploadSuccess(`Uploaded "${created.original_filename}". Processing in background.`);
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
    },
    onError: (err: unknown) => {
      setUploadProgress(null);
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Upload failed. Please try again.';
      setUploadError(msg);
    },
  });

  const handleFile = (file: File) => {
    setUploadError(null);
    setUploadSuccess(null);
    if (!ALLOWED_TYPES.includes(file.type)) {
      setUploadError('Unsupported format. Please upload JPG, PNG, WEBP, or PDF.');
      return;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setUploadError(`File exceeds maximum size of ${MAX_SIZE_MB} MB.`);
      return;
    }
    uploadMutation.mutate(file);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-3 w-3" /> Completed
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
            <XCircle className="h-3 w-3" /> Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
            <Clock className="h-3 w-3" /> {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Receipts</h2>
        <p className="text-sm text-slate-500">
          Upload receipt images or PDFs for CPU-based OCR and structured data extraction.
        </p>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
          dragActive
            ? 'border-emerald-500 bg-emerald-50/60'
            : 'border-slate-300 bg-white hover:border-emerald-400'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = '';
          }}
        />
        <FileUp className="mx-auto h-9 w-9 text-emerald-600 mb-3" />
        <p className="text-sm font-semibold text-slate-900">
          Drag and drop a receipt here, or click to browse
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Supported formats: JPG, JPEG, PNG, WEBP, PDF · Max size: {MAX_SIZE_MB} MB
        </p>

        {uploadProgress !== null && (
          <div className="mx-auto mt-4 max-w-xs">
            <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-slate-600">Uploading {uploadProgress}%...</p>
          </div>
        )}
      </div>

      {uploadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {uploadError}
        </div>
      )}
      {uploadSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {uploadSuccess}
        </div>
      )}

      {/* Receipt List */}
      {isLoading ? (
        <LoadingState message="Loading receipts..." />
      ) : isError ? (
        <ErrorState message="Could not load receipts." onRetry={() => refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={ReceiptIcon}
          title="No receipts uploaded yet"
          description="Upload your first receipt above to extract merchant, date, totals, and line items."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Merchant / File</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Total</th>
                  <th className="px-5 py-3.5">OCR Status</th>
                  <th className="px-5 py-3.5">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => openReceipt(r.id)}
                    className="cursor-pointer hover:bg-slate-50 transition-colors"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">
                        {r.merchant_name || r.original_filename}
                      </p>
                      {r.merchant_name && (
                        <p className="text-xs text-slate-400">{r.original_filename}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{r.receipt_date || '—'}</td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {r.total_amount ? `${r.currency || ''} ${r.total_amount}`.trim() : '—'}
                    </td>
                    <td className="px-5 py-3.5">{statusBadge(r.processing_status)}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            r.review_status === 'reviewed'
                              ? 'bg-sky-50 text-sky-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {r.review_status === 'reviewed' ? 'Reviewed' : 'Needs Review'}
                        </span>
                        {r.purchase_id && (
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                            Converted
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedId !== null && (
        <ReceiptDetailModal receiptId={selectedId} onClose={closeReceipt} />
      )}
    </div>
  );
}
