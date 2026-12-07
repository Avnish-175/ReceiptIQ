import { PieChart } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

export function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Analytics</h2>
        <p className="text-sm text-slate-500">Deep insights into your spending trends and categories.</p>
      </div>
      <EmptyState
        icon={PieChart}
        title="Analytics ready for your data"
        description="Detailed spending breakdowns and anomaly detection will populate as purchases are added."
      />
    </div>
  );
}
