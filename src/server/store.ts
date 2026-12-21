import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import type {
  CategoryDTO,
  ExpenseDTO,
  PublicUser,
  SupportedCurrency,
  TripDTO,
  TripStatus,
} from '../types/planner.ts';

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredTrip {
  id: string;
  userId: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  budgetCents: number;
  currency: SupportedCurrency;
  status: TripStatus;
  coverImage: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredCategory {
  id: string;
  userId: string;
  name: string;
  colorHex: string;
  isDefault: boolean;
  createdAt: string;
}

export interface StoredExpense {
  id: string;
  userId: string;
  tripId: string;
  categoryId: string;
  merchant: string;
  description: string;
  amountCents: number;
  currency: SupportedCurrency;
  incurredAt: string;
  paymentMethod: string;
  createdAt: string;
  updatedAt: string;
}

interface StoreData {
  users: StoredUser[];
  trips: StoredTrip[];
  categories: StoredCategory[];
  expenses: StoredExpense[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'planner-store.json');

export const DEFAULT_CATEGORY_PRESETS: Array<{ name: string; colorHex: string }> = [
  { name: 'Flights', colorHex: '#0F766E' },
  { name: 'Lodging', colorHex: '#1D4ED8' },
  { name: 'Dining', colorHex: '#D97706' },
  { name: 'Transit', colorHex: '#475569' },
  { name: 'Activities', colorHex: '#059669' },
  { name: 'Workspace', colorHex: '#7C3AED' },
];

const DEMO_USER_ID = 'usr_demo_wayfarer';

function buildInitialSeed(): StoreData {
  const now = new Date().toISOString();

  const demoUser: StoredUser = {
    id: DEMO_USER_ID,
    email: 'demo@wayfarerledger.app',
    name: 'Elena Vance',
    passwordHash: '',
    isDemo: true,
    createdAt: now,
    updatedAt: now,
  };

  const categories: StoredCategory[] = DEFAULT_CATEGORY_PRESETS.map((preset, idx) => ({
    id: `cat_demo_${idx + 1}`,
    userId: DEMO_USER_ID,
    name: preset.name,
    colorHex: preset.colorHex,
    isDefault: true,
    createdAt: now,
  }));

  const trips: StoredTrip[] = [
    {
      id: 'trp_tokyo_autumn',
      userId: DEMO_USER_ID,
      title: 'Tokyo & Kyoto Design Fieldwork',
      destination: 'Tokyo, Japan',
      startDate: '2026-10-12',
      endDate: '2026-10-22',
      budgetCents: 480000,
      currency: 'USD',
      status: 'ACTIVE',
      coverImage: '/src/assets/images/trip_tokyo_autumn_1797595897782.jpg',
      notes: 'Studio visits in Shibuya, Shinkansen corridor to Kyoto, hotel settlement on arrival.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'trp_zurich_summit',
      userId: DEMO_USER_ID,
      title: 'Zurich Financial Systems Summit',
      destination: 'Zurich, Switzerland',
      startDate: '2026-11-04',
      endDate: '2026-11-08',
      budgetCents: 320000,
      currency: 'USD',
      status: 'UPCOMING',
      coverImage: '/src/assets/images/trip_zurich_summit_1797595899125.jpg',
      notes: 'Keynote travel, SBB rail pass, lakeside client dinner.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'trp_lisbon_coast',
      userId: DEMO_USER_ID,
      title: 'Lisbon Product Offsite',
      destination: 'Lisbon, Portugal',
      startDate: '2026-09-02',
      endDate: '2026-09-07',
      budgetCents: 240000,
      currency: 'USD',
      status: 'COMPLETED',
      coverImage: '/src/assets/images/trip_lisbon_coast_1797595897173.jpg',
      notes: 'Quarterly roadmap sprint and team retreat near Chiado.',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const expenses: StoredExpense[] = [
    {
      id: 'exp_01',
      userId: DEMO_USER_ID,
      tripId: 'trp_tokyo_autumn',
      categoryId: 'cat_demo_1',
      merchant: 'Japan Airlines (SFO - HND)',
      description: 'Round-trip economy plus seat upgrade',
      amountCents: 142500,
      currency: 'USD',
      incurredAt: '2026-10-12',
      paymentMethod: 'Corporate Visa • 4821',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'exp_02',
      userId: DEMO_USER_ID,
      tripId: 'trp_tokyo_autumn',
      categoryId: 'cat_demo_2',
      merchant: 'Trunk Hotel Yoyogi Park',
      description: '5 nights studio room reservation',
      amountCents: 164000,
      currency: 'USD',
      incurredAt: '2026-10-13',
      paymentMethod: 'Corporate Visa • 4821',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'exp_03',
      userId: DEMO_USER_ID,
      tripId: 'trp_tokyo_autumn',
      categoryId: 'cat_demo_4',
      merchant: 'JR Central Shinkansen',
      description: 'Tokyo to Kyoto Nozomi reserved car',
      amountCents: 19200,
      currency: 'USD',
      incurredAt: '2026-10-16',
      paymentMethod: 'Suica Mobile',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'exp_04',
      userId: DEMO_USER_ID,
      tripId: 'trp_tokyo_autumn',
      categoryId: 'cat_demo_3',
      merchant: 'Koffee Mameya & Shibuya Bistro',
      description: 'Client coffee tasting and team dinner',
      amountCents: 14850,
      currency: 'USD',
      incurredAt: '2026-10-17',
      paymentMethod: 'Personal Amex • 1004',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'exp_05',
      userId: DEMO_USER_ID,
      tripId: 'trp_zurich_summit',
      categoryId: 'cat_demo_1',
      merchant: 'Swiss International Air Lines',
      description: 'Direct flight booking and baggage',
      amountCents: 118000,
      currency: 'USD',
      incurredAt: '2026-11-04',
      paymentMethod: 'Corporate Visa • 4821',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'exp_06',
      userId: DEMO_USER_ID,
      tripId: 'trp_zurich_summit',
      categoryId: 'cat_demo_2',
      merchant: 'Hotel Helmhaus Zurich',
      description: 'Deposit for 4-night stay',
      amountCents: 72000,
      currency: 'USD',
      incurredAt: '2026-11-04',
      paymentMethod: 'Corporate Visa • 4821',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'exp_07',
      userId: DEMO_USER_ID,
      tripId: 'trp_lisbon_coast',
      categoryId: 'cat_demo_1',
      merchant: 'TAP Air Portugal',
      description: 'Return flight tickets',
      amountCents: 84500,
      currency: 'USD',
      incurredAt: '2026-09-02',
      paymentMethod: 'Corporate Visa • 4821',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'exp_08',
      userId: DEMO_USER_ID,
      tripId: 'trp_lisbon_coast',
      categoryId: 'cat_demo_2',
      merchant: 'AlmaLusa Baixa/Chiado',
      description: '5 nights boutique hotel',
      amountCents: 98000,
      currency: 'USD',
      incurredAt: '2026-09-02',
      paymentMethod: 'Corporate Visa • 4821',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'exp_09',
      userId: DEMO_USER_ID,
      tripId: 'trp_lisbon_coast',
      categoryId: 'cat_demo_3',
      merchant: 'Taberna da Rua das Flores',
      description: 'Closing dinner for 3 teammates',
      amountCents: 21400,
      currency: 'USD',
      incurredAt: '2026-09-06',
      paymentMethod: 'Personal Amex • 1004',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'exp_10',
      userId: DEMO_USER_ID,
      tripId: 'trp_lisbon_coast',
      categoryId: 'cat_demo_6',
      merchant: 'Second Home Lisboa',
      description: 'Day passes for sprint workshops',
      amountCents: 16500,
      currency: 'USD',
      incurredAt: '2026-09-04',
      paymentMethod: 'Corporate Visa • 4821',
      createdAt: now,
      updatedAt: now,
    },
  ];

  return { users: [demoUser], trips, categories, expenses };
}

class PlannerStore {
  private cache: StoreData | null = null;
  private writeChain: Promise<void> = Promise.resolve();

  private async load(): Promise<StoreData> {
    if (this.cache) {
      return this.cache;
    }
    try {
      const raw = await fs.readFile(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as StoreData;
      this.cache = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        trips: Array.isArray(parsed.trips) ? parsed.trips : [],
        categories: Array.isArray(parsed.categories) ? parsed.categories : [],
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      };
      // Ensure demo seed exists if store was empty
      if (!this.cache.users.some((u) => u.id === DEMO_USER_ID)) {
        const seed = buildInitialSeed();
        this.cache.users.push(...seed.users);
        this.cache.categories.push(...seed.categories);
        this.cache.trips.push(...seed.trips);
        this.cache.expenses.push(...seed.expenses);
        await this.persist(this.cache);
      }
      return this.cache;
    } catch {
      const seed = buildInitialSeed();
      this.cache = seed;
      await this.persist(seed);
      return this.cache;
    }
  }

  private async persist(data: StoreData): Promise<void> {
    this.writeChain = this.writeChain.then(async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const tmpPath = `${STORE_PATH}.${crypto.randomUUID()}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
      await fs.rename(tmpPath, STORE_PATH);
    });
    await this.writeChain;
  }

  public toPublicUser(user: StoredUser): PublicUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      isDemo: user.isDemo,
      createdAt: user.createdAt,
    };
  }

  public async findUserById(userId: string): Promise<StoredUser | undefined> {
    const data = await this.load();
    return data.users.find((u) => u.id === userId);
  }

  public async findUserByEmail(email: string): Promise<StoredUser | undefined> {
    const data = await this.load();
    const normalized = email.trim().toLowerCase();
    return data.users.find((u) => u.email.toLowerCase() === normalized);
  }

  public async getDemoUser(): Promise<StoredUser> {
    const data = await this.load();
    const found = data.users.find((u) => u.id === DEMO_USER_ID);
    if (found) return found;
    const seed = buildInitialSeed();
    data.users.push(...seed.users);
    data.categories.push(...seed.categories);
    data.trips.push(...seed.trips);
    data.expenses.push(...seed.expenses);
    await this.persist(data);
    return seed.users[0];
  }

  public async createUser(input: {
    email: string;
    name: string;
    passwordHash: string;
  }): Promise<StoredUser> {
    const data = await this.load();
    const normalizedEmail = input.email.trim().toLowerCase();
    if (data.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new Error('EMAIL_EXISTS');
    }

    const now = new Date().toISOString();
    const newUser: StoredUser = {
      id: `usr_${crypto.randomUUID().slice(0, 12)}`,
      email: normalizedEmail,
      name: input.name.trim(),
      passwordHash: input.passwordHash,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };

    const userCategories: StoredCategory[] = DEFAULT_CATEGORY_PRESETS.map((preset) => ({
      id: `cat_${crypto.randomUUID().slice(0, 10)}`,
      userId: newUser.id,
      name: preset.name,
      colorHex: preset.colorHex,
      isDefault: true,
      createdAt: now,
    }));

    data.users.push(newUser);
    data.categories.push(...userCategories);
    await this.persist(data);
    return newUser;
  }

  public async listCategories(userId: string): Promise<CategoryDTO[]> {
    const data = await this.load();
    return data.categories
      .filter((c) => c.userId === userId)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  public async createCategory(
    userId: string,
    input: { name: string; colorHex: string }
  ): Promise<CategoryDTO> {
    const data = await this.load();
    const normalizedName = input.name.trim();
    const duplicate = data.categories.find(
      (c) => c.userId === userId && c.name.toLowerCase() === normalizedName.toLowerCase()
    );
    if (duplicate) {
      throw new Error('CATEGORY_EXISTS');
    }

    const category: StoredCategory = {
      id: `cat_${crypto.randomUUID().slice(0, 10)}`,
      userId,
      name: normalizedName,
      colorHex: input.colorHex,
      isDefault: false,
      createdAt: new Date().toISOString(),
    };
    data.categories.push(category);
    await this.persist(data);
    return category;
  }

  public async listTrips(userId: string): Promise<TripDTO[]> {
    const data = await this.load();
    const userTrips = data.trips.filter((t) => t.userId === userId);
    const userExpenses = data.expenses.filter((e) => e.userId === userId);

    return userTrips
      .map((trip) => {
        const tripExpenses = userExpenses.filter((e) => e.tripId === trip.id);
        const spentCents = tripExpenses.reduce((sum, item) => sum + item.amountCents, 0);
        return {
          ...trip,
          spentCents,
          expenseCount: tripExpenses.length,
        };
      })
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }

  public async createTrip(
    userId: string,
    input: Omit<StoredTrip, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<TripDTO> {
    const data = await this.load();
    const now = new Date().toISOString();
    const trip: StoredTrip = {
      id: `trp_${crypto.randomUUID().slice(0, 10)}`,
      userId,
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    data.trips.push(trip);
    await this.persist(data);
    return {
      ...trip,
      spentCents: 0,
      expenseCount: 0,
    };
  }

  public async updateTrip(
    userId: string,
    tripId: string,
    updates: Partial<Omit<StoredTrip, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ): Promise<TripDTO | null> {
    const data = await this.load();
    const idx = data.trips.findIndex((t) => t.id === tripId && t.userId === userId);
    if (idx === -1) return null;

    const current = data.trips[idx];
    const updated: StoredTrip = {
      ...current,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    data.trips[idx] = updated;
    await this.persist(data);

    const tripExpenses = data.expenses.filter((e) => e.tripId === updated.id && e.userId === userId);
    return {
      ...updated,
      spentCents: tripExpenses.reduce((sum, e) => sum + e.amountCents, 0),
      expenseCount: tripExpenses.length,
    };
  }

  public async deleteTrip(userId: string, tripId: string): Promise<boolean> {
    const data = await this.load();
    const exists = data.trips.some((t) => t.id === tripId && t.userId === userId);
    if (!exists) return false;

    data.trips = data.trips.filter((t) => !(t.id === tripId && t.userId === userId));
    // Cascade delete child expenses (matches Prisma onDelete: Cascade)
    data.expenses = data.expenses.filter((e) => !(e.tripId === tripId && e.userId === userId));
    await this.persist(data);
    return true;
  }

  public async listExpenses(
    userId: string,
    filters?: { tripId?: string; categoryId?: string; search?: string }
  ): Promise<ExpenseDTO[]> {
    const data = await this.load();
    const tripMap = new Map(
      data.trips.filter((t) => t.userId === userId).map((t) => [t.id, t])
    );
    const categoryMap = new Map(
      data.categories.filter((c) => c.userId === userId).map((c) => [c.id, c])
    );

    const searchTerm = filters?.search?.trim().toLowerCase() ?? '';

    return data.expenses
      .filter((expense) => {
        if (expense.userId !== userId) return false;
        if (filters?.tripId && expense.tripId !== filters.tripId) return false;
        if (filters?.categoryId && expense.categoryId !== filters.categoryId) return false;
        if (searchTerm) {
          const tripTitle = tripMap.get(expense.tripId)?.title.toLowerCase() ?? '';
          const categoryName = categoryMap.get(expense.categoryId)?.name.toLowerCase() ?? '';
          const haystack = `${expense.merchant} ${expense.description} ${tripTitle} ${categoryName}`.toLowerCase();
          if (!haystack.includes(searchTerm)) return false;
        }
        return true;
      })
      .map((expense) => {
        const trip = tripMap.get(expense.tripId);
        const category = categoryMap.get(expense.categoryId);
        return {
          ...expense,
          tripTitle: trip?.title ?? 'Unknown Trip',
          categoryName: category?.name ?? 'Uncategorized',
          categoryColor: category?.colorHex ?? '#64748B',
        };
      })
      .sort((a, b) => b.incurredAt.localeCompare(a.incurredAt) || b.createdAt.localeCompare(a.createdAt));
  }

  public async createExpense(
    userId: string,
    input: Omit<StoredExpense, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<ExpenseDTO> {
    const data = await this.load();
    // Enforce foreign key ownership
    const trip = data.trips.find((t) => t.id === input.tripId && t.userId === userId);
    if (!trip) {
      throw new Error('TRIP_NOT_FOUND');
    }
    const category = data.categories.find((c) => c.id === input.categoryId && c.userId === userId);
    if (!category) {
      throw new Error('CATEGORY_NOT_FOUND');
    }

    const now = new Date().toISOString();
    const expense: StoredExpense = {
      id: `exp_${crypto.randomUUID().slice(0, 10)}`,
      userId,
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    data.expenses.push(expense);
    await this.persist(data);

    return {
      ...expense,
      tripTitle: trip.title,
      categoryName: category.name,
      categoryColor: category.colorHex,
    };
  }

  public async deleteExpense(userId: string, expenseId: string): Promise<boolean> {
    const data = await this.load();
    const before = data.expenses.length;
    data.expenses = data.expenses.filter((e) => !(e.id === expenseId && e.userId === userId));
    if (data.expenses.length === before) return false;
    await this.persist(data);
    return true;
  }
}

export const store = new PlannerStore();
