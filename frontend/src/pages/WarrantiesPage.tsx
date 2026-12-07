import { ShieldCheck } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

export function WarrantiesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Warranties & Returns</h2>
        <p className="text-sm text-slate-500">Track product warranties and return policy deadlines.</p>
      </div>
      <EmptyState
        icon={ShieldCheck}
        title="No active warranties"
        description="Warranty coverage and return deadlines linked to your purchases will appear here."
      />
    </div>
  );
}
