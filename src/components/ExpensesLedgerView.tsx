import { Download, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatCents, formatShortDate } from '../lib/format.ts';
import type { CategoryDTO, ExpenseDTO, TripDTO } from '../types/planner.ts';

interface ExpensesLedgerViewProps {
  expenses: ExpenseDTO[];
  trips: TripDTO[];
  categories: CategoryDTO[];
  onOpenExpenseModal: (defaultTripId?: string) => void;
  onDeleteExpense: (expenseId: string) => Promise<void>;
}

export function ExpensesLedgerView({
  expenses,
  trips,
  categories,
  onOpenExpenseModal,
  onDeleteExpense,
}: ExpensesLedgerViewProps) {
  const [search, setSearch] = useState('');
  const [tripFilter, setTripFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((exp) => {
      if (tripFilter !== 'ALL' && exp.tripId !== tripFilter) return false;
      if (categoryFilter !== 'ALL' && exp.categoryId !== categoryFilter) return false;
      if (q) {
        const hay = `${exp.merchant} ${exp.description} ${exp.tripTitle} ${exp.categoryName} ${exp.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [expenses, tripFilter, categoryFilter, search]);

  const totalFilteredCents = useMemo(
    () => filtered.reduce((sum, exp) => sum + exp.amountCents, 0),
    [filtered]
  );

  const handleExportCsv = () => {
    const headers = ['Date', 'Merchant', 'Description', 'Trip', 'Category', 'Payment Method', 'Currency', 'Amount'];
    const rows = filtered.map((e) => [
      e.incurredAt,
      `"${e.merchant.replace(/"/g, '""')}"`,
      `"${e.description.replace(/"/g, '""')}"`,
      `"${(e.tripTitle || '').replace(/"/g, '""')}"`,
      `"${(e.categoryName || '').replace(/"/g, '""')}"`,
      `"${e.paymentMethod.replace(/"/g, '""')}"`,
      e.currency,
      (e.amountCents / 100).toFixed(2),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `wayfarer-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Workspace / Expenses</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Expense Ledger
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenExpenseModal(tripFilter !== 'ALL' ? tripFilter : trips[0]?.id)}
            disabled={trips.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Log Expense</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search merchant, notes, card..."
              aria-label="Search expenses"
              className="pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700 w-64"
            />
          </div>

          <select
            value={tripFilter}
            onChange={(e) => setTripFilter(e.target.value)}
            aria-label="Filter by trip"
            className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
          >
            <option value="ALL">All Trips</option>
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="text-sm text-slate-600 tabular-nums">
          <span>{filtered.length} entries</span>
          <span className="mx-2 text-slate-300">·</span>
          <span className="font-mono font-semibold text-slate-900">
            Total {formatCents(totalFilteredCents, 'USD')}
          </span>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600">No expense records match your filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Merchant &amp; Notes</th>
                  <th className="py-3 px-4">Trip</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 w-12" aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((expense) => (
                  <tr key={expense.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                      {formatShortDate(expense.incurredAt)}
                    </td>
                    <td className="py-2.5 px-4 min-w-0">
                      <p className="font-medium text-slate-900">{expense.merchant}</p>
                      {expense.description && (
                        <p className="text-xs text-slate-500 truncate max-w-xs">{expense.description}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {expense.tripTitle}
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
      </div>
    </div>
  );
}
