import { Receipt } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

export function ReceiptsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Receipts</h2>
        <p className="text-sm text-slate-500">Upload and manage your receipt images and PDFs.</p>
      </div>
      <EmptyState
        icon={Receipt}
        title="No receipts uploaded yet"
        description="Receipt upload, local OCR, and AI extraction will be enabled in Phase 2."
      />
    </div>
  );
}
