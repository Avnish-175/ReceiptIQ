import { CreditCard } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

export function PurchasesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Purchases</h2>
        <p className="text-sm text-slate-500">Browse, filter, and edit your purchase history.</p>
      </div>
      <EmptyState
        icon={CreditCard}
        title="No purchases recorded"
        description="Your extracted and manually entered purchases will appear here."
      />
    </div>
  );
}
