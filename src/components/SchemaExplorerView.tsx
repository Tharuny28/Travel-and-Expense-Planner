import { Check, Copy, Download, RotateCcw } from 'lucide-react';
import { useState } from 'react';

interface SchemaExplorerViewProps {
  tripCount: number;
  expenseCount: number;
  categoryCount: number;
  onExportJson: () => void;
  onResetDemoData: () => Promise<void>;
}

const MODEL_TYPES_SNIPPET = `export interface PublicUser {
  id: string;
  email: string;
  name: string;
  isDemo: boolean;
  createdAt: string;
}

export interface TripDTO {
  id: string;
  userId: string;
  title: string;
  destination: string;
  startDate: string;      // YYYY-MM-DD
  endDate: string;        // YYYY-MM-DD
  budgetCents: number;    // Integer precision
  currency: SupportedCurrency;
  status: TripStatus;
  spentCents: number;     // Computed rollup
  expenseCount: number;
}

export interface CategoryDTO {
  id: string;
  userId: string;
  name: string;
  colorHex: string;
  isDefault: boolean;
}

export interface ExpenseDTO {
  id: string;
  userId: string;
  tripId: string;         // Linked to Trip.id
  categoryId: string;     // Linked to Category.id
  merchant: string;
  amountCents: number;    // Integer precision
  currency: SupportedCurrency;
  incurredAt: string;
  paymentMethod: string;
}`;

const MODULES = [
  { path: 'src/App.tsx', role: 'Root React state, navigation, and modal orchestration' },
  { path: 'src/lib/api.ts', role: 'Client-side localStorage store with validation and CRUD methods' },
  { path: 'src/lib/format.ts', role: 'Currency, date range, duration, and status formatters' },
  { path: 'src/types/planner.ts', role: 'Shared TypeScript interfaces and payload DTOs' },
  { path: 'src/components/DashboardOverview.tsx', role: 'KPI strip, trip cards, category breakdown, recent ledger' },
  { path: 'src/components/TripDetailView.tsx', role: 'Trip hero view, daily burn math, searchable trip ledger' },
  { path: 'src/components/ExpensesLedgerView.tsx', role: 'Filterable global ledger with CSV export' },
  { path: 'src/components/TripModal.tsx', role: 'Create and edit trips with inline field validation' },
  { path: 'src/components/ExpenseFormModal.tsx', role: 'Log expenses and create custom categories inline' },
];

export function SchemaExplorerView({
  tripCount,
  expenseCount,
  categoryCount,
  onExportJson,
  onResetDemoData,
}: SchemaExplorerViewProps) {
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(MODEL_TYPES_SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await onResetDemoData();
      setConfirmReset(false);
      setResetDone(true);
      setTimeout(() => setResetDone(false), 2500);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Workspace / Architecture</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            React + Vite Client Architecture
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-3xl">
            Runs 100% in the browser using React 19, TypeScript, Vite, Tailwind CSS, and persistent localStorage records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON Backup</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{resetDone ? 'Demo Data Restored' : 'Reset Demo Data'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
              <span className="text-xs text-amber-900 font-medium">Reset sample workspace?</span>
              <button
                type="button"
                onClick={handleReset}
                disabled={resetting}
                className="px-2 py-1 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded cursor-pointer disabled:opacity-50"
              >
                {resetting ? 'Resetting...' : 'Confirm'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Live Local Record Summary */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-teal-700">Runtime</p>
          <h2 className="mt-1 font-display text-base font-semibold text-slate-900">React 19 + Vite</h2>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            Pure frontend bundle served directly by Vite with zero backend server required.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-teal-700">Stored Trips</p>
          <h2 className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {tripCount}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Persisted locally in your browser with computed spend rollups.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-teal-700">Stored Categories</p>
          <h2 className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {categoryCount}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Scoped per workspace profile with unique names and color markers.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-teal-700">Stored Expenses</p>
          <h2 className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {expenseCount}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Saved in integer cents to prevent floating-point rounding drift.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* TypeScript Data Models Panel */}
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Data Models (src/types/planner.ts)
            </h2>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="p-5 text-xs font-mono text-slate-800 bg-slate-50/70 overflow-x-auto leading-relaxed">
            <code>{MODEL_TYPES_SNIPPET}</code>
          </pre>
        </section>

        {/* Project Modules Panel */}
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Project Structure &amp; Modules
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {MODULES.map((mod) => (
              <div key={mod.path} className="px-5 py-3 space-y-1">
                <p className="font-mono text-xs font-medium text-teal-800">{mod.path}</p>
                <p className="text-xs text-slate-600">{mod.role}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
