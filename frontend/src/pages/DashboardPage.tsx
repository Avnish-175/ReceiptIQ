import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import { AlertTriangle, Bell, BrainCircuit, CreditCard, DollarSign, Receipt, RotateCcw, ShieldCheck, TrendingUp, Upload } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { analyticsService } from '../services/analyticsService';
import { intelligenceService } from '../services/intelligenceService';
import { reminderService } from '../services/reminderService';
import { returnPolicyService } from '../services/returnPolicyService';
import { settingsService } from '../services/settingsService';
import { warrantyService } from '../services/warrantyService';
import { useAuthStore } from '../stores/authStore';

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const [selectedCurrency, setSelectedCurrency] = useState<string>('');

  const { data: userSettings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsService.get(),
  });

  const { data: expiringWarranties } = useQuery({
    queryKey: ['warranties', 'dashboard'],
    queryFn: () => warrantyService.list({ page: 1, page_size: 4, status: 'active' }),
  });

  const { data: upcomingReturns } = useQuery({
    queryKey: ['return-policies', 'dashboard'],
    queryFn: () => returnPolicyService.list({ page: 1, page_size: 4, status: 'upcoming' }),
  });

  const { data: upcomingReminders } = useQuery({
    queryKey: ['reminders', 'dashboard'],
    queryFn: () =>
      reminderService.list({ page: 1, page_size: 4, status: 'upcoming', sort_order: 'asc' }),
  });

  const { data: intelligence } = useQuery({
    queryKey: ['intelligence', 'dashboard', selectedCurrency],
    queryFn: () => intelligenceService.getOverview(selectedCurrency || undefined),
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
          onAction={() => navigate('/receipts')}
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
                <Link
                  key={p.id}
                  to={`/purchases?purchaseId=${p.id}`}
                  className="flex items-center justify-between py-3 hover:bg-slate-50 rounded-lg px-1 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{p.merchant_name}</p>
                    <p className="text-xs text-slate-500">
                      {p.purchase_date} · {p.category?.name || 'Uncategorized'}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-slate-900">
                    {p.currency} {p.total}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <h3 className="text-base font-semibold text-slate-900">Upcoming Warranties</h3>
                </div>
                <Link to="/warranties" className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">
                  Manage
                </Link>
              </div>
              {!expiringWarranties || expiringWarranties.items.length === 0 ? (
                <p className="text-xs text-slate-500">No active warranties tracked.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {expiringWarranties.items.map((w) => (
                    <Link
                      key={w.id}
                      to={`/warranties?warrantyId=${w.id}`}
                      className="flex items-center justify-between py-2.5 hover:bg-slate-50 rounded-lg px-1 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {w.merchant_name || `Purchase #${w.purchase_id}`}
                        </p>
                        <p className="text-xs text-slate-500">Expires {w.end_date}</p>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          w.remaining_days <= 30 ? 'text-amber-600' : 'text-emerald-600'
                        }`}
                      >
                        {w.remaining_days}d left
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <RotateCcw className="h-4 w-4 text-amber-600" />
                  <h3 className="text-base font-semibold text-slate-900">Return Deadlines</h3>
                </div>
                <Link to="/warranties?tab=returns" className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">
                  Manage
                </Link>
              </div>
              {!upcomingReturns || upcomingReturns.items.length === 0 ? (
                <p className="text-xs text-slate-500">No upcoming return deadlines.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {upcomingReturns.items.map((rp) => (
                    <Link
                      key={rp.id}
                      to="/warranties?tab=returns"
                      className="flex items-center justify-between py-2.5 hover:bg-slate-50 rounded-lg px-1 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {rp.merchant_name || `Purchase #${rp.purchase_id}`}
                        </p>
                        <p className="text-xs text-slate-500">Deadline {rp.return_deadline}</p>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          rp.remaining_days <= 7 ? 'text-amber-600' : 'text-slate-700'
                        }`}
                      >
                        {rp.remaining_days}d left
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-base font-semibold text-slate-900">Upcoming Reminders</h3>
                </div>
                <Link to="/reminders" className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">
                  View all
                </Link>
              </div>
              {!upcomingReminders || upcomingReminders.items.length === 0 ? (
                <p className="text-xs text-slate-500">No upcoming reminders scheduled.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {upcomingReminders.items.map((rem) => (
                    <Link
                      key={rem.id}
                      to="/reminders"
                      className="block py-2.5 hover:bg-slate-50 rounded-lg px-1 transition-colors"
                    >
                      <p className="text-sm font-medium text-slate-900 truncate">{rem.title}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(rem.reminder_date).toLocaleDateString()}
                        {rem.merchant_name ? ` · ${rem.merchant_name}` : ''}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* AI Spending Insights */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BrainCircuit className="h-5 w-5 text-emerald-600" />
                <h3 className="text-base font-semibold text-slate-900">AI Spending Insights</h3>
              </div>
              <Link
                to="/intelligence"
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
              >
                Explore intelligence
              </Link>
            </div>

            {!intelligence || !intelligence.has_sufficient_data ? (
              <p className="text-xs text-slate-500">
                {intelligence?.insufficient_data_reason ||
                  'Record at least 3 purchases to generate CPU-only spending insights and anomaly checks.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Key Changes & Insights
                  </p>
                  {intelligence.insights.slice(0, 3).map((ins, i) => (
                    <div key={`${ins.insight_type}-${i}`} className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs font-semibold text-slate-900">{ins.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{ins.summary}</p>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Detected Anomalies
                  </p>
                  {intelligence.anomalies.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No unusual spending deviations detected.
                    </p>
                  ) : (
                    intelligence.anomalies.slice(0, 3).map((a, i) => (
                      <div
                        key={`${a.anomaly_type}-${i}`}
                        className="rounded-xl border border-amber-200 bg-amber-50/60 p-3"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span className="capitalize">{a.severity} · {a.currency} {a.observed_amount}</span>
                        </div>
                        <p className="text-xs text-slate-700 mt-0.5">{a.explanation}</p>
                        {a.purchase_id && (
                          <Link
                            to={`/purchases?purchaseId=${a.purchase_id}`}
                            className="inline-block mt-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                          >
                            View Purchase →
                          </Link>
                        )}
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Top Categories & Merchants
                  </p>
                  <div className="rounded-xl bg-slate-50 p-3 space-y-1.5 text-xs">
                    {intelligence.top_categories.slice(0, 3).map((c) => (
                      <div key={`${c.category_name}-${c.currency}`} className="flex justify-between">
                        <span className="text-slate-700">{c.category_name}</span>
                        <span className="font-semibold text-slate-900">
                          {c.currency} {c.total}
                        </span>
                      </div>
                    ))}
                    {intelligence.top_merchants.slice(0, 2).map((m) => (
                      <div
                        key={`${m.merchant_name}-${m.currency}`}
                        className="flex justify-between border-t border-slate-200/70 pt-1"
                      >
                        <span className="text-slate-600">{m.merchant_name}</span>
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
        </>
      )}
    </div>
  );
}
