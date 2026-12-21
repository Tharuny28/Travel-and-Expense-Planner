import { X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '../lib/api.ts';
import type {
  CreateTripPayload,
  SupportedCurrency,
  TripDTO,
  TripStatus,
} from '../types/planner.ts';

interface TripModalProps {
  open: boolean;
  editingTrip: TripDTO | null;
  onClose: () => void;
  onSubmit: (payload: CreateTripPayload, editingTripId?: string) => Promise<void>;
}

const COVER_PRESETS: Array<{ label: string; value: string }> = [
  { label: 'No Cover Image', value: '' },
  { label: 'Tokyo Skyline', value: '/src/assets/images/trip_tokyo_autumn_1797595897782.jpg' },
  { label: 'Zurich Alpine', value: '/src/assets/images/trip_zurich_summit_1797595899125.jpg' },
  { label: 'Lisbon Coast', value: '/src/assets/images/trip_lisbon_coast_1797595897173.jpg' },
];

export function TripModal({ open, editingTrip, onClose, onSubmit }: TripModalProps) {
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [currency, setCurrency] = useState<SupportedCurrency>('USD');
  const [status, setStatus] = useState<TripStatus>('UPCOMING');
  const [coverImage, setCoverImage] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrorBanner(null);
    setFieldErrors({});
    if (editingTrip) {
      setTitle(editingTrip.title);
      setDestination(editingTrip.destination);
      setStartDate(editingTrip.startDate);
      setEndDate(editingTrip.endDate);
      setBudgetAmount((editingTrip.budgetCents / 100).toFixed(2));
      setCurrency(editingTrip.currency);
      setStatus(editingTrip.status);
      setCoverImage(editingTrip.coverImage ?? '');
      setNotes(editingTrip.notes ?? '');
    } else {
      const today = new Date().toISOString().slice(0, 10);
      const nextWeek = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
      setTitle('');
      setDestination('');
      setStartDate(today);
      setEndDate(nextWeek);
      setBudgetAmount('2500');
      setCurrency('USD');
      setStatus('UPCOMING');
      setCoverImage('');
      setNotes('');
    }
  }, [open, editingTrip]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    const localErrors: Record<string, string> = {};

    if (title.trim().length < 2) localErrors.title = 'Enter a trip title (min 2 characters).';
    if (destination.trim().length < 2) localErrors.destination = 'Enter a destination city or region.';
    if (!startDate) localErrors.startDate = 'Start date is required.';
    if (!endDate) localErrors.endDate = 'End date is required.';
    if (startDate && endDate && endDate < startDate) {
      localErrors.endDate = 'End date cannot be earlier than start date.';
    }
    const parsedBudget = Number(budgetAmount);
    if (!Number.isFinite(parsedBudget) || parsedBudget <= 0) {
      localErrors.budgetAmount = 'Enter a positive budget amount.';
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await onSubmit(
        {
          title: title.trim(),
          destination: destination.trim(),
          startDate,
          endDate,
          budgetAmount: parsedBudget,
          currency,
          status,
          coverImage: coverImage || null,
          notes: notes.trim(),
        },
        editingTrip?.id
      );
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorBanner(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setErrorBanner('Could not save trip. Please try again.');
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
      aria-labelledby="trip-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-lg">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="trip-modal-title" className="font-display text-lg font-semibold text-slate-900">
            {editingTrip ? 'Edit Trip Details' : 'Plan New Trip'}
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
            <label htmlFor="trip-title" className="block text-xs font-medium text-slate-700 mb-1">
              Trip Title
            </label>
            <input
              id="trip-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Tokyo & Kyoto Design Fieldwork"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
            {fieldErrors.title && <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>}
          </div>

          <div>
            <label htmlFor="trip-destination" className="block text-xs font-medium text-slate-700 mb-1">
              Destination
            </label>
            <input
              id="trip-destination"
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g. Tokyo, Japan"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
            {fieldErrors.destination && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.destination}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="trip-start" className="block text-xs font-medium text-slate-700 mb-1">
                Start Date
              </label>
              <input
                id="trip-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
              {fieldErrors.startDate && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.startDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="trip-end" className="block text-xs font-medium text-slate-700 mb-1">
                End Date
              </label>
              <input
                id="trip-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
              {fieldErrors.endDate && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.endDate}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="trip-budget" className="block text-xs font-medium text-slate-700 mb-1">
                Target Budget
              </label>
              <input
                id="trip-budget"
                type="number"
                step="0.01"
                min="1"
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
              {fieldErrors.budgetAmount && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.budgetAmount}</p>
              )}
            </div>

            <div>
              <label htmlFor="trip-currency" className="block text-xs font-medium text-slate-700 mb-1">
                Currency
              </label>
              <select
                id="trip-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="JPY">JPY (¥)</option>
                <option value="CHF">CHF</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="trip-status" className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                id="trip-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TripStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                <option value="UPCOMING">Scheduled</option>
                <option value="ACTIVE">In Progress</option>
                <option value="COMPLETED">Settled</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>

            <div>
              <label htmlFor="trip-cover" className="block text-xs font-medium text-slate-700 mb-1">
                Cover Artwork
              </label>
              <select
                id="trip-cover"
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {COVER_PRESETS.map((preset) => (
                  <option key={preset.label} value={preset.value}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="trip-notes" className="block text-xs font-medium text-slate-700 mb-1">
              Itinerary Notes
            </label>
            <textarea
              id="trip-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Flight confirmations, lodging check-in details, or budget guidelines..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700 resize-none"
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
              {submitting ? 'Saving...' : editingTrip ? 'Save Changes' : 'Create Trip'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
