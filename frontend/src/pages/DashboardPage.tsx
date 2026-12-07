import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CreditCard, DollarSign, Receipt, TrendingUp, Upload } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { analyticsService } from '../services/analyticsService';
import { settingsService } from '../services/settingsService';
import { useAuthStore } from '../stores/authStore';

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const [selectedCurrency, setSelectedCurrency] = useState<string>('');

  const { data: userSettings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsService.get(),
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['analytics', 'dashboard', selectedCurrency],
    queryFn: () =>
      analyticsService.getOverview({
        granularity: 'month',
        currency: selectedCurrency || undefined,
      }),
  });

  const preferredCurrency = userSettings?.currency || 'INR';
  const activeSummary =
    data?.currency_summaries.find((c) => c.currency === (selectedCurrency || preferredCurrency)) ??
    data?.currency_summaries[0];

  const activeCurrency = activeSummary?.currency || preferredCurrency;
  const trendData =
    data?.spending_over_time
      .filter((t) => t.currency === activeCurrency)
      .map((t) => ({ period: t.period.slice(0, 7), total: Number(t.total) })) ?? [];

  const categoryData =
    data?.category_breakdown
      .filter((c) => c.currency === activeCurrency)
      .map((c) => ({ name: c.category_name, value: Number(c.total), color: c.color })) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome, {user?.name || 'there'}
          </h2>
          <p className="text-sm text-slate-500">Your real-time spending and purchase overview.</p>
        </div>

        <div className="flex items-center gap-3">
          {data && data.currency_summaries.length > 1 && (
            <select
              value={selectedCurrency}
              onChange={(e) => setSelectedCurrency(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All ({activeCurrency})</option>
              {data.currency_summaries.map((c) => (
                <option key={c.currency} value={c.currency}>
                  {c.currency}
                </option>
              ))}
            </select>
          )}
          <Link
            to="/receipts"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
          >
            <Upload className="h-4 w-4" />
            Upload Receipt
          </Link>
        </div>
      </div>

      {isLoading ? (
        <LoadingState message="Loading dashboard..." />
      ) : isError ? (
        <ErrorState message="Could not load analytics data." onRetry={() => refetch()} />
      ) : !activeSummary ? (
        <EmptyState
          icon={Receipt}
          title="No purchases recorded yet"
          description="Upload a receipt or add a manual purchase to see your spending analytics."
          actionLabel="Upload Receipt"
          onAction={() => (window.location.href = '/receipts')}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Total Spending ({activeCurrency})</span>
                <div className="rounded-xl p-2 text-emerald-600 bg-emerald-50">
                  <DollarSign className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900">
                {activeCurrency} {activeSummary.total_spending}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Purchases</span>
                <div className="rounded-xl p-2 text-indigo-600 bg-indigo-50">
                  <CreditCard className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900">{activeSummary.purchase_count}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Average Purchase</span>
                <div className="rounded-xl p-2 text-sky-600 bg-sky-50">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900">
                {activeCurrency} {activeSummary.average_amount}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">This Month vs Last</span>
                <div className="rounded-xl p-2 text-amber-600 bg-amber-50">
                  <Receipt className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-xl font-bold text-slate-900">
                {activeCurrency} {activeSummary.current_month_spending}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Last month: {activeCurrency} {activeSummary.previous_month_spending}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-semibold text-slate-900 mb-4">
                Monthly Spending ({activeCurrency})
              </h3>
              <div className="h-64">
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
              <h3 className="text-base font-semibold text-slate-900 mb-4">By Category</h3>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={45}
                      outerRadius={75}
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
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                {categoryData.map((cat) => (
                  <div key={cat.name} className="flex items-center gap-2 text-slate-600 truncate">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: cat.color }} />
                    <span className="truncate">{cat.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900">Recent Purchases</h3>
              <Link to="/purchases" className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">
                View all
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {data.recent_purchases.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{p.merchant_name}</p>
                    <p className="text-xs text-slate-500">
                      {p.purchase_date} · {p.category?.name || 'Uncategorized'}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-slate-900">
                    {p.currency} {p.total}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
