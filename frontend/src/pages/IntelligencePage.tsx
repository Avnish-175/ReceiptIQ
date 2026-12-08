import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, BrainCircuit, Repeat, TrendingUp } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { intelligenceService } from '../services/intelligenceService';

function SeverityBadge({ severity }: { severity: 'low' | 'medium' | 'high' }) {
  const styles = {
    high: 'bg-rose-50 text-rose-700 border-rose-200',
    medium: 'bg-amber-50 text-amber-700 border-amber-200',
    low: 'bg-sky-50 text-sky-700 border-sky-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${styles[severity]}`}>
      {severity}
    </span>
  );
}

export function IntelligencePage() {
  const [currency, setCurrency] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['intelligence', 'overview', currency],
    queryFn: () => intelligenceService.getOverview(currency || undefined),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Spending Intelligence</h2>
          <p className="text-sm text-slate-500">
            CPU-only statistical insights, month-over-month changes, recurring spend, and anomaly detection.
          </p>
        </div>
        {data && data.currency_summaries.length > 0 && (
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
          >
            <option value="">All Currencies</option>
            {data.currency_summaries.map((c) => (
              <option key={c.currency} value={c.currency}>
                {c.currency}
              </option>
            ))}
          </select>
        )}
      </div>

      {isLoading ? (
        <LoadingState message="Analyzing spending patterns..." />
      ) : isError ? (
        <ErrorState message="Could not load spending intelligence." onRetry={() => refetch()} />
      ) : !data || !data.has_sufficient_data ? (
        <EmptyState
          icon={BrainCircuit}
          title="Insufficient spending history"
          description={
            data?.insufficient_data_reason ||
            'Add more purchases to unlock statistical insights and anomaly detection.'
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Anomalies */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                <h3 className="text-base font-semibold text-slate-900">
                  Detected Spending Anomalies ({data.anomalies.length})
                </h3>
              </div>
            </div>
            <p className="text-xs text-slate-500">{data.disclaimer}</p>

            {data.anomalies.length === 0 ? (
              <p className="text-sm text-slate-500">
                No unusual spending deviations detected against your historical baselines.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.anomalies.map((a, idx) => (
                  <div
                    key={`${a.anomaly_type}-${a.purchase_id ?? idx}-${a.currency}`}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <SeverityBadge severity={a.severity} />
                        <span className="text-xs font-medium text-slate-500 capitalize">
                          {a.anomaly_type.replace(/_/g, ' ')}
                        </span>
                        {a.purchase_date && (
                          <span className="text-xs text-slate-400">· {a.purchase_date}</span>
                        )}
                      </div>
                      <p className="text-sm text-slate-800">{a.explanation}</p>
                      {a.purchase_id && (
                        <Link
                          to={`/purchases?purchaseId=${a.purchase_id}`}
                          className="inline-block text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                        >
                          View Purchase →
                        </Link>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold text-slate-900">
                        {a.currency} {a.observed_amount}
                      </p>
                      <p className="text-xs text-slate-500">
                        Baseline: {a.currency} {a.baseline_amount} ({a.deviation_ratio}x)
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Insights Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.insights.map((ins, idx) => (
              <div
                key={`${ins.insight_type}-${ins.currency}-${idx}`}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    {ins.currency}
                  </span>
                  <TrendingUp className="h-4 w-4 text-emerald-600" />
                </div>
                <h4 className="text-sm font-semibold text-slate-900">{ins.title}</h4>
                <p className="text-xs text-slate-600 leading-relaxed">{ins.summary}</p>
              </div>
            ))}
          </div>

          {/* Month-over-Month & Recurring */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
              <h3 className="text-base font-semibold text-slate-900">Category Changes (MoM)</h3>
              {data.category_changes.length === 0 ? (
                <p className="text-xs text-slate-500">No category comparison data available.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-sm">
                  {data.category_changes.slice(0, 8).map((cc) => (
                    <div
                      key={`${cc.category_name}-${cc.currency}`}
                      className="py-2.5 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: cc.color }}
                        />
                        <span className="font-medium text-slate-800">{cc.category_name}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-semibold text-slate-900">
                          {cc.currency} {cc.current_month_total}
                        </span>
                        <span className="ml-2 text-xs text-slate-500">
                          (prev: {cc.previous_month_total})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Repeat className="h-4 w-4 text-indigo-600" />
                <h3 className="text-base font-semibold text-slate-900">Recurring Spending Patterns</h3>
              </div>
              {data.recurring_patterns.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No recurring merchant patterns detected yet (requires 3+ periodic purchases).
                </p>
              ) : (
                <div className="divide-y divide-slate-100 text-sm">
                  {data.recurring_patterns.map((rp) => (
                    <div
                      key={`${rp.merchant_name}-${rp.currency}`}
                      className="py-2.5 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-medium text-slate-900">{rp.merchant_name}</p>
                        <p className="text-xs text-slate-500">
                          {rp.occurrence_count}× · every ~{rp.average_interval_days} days
                        </p>
                      </div>
                      <span className="font-semibold text-slate-900">
                        ~{rp.currency} {rp.average_amount}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Highest Transactions */}
          {data.highest_transactions.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
              <h3 className="text-base font-semibold text-slate-900">Highest Transactions</h3>
              <div className="divide-y divide-slate-100 text-sm">
                {data.highest_transactions.map((p) => (
                  <Link
                    key={p.id}
                    to={`/purchases?purchaseId=${p.id}`}
                    className="py-2.5 flex items-center justify-between hover:bg-slate-50 rounded-lg px-1 transition-colors"
                  >
                    <div>
                      <p className="font-medium text-slate-900">{p.merchant_name}</p>
                      <p className="text-xs text-slate-500">
                        {p.purchase_date} · {p.category?.name || 'Uncategorized'}
                      </p>
                    </div>
                    <span className="font-semibold text-slate-900">
                      {p.currency} {p.total}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
