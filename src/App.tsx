import { useCallback, useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal.tsx';
import { DashboardOverview } from './components/DashboardOverview.tsx';
import { ExpenseFormModal } from './components/ExpenseFormModal.tsx';
import { ExpensesLedgerView } from './components/ExpensesLedgerView.tsx';
import { SchemaExplorerView } from './components/SchemaExplorerView.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { TopBar, type ActiveSection } from './components/TopBar.tsx';
import { TripDetailView } from './components/TripDetailView.tsx';
import { TripModal } from './components/TripModal.tsx';
import { api, ApiError, setAuthToken } from './lib/api.ts';
import type {
  CategoryDTO,
  CreateCategoryPayload,
  CreateExpensePayload,
  CreateTripPayload,
  ExpenseDTO,
  PublicUser,
  TripDTO,
} from './types/planner.ts';

export default function App() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [trips, setTrips] = useState<TripDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [expenses, setExpenses] = useState<ExpenseDTO[]>([]);

  const [loading, setLoading] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<ActiveSection>('overview');
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Modals
  const [tripModalOpen, setTripModalOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<TripDTO | null>(null);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseDefaultTripId, setExpenseDefaultTripId] = useState<string | undefined>(undefined);

  const [authModalOpen, setAuthModalOpen] = useState(false);

  const loadWorkspaceData = useCallback(async () => {
    setLoading(true);
    setGlobalError(null);
    try {
      const [tripsData, categoriesData, expensesData] = await Promise.all([
        api.getTrips(),
        api.getCategories(),
        api.getExpenses(),
      ]);
      setTrips(tripsData);
      setCategories(categoriesData);
      setExpenses(expensesData);
      setSelectedTripId((prev) => {
        if (prev && tripsData.some((t) => t.id === prev)) return prev;
        return tripsData[0]?.id ?? null;
      });
    } catch (err) {
      setGlobalError(
        err instanceof ApiError ? err.message : 'Unable to load travel and expense records.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const bootstrap = async () => {
      try {
        const auth = await api.restoreSession();
        if (!mounted) return;
        setUser(auth.user);
        await loadWorkspaceData();
      } catch (err) {
        if (!mounted) return;
        setGlobalError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load your local Wayfarer Ledger workspace.'
        );
        setLoading(false);
      }
    };
    bootstrap();
    return () => {
      mounted = false;
    };
  }, [loadWorkspaceData]);

  const handleSelectTrip = (tripId: string) => {
    setSelectedTripId(tripId);
    setActiveSection('trips');
  };

  const handleOpenNewTrip = () => {
    setEditingTrip(null);
    setTripModalOpen(true);
  };

  const handleEditTrip = (trip: TripDTO) => {
    setEditingTrip(trip);
    setTripModalOpen(true);
  };

  const handleSaveTrip = async (payload: CreateTripPayload, editingId?: string) => {
    if (editingId) {
      const updated = await api.updateTrip(editingId, payload);
      setTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      // Refresh expenses to keep tripTitle synced if title changed
      const refreshedExpenses = await api.getExpenses();
      setExpenses(refreshedExpenses);
    } else {
      const created = await api.createTrip(payload);
      setTrips((prev) => [created, ...prev]);
      setSelectedTripId(created.id);
      setActiveSection('trips');
    }
  };

  const handleDeleteTrip = async (tripId: string) => {
    try {
      await api.deleteTrip(tripId);
      const nextTrips = trips.filter((t) => t.id !== tripId);
      setTrips(nextTrips);
      setExpenses((prev) => prev.filter((e) => e.tripId !== tripId));
      setSelectedTripId(nextTrips[0]?.id ?? null);
      if (nextTrips.length === 0) {
        setActiveSection('overview');
      }
    } catch (err) {
      setGlobalError(err instanceof ApiError ? err.message : 'Failed to delete trip.');
    }
  };

  const handleOpenExpenseModal = (defaultTripId?: string) => {
    setExpenseDefaultTripId(defaultTripId ?? selectedTripId ?? trips[0]?.id);
    setExpenseModalOpen(true);
  };

  const handleCreateExpense = async (payload: CreateExpensePayload) => {
    const created = await api.createExpense(payload);
    setExpenses((prev) => [created, ...prev]);
    // Refresh trips so budget utilization & counts stay exact
    const updatedTrips = await api.getTrips();
    setTrips(updatedTrips);
  };

  const handleDeleteExpense = async (expenseId: string) => {
    try {
      await api.deleteExpense(expenseId);
      setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
      const updatedTrips = await api.getTrips();
      setTrips(updatedTrips);
    } catch (err) {
      setGlobalError(err instanceof ApiError ? err.message : 'Failed to delete expense.');
    }
  };

  const handleCreateCategory = async (payload: CreateCategoryPayload) => {
    const created = await api.createCategory(payload);
    setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    return created;
  };

  const handleLogin = async (email: string, password: string) => {
    const auth = await api.login(email, password);
    setUser(auth.user);
    setActiveSection('overview');
    await loadWorkspaceData();
  };

  const handleRegister = async (name: string, email: string, password: string) => {
    const auth = await api.register(name, email, password);
    setUser(auth.user);
    setActiveSection('overview');
    await loadWorkspaceData();
  };

  const handleSwitchToDemo = async () => {
    const auth = await api.loginDemo();
    setUser(auth.user);
    setActiveSection('overview');
    await loadWorkspaceData();
  };

  const handleSignOut = async () => {
    setAuthToken(null);
    const auth = await api.loginDemo();
    setUser(auth.user);
    setActiveSection('overview');
    await loadWorkspaceData();
  };

  const handleExportJson = () => {
    const json = api.exportWorkspaceJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `wayfarer-ledger-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleResetDemoData = async () => {
    const auth = await api.resetDemoWorkspace();
    setUser(auth.user);
    await loadWorkspaceData();
  };

  const selectedTrip = trips.find((t) => t.id === selectedTripId) ?? trips[0] ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        onOpenNewTrip={handleOpenNewTrip}
        onToggleMobileNav={() => setMobileNavOpen((prev) => !prev)}
      />

      <div className="flex-1 flex min-h-0">
        <Sidebar
          user={user}
          trips={trips}
          selectedTripId={selectedTrip?.id ?? null}
          activeSection={activeSection}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
          onSelectTrip={handleSelectTrip}
          onNavigate={setActiveSection}
          onOpenExpenseModal={handleOpenExpenseModal}
          onOpenAuthModal={() => setAuthModalOpen(true)}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-8">
          <div className="max-w-6xl mx-auto space-y-6">
            {globalError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-4 px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl"
              >
                <span>{globalError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setGlobalError(null);
                    loadWorkspaceData();
                  }}
                  className="text-xs font-semibold underline shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {activeSection === 'overview' && (
              <DashboardOverview
                trips={trips}
                expenses={expenses}
                categories={categories}
                loading={loading}
                onSelectTrip={handleSelectTrip}
                onOpenNewTrip={handleOpenNewTrip}
                onOpenExpenseModal={handleOpenExpenseModal}
                onDeleteExpense={handleDeleteExpense}
                onViewAllExpenses={() => setActiveSection('expenses')}
              />
            )}

            {activeSection === 'trips' && (
              <TripDetailView
                trips={trips}
                selectedTrip={selectedTrip}
                expenses={expenses}
                categories={categories}
                onBackToOverview={() => setActiveSection('overview')}
                onSelectTrip={setSelectedTripId}
                onEditTrip={handleEditTrip}
                onDeleteTrip={handleDeleteTrip}
                onOpenExpenseModal={handleOpenExpenseModal}
                onDeleteExpense={handleDeleteExpense}
                onOpenNewTrip={handleOpenNewTrip}
              />
            )}

            {activeSection === 'expenses' && (
              <ExpensesLedgerView
                expenses={expenses}
                trips={trips}
                categories={categories}
                onOpenExpenseModal={handleOpenExpenseModal}
                onDeleteExpense={handleDeleteExpense}
              />
            )}

            {activeSection === 'schema' && (
              <SchemaExplorerView
                tripCount={trips.length}
                expenseCount={expenses.length}
                categoryCount={categories.length}
                onExportJson={handleExportJson}
                onResetDemoData={handleResetDemoData}
              />
            )}
          </div>
        </main>
      </div>

      <TripModal
        open={tripModalOpen}
        editingTrip={editingTrip}
        onClose={() => setTripModalOpen(false)}
        onSubmit={handleSaveTrip}
      />

      <ExpenseFormModal
        open={expenseModalOpen}
        trips={trips}
        categories={categories}
        defaultTripId={expenseDefaultTripId}
        onClose={() => setExpenseModalOpen(false)}
        onSubmit={handleCreateExpense}
        onCreateCategory={handleCreateCategory}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onSwitchToDemo={handleSwitchToDemo}
      />
    </div>
  );
}
