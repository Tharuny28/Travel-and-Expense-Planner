import { ArrowLeft, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatCents,
  formatDateRange,
  formatShortDate,
  formatTripStatusLabel,
  getTripDays,
} from '../lib/format.ts';
import type { CategoryDTO, ExpenseDTO, TripDTO } from '../types/planner.ts';
import { TripCoverImage } from './TripCoverImage.tsx';

interface TripDetailViewProps {
  trips: TripDTO[];
  selectedTrip: TripDTO | null;
  expenses: ExpenseDTO[];
  categories: CategoryDTO[];
  onBackToOverview: () => void;
  onSelectTrip: (tripId: string) => void;
  onEditTrip: (trip: TripDTO) => void;
  onDeleteTrip: (tripId: string) => Promise<void>;
  onOpenExpenseModal: (tripId: string) => void;
  onDeleteExpense: (expenseId: string) => Promise<void>;
  onOpenNewTrip: () => void;
}

export function TripDetailView({
  trips,
  selectedTrip,
  expenses,
  categories,
  onBackToOverview,
  onSelectTrip,
  onEditTrip,
  onDeleteTrip,
  onOpenExpenseModal,
  onDeleteExpense,
  onOpenNewTrip,
}: TripDetailViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [confirmDeleteTrip, setConfirmDeleteTrip] = useState(false);
  const [deletingTrip, setDeletingTrip] = useState(false);

  const tripExpenses = useMemo(() => {
    if (!selectedTrip) return [];
    const term = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (e.tripId !== selectedTrip.id) return false;
      if (categoryFilter !== 'ALL' && e.categoryId !== categoryFilter) return false;
      if (term) {
        const hay = `${e.merchant} ${e.description} ${e.paymentMethod} ${e.categoryName}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [expenses, selectedTrip, search, categoryFilter]);

  const categoryTotals = useMemo(() => {
    if (!selectedTrip) return [];
    const map = new Map<string, { id: string; name: string; colorHex: string; cents: number }>();
    for (const exp of expenses) {
      if (exp.tripId !== selectedTrip.id) continue;
      const existing = map.get(exp.categoryId) ?? {
        id: exp.categoryId,
        name: exp.categoryName || 'Other',
        colorHex: exp.categoryColor || '#64748B',
        cents: 0,
      };
      existing.cents += exp.amountCents;
      map.set(exp.categoryId, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.cents - a.cents);
  }, [expenses, selectedTrip]);

  if (!selectedTrip) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h2 className="font-display text-lg font-semibold text-slate-900">No trip selected</h2>
        <p className="mt-1 text-sm text-slate-500">
          Choose an existing trip from the sidebar or create a new itinerary to track expenses.
        </p>
        <button
          type="button"
          onClick={onOpenNewTrip}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Trip</span>
        </button>
      </div>
    );
  }

  const days = getTripDays(selectedTrip.startDate, selectedTrip.endDate);
  const dailyBurnCents = Math.round(selectedTrip.spentCents / days);
  const remainingCents = selectedTrip.budgetCents - selectedTrip.spentCents;
  const utilization =
    selectedTrip.budgetCents > 0
      ? Math.min(100, Math.round((selectedTrip.spentCents / selectedTrip.budgetCents) * 100))
      : 0;
  const isOver = selectedTrip.spentCents > selectedTrip.budgetCents;

  const handleConfirmDeleteTrip = async () => {
    setDeletingTrip(true);
    try {
      await onDeleteTrip(selectedTrip.id);
      setConfirmDeleteTrip(false);
    } finally {
      setDeletingTrip(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Breadcrumb & Trip Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToOverview}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Overview</span>
          </button>
          <span className="text-slate-300" aria-hidden="true">/</span>
          <label htmlFor="trip-switcher" className="sr-only">
            Switch active trip
          </label>
          <select
            id="trip-switcher"
            value={selectedTrip.id}
            onChange={(e) => onSelectTrip(e.target.value)}
            className="text-sm font-medium text-slate-900 bg-white border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-teal-700 max-w-xs truncate"
          >
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onEditTrip(selectedTrip)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit Trip</span>
          </button>

          {!confirmDeleteTrip ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteTrip(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white border border-slate-200 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1">
              <span className="text-xs text-red-800 font-medium">Confirm delete?</span>
              <button
                type="button"
                onClick={handleConfirmDeleteTrip}
                disabled={deletingTrip}
                className="px-2 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer disabled:opacity-50"
              >
                {deletingTrip ? 'Deleting...' : 'Yes'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteTrip(false)}
                className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onOpenExpenseModal(selectedTrip.id)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Log Expense</span>
          </button>
        </div>
      </div>

      {/* Trip Hero Card (2-col balanced split) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 min-h-[220px]">
          <TripCoverImage
            src={selectedTrip.coverImage}
            title={selectedTrip.title}
            destination={selectedTrip.destination}
            className="w-full h-full min-h-[220px]"
          />
        </div>

        <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{selectedTrip.destination}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatDateRange(selectedTrip.startDate, selectedTrip.endDate)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{days} {days === 1 ? 'day' : 'days'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-teal-700">{formatTripStatusLabel(selectedTrip.status)}</span>
            </div>

            <h1 className="mt-2 font-display text-2xl font-bold text-slate-900 text-balance">
              {selectedTrip.title}
            </h1>

            {selectedTrip.notes && (
              <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-2xl">
                {selectedTrip.notes}
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-slate-500">Budget</p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900">
                  {formatCents(selectedTrip.budgetCents, selectedTrip.currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Spent</p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900">
                  {formatCents(selectedTrip.spentCents, selectedTrip.currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Remaining</p>
                <p
                  className={`mt-0.5 font-mono text-base font-semibold tabular-nums ${
                    remainingCents < 0 ? 'text-red-600' : 'text-emerald-700'
                  }`}
                >
                  {formatCents(remainingCents, selectedTrip.currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Daily Avg</p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900">
                  {formatCents(dailyBurnCents, selectedTrip.currency)}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-500 tabular-nums">
                <span>Budget utilization</span>
                <span className={isOver ? 'text-red-600 font-medium' : ''}>
                  {selectedTrip.budgetCents > 0
                    ? `${Math.round((selectedTrip.spentCents / selectedTrip.budgetCents) * 100)}%`
                    : '0%'}
                </span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    isOver ? 'bg-red-600' : utilization >= 85 ? 'bg-amber-600' : 'bg-teal-700'
                  }`}
                  style={{ width: `${utilization}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Category Summary Row */}
      {categoryTotals.length > 0 && (
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {categoryTotals.map((cat) => (
            <div key={cat.id} className="bg-white border border-slate-200 rounded-lg p-3.5">
              <div className="flex items-center gap-2">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: cat.colorHex }}
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-slate-600 truncate">{cat.name}</span>
              </div>
              <p className="mt-1.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                {formatCents(cat.cents, selectedTrip.currency)}
              </p>
            </div>
          ))}
        </section>
      )}

      {/* Trip Expenses Ledger */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Trip Expenses ({tripExpenses.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search merchant..."
                aria-label="Search trip expenses"
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700 w-44"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              <option value="ALL">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {tripExpenses.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600">
              {search || categoryFilter !== 'ALL'
                ? 'No expenses match your current filter.'
                : 'No expenses logged for this trip yet.'}
            </p>
            <button
              type="button"
              onClick={() => onOpenExpenseModal(selectedTrip.id)}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log First Expense</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Merchant</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Payment Method</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4 w-12" aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tripExpenses.map((expense) => (
                  <tr key={expense.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                      {formatShortDate(expense.incurredAt)}
                    </td>
                    <td className="py-2.5 px-4 min-w-0">
                      <p className="font-medium text-slate-900">{expense.merchant}</p>
                      {expense.description && (
                        <p className="text-xs text-slate-500 truncate max-w-md">{expense.description}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {expense.categoryName}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {expense.paymentMethod}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-sm font-medium tabular-nums text-slate-900 whitespace-nowrap">
                      {formatCents(expense.amountCents, expense.currency)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(expense.id)}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        aria-label={`Delete ${expense.merchant}`}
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
  );
}
