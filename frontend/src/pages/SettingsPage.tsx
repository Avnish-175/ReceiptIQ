import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Save } from 'lucide-react';
import { settingsService } from '../services/settingsService';
import { useAuthStore } from '../stores/authStore';

const CURRENCY_OPTIONS = ['INR', 'USD', 'EUR', 'GBP'];

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [currency, setCurrency] = useState('INR');
  const [warrantyAlerts, setWarrantyAlerts] = useState(true);
  const [returnAlerts, setReturnAlerts] = useState(true);

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsService.get(),
  });

  useEffect(() => {
    if (settings?.currency) {
      setCurrency(settings.currency);
    }
    if (settings?.notification_preferences) {
      setWarrantyAlerts(settings.notification_preferences.warranty_alerts ?? true);
      setReturnAlerts(settings.notification_preferences.return_alerts ?? true);
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: () =>
      settingsService.update({
        currency,
        notification_preferences: {
          ...(settings?.notification_preferences ?? {}),
          warranty_alerts: warrantyAlerts,
          return_alerts: returnAlerts,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['intelligence'] });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h2>
        <p className="text-sm text-slate-500">Manage your profile and default currency preference.</p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-900">Account Profile</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-slate-500">Name</p>
            <p className="font-medium text-slate-900 mt-0.5">{user?.name}</p>
          </div>
          <div>
            <p className="text-slate-500">Email</p>
            <p className="font-medium text-slate-900 mt-0.5">{user?.email}</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-900">Preferences</h3>
        <div>
          <label htmlFor="currency" className="block text-xs font-medium text-slate-700 mb-1.5">
            Default Currency (used for new manual purchases and receipts without detected currency)
          </label>
          <select
            id="currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full sm:w-48 rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            {CURRENCY_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <p className="text-xs font-medium text-slate-700">Automatic Reminder Notifications</p>
          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={warrantyAlerts}
              onChange={(e) => setWarrantyAlerts(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Generate warranty expiration reminders (30, 7, and 1 day before)
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={returnAlerts}
              onChange={(e) => setReturnAlerts(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Generate return deadline reminders (30, 7, and 1 day before)
          </label>
        </div>

        {saveMutation.isSuccess && (
          <div className="flex items-center gap-2 text-xs text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            Preferences saved. Existing purchase records remain unchanged.
          </div>
        )}

        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saveMutation.isPending ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>
    </div>
  );
}
