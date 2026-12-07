import { Bell } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

export function RemindersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Reminders</h2>
        <p className="text-sm text-slate-500">Stay ahead of return windows and warranty expirations.</p>
      </div>
      <EmptyState
        icon={Bell}
        title="No reminders scheduled"
        description="Create custom reminders or link them to your purchases."
      />
    </div>
  );
}
