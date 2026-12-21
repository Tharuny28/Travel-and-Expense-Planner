import { Plus, Receipt, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatCents,
  formatDateRange,
  formatShortDate,
  formatTripStatusLabel,
  getTripDays,
} from '../lib/format.ts';
import type { CategoryDTO, ExpenseDTO, TripDTO, TripStatus } from '../types/planner.ts';
import { TripCoverImage } from './TripCoverImage.tsx';

interface DashboardOverviewProps {
  trips: TripDTO[];
  expenses: ExpenseDTO[];
  categories: CategoryDTO[];
  loading: boolean;
  onSelectTrip: (tripId: string) => void;
  onOpenNewTrip: () => void;
  onOpenExpenseModal: (defaultTripId?: string) => void;
  onDeleteExpense: (expenseId: string) => Promise<void>;
  onViewAllExpenses: () => void;
}

type StatusFilter = 'ALL' | TripStatus;

export function DashboardOverview({
  trips,
  expenses,
  categories,
  loading,
  onSelectTrip,
  onOpenNewTrip,
  onOpenExpenseModal,
  onDeleteExpense,
  onViewAllExpenses,
}: DashboardOverviewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const totals = useMemo(() => {
    const budgetCents = trips.reduce((acc, t) => acc + t.budgetCents, 0);
    const spentCents = trips.reduce((acc, t) => acc + t.spentCents, 0);
    const remainingCents = budgetCents - spentCents;
    const activeCount = trips.filter((t) => t.status === 'ACTIVE' || t.status === 'UPCOMING').length;
    const utilizationPct = budgetCents > 0 ? Math.round((spentCents / budgetCents) * 100) : 0;
    return { budgetCents, spentCents, remainingCents, activeCount, utilizationPct };
  }, [trips]);

  const filteredTrips = useMemo(() => {
    if (statusFilter === 'ALL') return trips;
    return trips.filter((t) => t.status === statusFilter);
  }, [trips, statusFilter]);

  const categoryBreakdown = useMemo(() => {
    const byId = new Map<string, { name: string; colorHex: string; totalCents: number; count: number }>();
    for (const cat of categories) {
      byId.set(cat.id, { name: cat.name, colorHex: cat.colorHex, totalCents: 0, count: 0 });
    }
    for (const exp of expenses) {
      const entry = byId.get(exp.categoryId) ?? {
        name: exp.categoryName || 'Other',
        colorHex: exp.categoryColor || '#64748B',
        totalCents: 0,
        count: 0,
      };
      entry.totalCents += exp.amountCents;
      entry.count += 1;
      byId.set(exp.categoryId, entry);
    }
    const grandTotal = Array.from(byId.values()).reduce((s, item) => s + item.totalCents, 0);
    return Array.from(byId.values())
      .filter((item) => item.totalCents > 0)
      .sort((a, b) => b.totalCents - a.totalCents)
      .map((item) => ({
        ...item,
        sharePct: grandTotal > 0 ? Math.round((item.totalCents / grandTotal) * 100) : 0,
      }));
  }, [categories, expenses]);

  const recentExpenses = useMemo(() => expenses.slice(0, 7), [expenses]);

  const handleDelete = async (expenseId: string) => {
    setDeletingId(expenseId);
    try {
      await onDeleteExpense(expenseId);
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-8" aria-busy="true" aria-label="Loading dashboard">
        <div className="h-9 w-64 bg-slate-200 rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Workspace / Overview</p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Travel &amp; Expense Ledger
          </h1>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onOpenExpenseModal(trips[0]?.id)}
            disabled={trips.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Receipt className="w-4 h-4 text-teal-700" />
            <span>Log Expense</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <section aria-label="Portfolio financial summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Planned Budget</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatCents(totals.budgetCents, 'USD')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across {trips.length} {trips.length === 1 ? 'trip' : 'trips'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Cumulative Spend</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatCents(totals.spentCents, 'USD')}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {totals.utilizationPct}% of allocated budget
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Remaining Allocation</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              totals.remainingCents < 0 ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            {formatCents(totals.remainingCents, 'USD')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totals.remainingCents < 0 ? 'Over budget threshold' : 'Within planned budget'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Logged Receipts</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {expenses.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {totals.activeCount} active or upcoming {totals.activeCount === 1 ? 'trip' : 'trips'}
          </p>
        </div>
      </section>

      {/* Trips Showcase Grid */}
      <section aria-labelledby="trips-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 id="trips-heading" className="font-display text-lg font-semibold text-slate-900">
            Itineraries &amp; Budgets
          </h2>

          <div
            role="tablist"
            aria-label="Filter trips by status"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
          >
            {(
              [
                { id: 'ALL', label: 'All' },
                { id: 'ACTIVE', label: 'In Progress' },
                { id: 'UPCOMING', label: 'Scheduled' },
                { id: 'COMPLETED', label: 'Settled' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {trips.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <h3 className="font-display text-base font-semibold text-slate-900">No trips planned yet</h3>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              Create your first trip itinerary with a target budget to start logging flights, lodging, and daily expenses.
            </p>
            <button
              type="button"
              onClick={onOpenNewTrip}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Trip</span>
            </button>
          </div>
        ) : filteredTrips.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
            <p className="text-sm text-slate-600">No trips match the selected status filter.</p>
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className="mt-3 text-xs font-medium text-teal-700 hover:text-teal-800 underline cursor-pointer"
            >
              Show all trips
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredTrips.map((trip) => {
              const ratio =
                trip.budgetCents > 0
                  ? Math.min(100, Math.round((trip.spentCents / trip.budgetCents) * 100))
                  : 0;
              const isOver = trip.spentCents > trip.budgetCents;
              const days = getTripDays(trip.startDate, trip.endDate);

              return (
                <article
                  key={trip.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectTrip(trip.id)}
                    className="text-left focus-visible:outline-2 focus-visible:outline-teal-700 cursor-pointer"
                  >
                    <TripCoverImage
                      src={trip.coverImage}
                      title={trip.title}
                      destination={trip.destination}
                      className="aspect-video w-full"
                    />
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="truncate">{trip.destination}</span>
                        <span aria-hidden="true">·</span>
                        <span className="whitespace-nowrap">{days}d</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`whitespace-nowrap font-medium ${
                            trip.status === 'ACTIVE'
                              ? 'text-teal-700'
                              : trip.status === 'COMPLETED'
                              ? 'text-slate-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {formatTripStatusLabel(trip.status)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectTrip(trip.id)}
                        className="mt-1.5 text-left font-display text-base font-semibold text-slate-900 hover:text-teal-800 transition-colors line-clamp-1 cursor-pointer"
                      >
                        {trip.title}
                      </button>

                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        {formatDateRange(trip.startDate, trip.endDate)}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold tabular-nums text-slate-900">
                          {formatCents(trip.spentCents, trip.currency)}
                          <span className="font-sans font-normal text-slate-500">
                            {' '}
                            / {formatCents(trip.budgetCents, trip.currency)}
                          </span>
                        </span>
                        <span
                          className={`font-mono tabular-nums font-medium ${
                            isOver ? 'text-red-600' : 'text-slate-600'
                          }`}
                        >
                          {trip.budgetCents > 0
                            ? `${Math.round((trip.spentCents / trip.budgetCents) * 100)}%`
                            : '0%'}
                        </span>
                      </div>

                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            isOver ? 'bg-red-600' : ratio >= 85 ? 'bg-amber-600' : 'bg-teal-700'
                          }`}
                          style={{ width: `${ratio}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs text-slate-500 tabular-nums">
                          {trip.expenseCount} {trip.expenseCount === 1 ? 'expense' : 'expenses'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenExpenseModal(trip.id)}
                          className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
                        >
                          + Add expense
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom Split: Category Breakdown + Recent Expense Ledger */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Category Spend Breakdown */}
        <section
          aria-labelledby="category-breakdown-heading"
          className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5"
        >
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <h2 id="category-breakdown-heading" className="font-display text-base font-semibold text-slate-900">
              Spend by Category
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {categoryBreakdown.length} active
            </span>
          </div>

          {categoryBreakdown.length === 0 ? (
            <p className="py-8 text-sm text-slate-500 text-center">
              Log your first expense to see category allocation.
            </p>
          ) : (
            <ul className="mt-4 space-y-4">
              {categoryBreakdown.map((item) => (
                <li key={item.name} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-slate-800 truncate">{item.name}</span>
                    <span className="font-mono text-xs font-medium tabular-nums text-slate-700 shrink-0">
                      {formatCents(item.totalCents, 'USD')} · {item.sharePct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${item.sharePct}%`,
                        backgroundColor: item.colorHex,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Expenses Ledger */}
        <section
          aria-labelledby="recent-expenses-heading"
          className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h2 id="recent-expenses-heading" className="font-display text-base font-semibold text-slate-900">
              Recent Expenses
            </h2>
            <button
              type="button"
              onClick={onViewAllExpenses}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
            >
              View full ledger
            </button>
          </div>

          {recentExpenses.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-500">No expenses logged yet.</p>
              {trips.length > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenExpenseModal(trips[0].id)}
                  className="mt-3 text-xs font-medium text-teal-700 hover:text-teal-800 underline cursor-pointer"
                >
                  Log First Expense
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Merchant &amp; Trip</th>
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4 w-12" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentExpenses.map((expense) => (
                    <tr key={expense.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                        {formatShortDate(expense.incurredAt)}
                      </td>
                      <td className="py-2.5 px-4 min-w-0">
                        <p className="font-medium text-slate-900 truncate max-w-[260px]">
                          {expense.merchant}
                        </p>
                        <p className="text-xs text-slate-500 truncate max-w-[260px]">
                          {expense.tripTitle}
                        </p>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {expense.categoryName}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-sm font-medium tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCents(expense.amountCents, expense.currency)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(expense.id)}
                          disabled={deletingId === expense.id}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors cursor-pointer"
                          aria-label={`Delete expense ${expense.merchant}`}
                          title="Delete expense"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
