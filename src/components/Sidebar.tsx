import { LogOut, PlusCircle, UserCheck, X } from 'lucide-react';
import { formatCompactCents, formatTripStatusLabel } from '../lib/format.ts';
import type { PublicUser, TripDTO } from '../types/planner.ts';
import type { ActiveSection } from './TopBar.tsx';

interface SidebarProps {
  user: PublicUser | null;
  trips: TripDTO[];
  selectedTripId: string | null;
  activeSection: ActiveSection;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectTrip: (tripId: string) => void;
  onNavigate: (section: ActiveSection) => void;
  onOpenExpenseModal: (defaultTripId?: string) => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  user,
  trips,
  selectedTripId,
  activeSection,
  mobileOpen,
  onCloseMobile,
  onSelectTrip,
  onNavigate,
  onOpenExpenseModal,
  onOpenAuthModal,
  onSignOut,
}: SidebarProps) {
  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between lg:hidden">
        <span className="font-display font-semibold text-sm text-slate-900">Workspace</span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Action Bar */}
      <div className="p-4 border-b border-slate-200">
        <button
          type="button"
          onClick={() => {
            onOpenExpenseModal(selectedTripId ?? trips[0]?.id);
            onCloseMobile();
          }}
          disabled={trips.length === 0}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <PlusCircle className="w-4 h-4 text-teal-700" />
          <span>Log Expense</span>
        </button>
      </div>

      {/* Mobile Nav Links */}
      <div className="md:hidden px-3 py-3 border-b border-slate-200 space-y-1">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'trips', label: 'Trips' },
            { id: 'expenses', label: 'Expenses' },
            { id: 'schema', label: 'Architecture' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onNavigate(item.id);
              onCloseMobile();
            }}
            className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeSection === item.id
                ? 'bg-teal-50 text-teal-800'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Trips Quick Switcher */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="px-2 mb-2 flex items-center justify-between">
          <h2 className="text-xs font-semibold text-slate-500 tracking-wide">Active &amp; Planned Trips</h2>
          <span className="text-xs font-mono tabular-nums text-slate-400">{trips.length}</span>
        </div>

        {trips.length === 0 ? (
          <p className="px-2 py-4 text-xs text-slate-500 leading-relaxed">
            No trips created yet. Use New Trip to plan your first itinerary and budget.
          </p>
        ) : (
          <ul className="space-y-1">
            {trips.map((trip) => {
              const isSelected = selectedTripId === trip.id && activeSection === 'trips';
              const ratio = trip.budgetCents > 0 ? Math.min(100, Math.round((trip.spentCents / trip.budgetCents) * 100)) : 0;
              const isOver = trip.spentCents > trip.budgetCents;

              return (
                <li key={trip.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTrip(trip.id);
                      onCloseMobile();
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-100 text-slate-900'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">{trip.title}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">{formatTripStatusLabel(trip.status)}</span>
                      <span className="font-mono tabular-nums shrink-0">
                        {formatCompactCents(trip.spentCents, trip.currency)} / {formatCompactCents(trip.budgetCents, trip.currency)}
                      </span>
                    </div>
                    <div className="mt-2 h-1 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          isOver ? 'bg-red-600' : ratio >= 85 ? 'bg-amber-600' : 'bg-teal-700'
                        }`}
                        style={{ width: `${ratio}%` }}
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Account Footer */}
      <div className="p-4 border-t border-slate-200 bg-slate-50/70">
        {user ? (
          <div className="space-y-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">{user.name}</p>
              <p className="text-xs text-slate-500 truncate">
                {user.email} {user.isDemo ? '· Demo Workspace' : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Switch Account</span>
              </button>
              {!user.isDemo && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center justify-center p-1.5 text-slate-500 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="w-full px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            Sign In to Workspace
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
