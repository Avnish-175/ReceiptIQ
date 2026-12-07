import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PieChart as PieChartIcon } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { analyticsService } from '../services/analyticsService';
import { settingsService } from '../services/settingsService';

export function AnalyticsPage() {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [granularity, setGranularity] = useState<'day' | 'week' | 'month'>('month');
  const [currency, setCurrency] = useState('');

  const { data: userSettings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsService.get(),
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['analytics', 'page', dateFrom, dateTo, granularity, currency],
    queryFn: () =>
      analyticsService.getOverview({
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        granularity,
        currency: currency || undefined,
      }),
  });

  const preferredCurrency = userSettings?.currency || 'INR';
  const activeCurrency =
    currency ||
    data?.currency_summaries.find((c) => c.currency === preferredCurrency)?.currency ||
    data?.currency_summaries[0]?.currency ||
    preferredCurrency;

  const trendData =
    data?.spending_over_time
      .filter((t) => t.currency === activeCurrency)
      .map((t) => ({ period: t.period, total: Number(t.total) })) ?? [];

  const categoryData =
    data?.category_breakdown
      .filter((c) => c.currency === activeCurrency)
      .map((c) => ({ name: c.category_name, value: Number(c.total), color: c.color })) ?? [];

  const merchantData =
    data?.merchant_breakdown.filter((m) => m.currency === activeCurrency) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Analytics</h2>
          <p className="text-sm text-slate-500">Explore spending trends, categories, and top merchants.</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          />
          <select
            value={granularity}
            onChange={(e) => setGranularity(e.target.value as 'day' | 'week' | 'month')}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="day">Daily</option>
            <option value="week">Weekly</option>
            <option value="month">Monthly</option>
          </select>
          {data && data.currency_summaries.length > 0 && (
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">Default ({activeCurrency})</option>
              {data.currency_summaries.map((c) => (
                <option key={c.currency} value={c.currency}>
                  {c.currency}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {isLoading ? (
        <LoadingState message="Calculating analytics..." />
      ) : isError ? (
        <ErrorState message="Failed to load analytics." onRetry={() => refetch()} />
      ) : !data || data.currency_summaries.length === 0 ? (
        <EmptyState
          icon={PieChartIcon}
          title="No spending data for this range"
          description="Try clearing filters or adding purchases to see detailed breakdowns."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-semibold text-slate-900 mb-4">
                Spending Over Time ({activeCurrency})
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="period" stroke="#64748b" fontSize={12} />
                    <YAxis stroke="#64748b" fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="total" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-semibold text-slate-900 mb-4">Category Breakdown</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={45}
                      outerRadius={80}
                      paddingAngle={3}
                    >
                      {categoryData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 space-y-1.5 text-xs">
                {categoryData.map((cat) => (
                  <div key={cat.name} className="flex items-center justify-between text-slate-700">
                    <span className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                      {cat.name}
                    </span>
                    <span className="font-semibold">
                      {activeCurrency} {cat.value.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-semibold text-slate-900 mb-4">
              Top Merchants ({activeCurrency})
            </h3>
            <div className="divide-y divide-slate-100 text-sm">
              {merchantData.map((m) => (
                <div key={m.merchant_name} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium text-slate-900">{m.merchant_name}</p>
                    <p className="text-xs text-slate-500">{m.count} purchase(s)</p>
                  </div>
                  <span className="font-semibold text-slate-900">
                    {m.currency} {m.total}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
