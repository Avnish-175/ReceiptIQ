import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CreditCard, Receipt, Search as SearchIcon, XCircle } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { searchService } from '../services/searchService';

export function SearchPage() {
  const navigate = useNavigate();
  const [queryInput, setQueryInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [resultType, setResultType] = useState<'all' | 'purchases' | 'receipts'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [currency, setCurrency] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(queryInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [queryInput]);

  const hasFilters = Boolean(dateFrom || dateTo || minAmount || maxAmount || currency);
  const canSearch = debouncedQuery.length > 0 || hasFilters;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [
      'search',
      debouncedQuery,
      resultType,
      dateFrom,
      dateTo,
      minAmount,
      maxAmount,
      currency,
      page,
    ],
    queryFn: () =>
      searchService.search({
        q: debouncedQuery || undefined,
        type: resultType,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        min_amount: minAmount || undefined,
        max_amount: maxAmount || undefined,
        currency: currency || undefined,
        page,
        page_size: 20,
      }),
    enabled: canSearch,
  });

  const clearFilters = () => {
    setQueryInput('');
    setDebouncedQuery('');
    setResultType('all');
    setDateFrom('');
    setDateTo('');
    setMinAmount('');
    setMaxAmount('');
    setCurrency('');
    setPage(1);
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Global Search</h2>
          <p className="text-sm text-slate-500">
            Search across merchants, line items, invoices, categories, notes, and OCR text.
          </p>
        </div>
        {(canSearch || resultType !== 'all') && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <XCircle className="h-4 w-4 text-slate-400" />
            Clear Filters
          </button>
        )}
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <SearchIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search merchant, item, invoice number, notes, or OCR text..."
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="flex gap-1.5">
            {(['all', 'purchases', 'receipts'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setResultType(t);
                  setPage(1);
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold capitalize transition-colors ${
                  resultType === t
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Date from"
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            aria-label="Date to"
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <input
            type="number"
            min={0}
            step="0.01"
            placeholder="Min amount"
            value={minAmount}
            onChange={(e) => {
              setMinAmount(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <input
            type="number"
            min={0}
            step="0.01"
            placeholder="Max amount"
            value={maxAmount}
            onChange={(e) => {
              setMaxAmount(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <select
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
          >
            <option value="">All Currencies</option>
            <option value="INR">INR</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
          </select>
        </div>
      </div>

      {/* Results */}
      {!canSearch ? (
        <EmptyState
          icon={SearchIcon}
          title="Start searching your records"
          description="Enter a keyword or apply date, amount, or currency filters to search receipts and purchases."
        />
      ) : isLoading ? (
        <LoadingState message="Searching records..." />
      ) : isError ? (
        <ErrorState message="Search failed. Check your filter ranges and try again." onRetry={() => refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={SearchIcon}
          title="No matching records"
          description="Try broadening your search terms or clearing some filters."
          actionLabel="Clear Filters"
          onAction={clearFilters}
        />
      ) : (
        <div className="space-y-4">
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {data.items.map((item) => (
              <button
                key={`${item.result_type}-${item.id}`}
                type="button"
                onClick={() =>
                  navigate(
                    item.result_type === 'purchase'
                      ? `/purchases?purchaseId=${item.id}`
                      : `/receipts?receiptId=${item.id}`
                  )
                }
                className="w-full text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 rounded-xl p-2 ${
                      item.result_type === 'purchase'
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-indigo-50 text-indigo-600'
                    }`}
                  >
                    {item.result_type === 'purchase' ? (
                      <CreditCard className="h-4 w-4" />
                    ) : (
                      <Receipt className="h-4 w-4" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-600">
                        {item.result_type}
                      </span>
                      {item.category_name && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: item.category_color || '#64748b' }}
                          />
                          {item.category_name}
                        </span>
                      )}
                      {item.processing_status && (
                        <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700">
                          {item.processing_status}
                          {item.review_status ? ` · ${item.review_status}` : ''}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {item.relevant_date || 'No date'}
                      {item.match_context ? ` · ${item.match_context}` : ''}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {item.amount !== null && item.currency
                      ? `${item.currency} ${item.amount}`
                      : '—'}
                  </p>
                </div>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Page {page} of {totalPages} ({data.total} results)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
