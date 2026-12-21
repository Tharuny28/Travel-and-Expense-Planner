import { Plus, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '../lib/api.ts';
import type {
  CategoryDTO,
  CreateCategoryPayload,
  CreateExpensePayload,
  SupportedCurrency,
  TripDTO,
} from '../types/planner.ts';

interface ExpenseFormModalProps {
  open: boolean;
  trips: TripDTO[];
  categories: CategoryDTO[];
  defaultTripId?: string;
  onClose: () => void;
  onSubmit: (payload: CreateExpensePayload) => Promise<void>;
  onCreateCategory: (payload: CreateCategoryPayload) => Promise<CategoryDTO>;
}

const PAYMENT_METHODS = [
  'Corporate Visa • 4821',
  'Personal Amex • 1004',
  'Debit / Bank Transfer',
  'Transit / Cash',
];

export function ExpenseFormModal({
  open,
  trips,
  categories,
  defaultTripId,
  onClose,
  onSubmit,
  onCreateCategory,
}: ExpenseFormModalProps) {
  const [tripId, setTripId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<SupportedCurrency>('USD');
  const [incurredAt, setIncurredAt] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);

  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('#0F766E');
  const [creatingCategory, setCreatingCategory] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrorBanner(null);
    setFieldErrors({});
    setShowNewCategory(false);
    setNewCategoryName('');

    const targetTrip = trips.find((t) => t.id === defaultTripId) ?? trips[0];
    setTripId(targetTrip?.id ?? '');
    setCurrency(targetTrip?.currency ?? 'USD');
    setCategoryId(categories[0]?.id ?? '');
    setMerchant('');
    setDescription('');
    setAmount('');
    setIncurredAt(new Date().toISOString().slice(0, 10));
    setPaymentMethod(PAYMENT_METHODS[0]);
  }, [open, defaultTripId, trips, categories]);

  if (!open) return null;

  const handleAddCategory = async () => {
    if (newCategoryName.trim().length < 2) {
      setFieldErrors((prev) => ({ ...prev, newCategoryName: 'Category name is too short.' }));
      return;
    }
    setCreatingCategory(true);
    setErrorBanner(null);
    try {
      const created = await onCreateCategory({
        name: newCategoryName.trim(),
        colorHex: newCategoryColor,
      });
      setCategoryId(created.id);
      setNewCategoryName('');
      setShowNewCategory(false);
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : 'Unable to create category.');
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    const localErrors: Record<string, string> = {};

    if (!tripId) localErrors.tripId = 'Select a trip.';
    if (!categoryId) localErrors.categoryId = 'Select a category.';
    if (merchant.trim().length < 2) localErrors.merchant = 'Enter merchant or expense title.';
    if (!incurredAt) localErrors.incurredAt = 'Select a date.';
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      localErrors.amount = 'Enter a valid amount greater than 0.';
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await onSubmit({
        tripId,
        categoryId,
        merchant: merchant.trim(),
        description: description.trim(),
        amount: parsedAmount,
        currency,
        incurredAt,
        paymentMethod,
      });
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorBanner(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setErrorBanner('Failed to log expense. Please retry.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-lg">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="expense-modal-title" className="font-display text-lg font-semibold text-slate-900">
            Log Travel Expense
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorBanner && (
            <div className="p-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {errorBanner}
            </div>
          )}

          <div>
            <label htmlFor="exp-trip" className="block text-xs font-medium text-slate-700 mb-1">
              Trip
            </label>
            <select
              id="exp-trip"
              value={tripId}
              onChange={(e) => {
                setTripId(e.target.value);
                const selected = trips.find((t) => t.id === e.target.value);
                if (selected) setCurrency(selected.currency);
              }}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.destination})
                </option>
              ))}
            </select>
            {fieldErrors.tripId && <p className="mt-1 text-xs text-red-600">{fieldErrors.tripId}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="exp-category" className="block text-xs font-medium text-slate-700">
                Category
              </label>
              <button
                type="button"
                onClick={() => setShowNewCategory((prev) => !prev)}
                className="text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
              >
                {showNewCategory ? 'Cancel new category' : '+ New category'}
              </button>
            </div>

            {showNewCategory ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Category name (e.g. Visa Fees)"
                  className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
                <input
                  type="color"
                  value={newCategoryColor}
                  onChange={(e) => setNewCategoryColor(e.target.value)}
                  aria-label="Category color"
                  className="w-10 h-9 p-0.5 border border-slate-200 rounded-lg cursor-pointer"
                />
                <button
                  type="button"
                  onClick={handleAddCategory}
                  disabled={creatingCategory}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            ) : (
              <select
                id="exp-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            )}
            {fieldErrors.categoryId && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.categoryId}</p>
            )}
          </div>

          <div>
            <label htmlFor="exp-merchant" className="block text-xs font-medium text-slate-700 mb-1">
              Merchant / Expense Title
            </label>
            <input
              id="exp-merchant"
              type="text"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="e.g. Narita Express Rail or Bistro Marais"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
            {fieldErrors.merchant && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.merchant}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="exp-amount" className="block text-xs font-medium text-slate-700 mb-1">
                Amount
              </label>
              <input
                id="exp-amount"
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
              {fieldErrors.amount && <p className="mt-1 text-xs text-red-600">{fieldErrors.amount}</p>}
            </div>

            <div>
              <label htmlFor="exp-currency" className="block text-xs font-medium text-slate-700 mb-1">
                Currency
              </label>
              <select
                id="exp-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="JPY">JPY</option>
                <option value="CHF">CHF</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="exp-date" className="block text-xs font-medium text-slate-700 mb-1">
                Date Incurred
              </label>
              <input
                id="exp-date"
                type="date"
                value={incurredAt}
                onChange={(e) => setIncurredAt(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
              {fieldErrors.incurredAt && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.incurredAt}</p>
              )}
            </div>

            <div>
              <label htmlFor="exp-payment" className="block text-xs font-medium text-slate-700 mb-1">
                Payment Method
              </label>
              <select
                id="exp-payment"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="exp-desc" className="block text-xs font-medium text-slate-700 mb-1">
              Notes (Optional)
            </label>
            <input
              id="exp-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Receipt reference, attendees, or reimbursement note"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'Logging...' : 'Save Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
