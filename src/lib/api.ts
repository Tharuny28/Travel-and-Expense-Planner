import type {
  AuthResponse,
  CategoryDTO,
  CreateCategoryPayload,
  CreateExpensePayload,
  CreateTripPayload,
  ExpenseDTO,
  PublicUser,
  SupportedCurrency,
  TripDTO,
  TripStatus,
  UpdateTripPayload,
} from '../types/planner.ts';

export class ApiError extends Error {
  public readonly status: number;
  public readonly fieldErrors: Record<string, string>;

  constructor(message: string, status: number, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  isDemo: boolean;
  createdAt: string;
}

interface StoredTrip {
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

interface StoredCategory {
  id: string;
  userId: string;
  name: string;
  colorHex: string;
  isDefault: boolean;
  createdAt: string;
}

interface StoredExpense {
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

interface LocalDatabase {
  users: StoredUser[];
  trips: StoredTrip[];
  categories: StoredCategory[];
  expenses: StoredExpense[];
}

const STORAGE_KEY = 'wayfarer_ledger_db_v1';
const ACTIVE_USER_KEY = 'wayfarer_ledger_active_profile';
const DEMO_USER_ID = 'usr_demo_wayfarer';

const VALID_CURRENCIES = new Set<SupportedCurrency>(['USD', 'EUR', 'GBP', 'JPY', 'CHF']);
const VALID_STATUSES = new Set<TripStatus>(['UPCOMING', 'ACTIVE', 'COMPLETED', 'ARCHIVED']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

const DEFAULT_CATEGORY_PRESETS: Array<{ name: string; colorHex: string }> = [
  { name: 'Flights', colorHex: '#0F766E' },
  { name: 'Lodging', colorHex: '#1D4ED8' },
  { name: 'Dining', colorHex: '#D97706' },
  { name: 'Transit', colorHex: '#475569' },
  { name: 'Activities', colorHex: '#059669' },
  { name: 'Workspace', colorHex: '#7C3AED' },
];

// Active profile ID held in memory for fast access
let activeUserId: string | null = null;

export function setAuthToken(token: string | null): void {
  activeUserId = token;
  try {
    if (token) {
      localStorage.setItem(ACTIVE_USER_KEY, token);
    } else {
      localStorage.removeItem(ACTIVE_USER_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

export function getAuthToken(): string | null {
  if (activeUserId) return activeUserId;
  try {
    return localStorage.getItem(ACTIVE_USER_KEY);
  } catch {
    return null;
  }
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 12)}`;
}

async function hashLocalPassword(password: string, existingSalt?: string): Promise<string> {
  const salt =
    existingSalt ??
    (typeof crypto !== 'undefined' && crypto.getRandomValues
      ? Array.from(crypto.getRandomValues(new Uint8Array(12)))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
      : generateId('salt'));

  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new ApiError(
      'Your browser does not support Web Crypto for local password hashing. Use the demo workspace instead.',
      500
    );
  }

  const encoder = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`${salt}:${password}`));
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${salt}:${hex}`;
}

async function verifyLocalPassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt] = storedHash.split(':');
  if (!salt) return false;
  const computed = await hashLocalPassword(password, salt);
  if (computed.length !== storedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i += 1) {
    diff |= computed.charCodeAt(i) ^ storedHash.charCodeAt(i);
  }
  return diff === 0;
}

function buildDemoSeed(): LocalDatabase {
  const now = new Date().toISOString();

  const demoUser: StoredUser = {
    id: DEMO_USER_ID,
    email: 'demo@wayfarerledger.app',
    name: 'Elena Vance',
    passwordHash: '',
    isDemo: true,
    createdAt: now,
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

function readDb(): LocalDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = buildDemoSeed();
      writeDb(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    const db: LocalDatabase = {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      trips: Array.isArray(parsed.trips) ? parsed.trips : [],
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    };
    if (!db.users.some((u) => u.id === DEMO_USER_ID)) {
      const seed = buildDemoSeed();
      db.users.push(...seed.users);
      db.categories.push(...seed.categories);
      db.trips.push(...seed.trips);
      db.expenses.push(...seed.expenses);
      writeDb(db);
    }
    return db;
  } catch {
    return buildDemoSeed();
  }
}

function writeDb(db: LocalDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    throw new ApiError(
      'Unable to save changes to browser storage. Check available storage space.',
      507
    );
  }
}

function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isDemo: user.isDemo,
    createdAt: user.createdAt,
  };
}

function requireActiveUser(db: LocalDatabase): StoredUser {
  const uid = getAuthToken() ?? DEMO_USER_ID;
  const user = db.users.find((u) => u.id === uid);
  if (user) {
    activeUserId = user.id;
    return user;
  }
  const fallback = db.users.find((u) => u.id === DEMO_USER_ID);
  if (!fallback) {
    throw new ApiError('Workspace profile could not be loaded.', 401);
  }
  setAuthToken(fallback.id);
  return fallback;
}

function validateTripPayload(payload: Partial<CreateTripPayload>, isPartial: boolean) {
  const fieldErrors: Record<string, string> = {};

  if (!isPartial || payload.title !== undefined) {
    const title = (payload.title ?? '').trim();
    if (title.length < 2) fieldErrors.title = 'Trip title must be at least 2 characters.';
  }
  if (!isPartial || payload.destination !== undefined) {
    const destination = (payload.destination ?? '').trim();
    if (destination.length < 2) {
      fieldErrors.destination = 'Destination must be at least 2 characters.';
    }
  }
  if (!isPartial || payload.startDate !== undefined) {
    if (!payload.startDate || !ISO_DATE_RE.test(payload.startDate)) {
      fieldErrors.startDate = 'Start date must use YYYY-MM-DD format.';
    }
  }
  if (!isPartial || payload.endDate !== undefined) {
    if (!payload.endDate || !ISO_DATE_RE.test(payload.endDate)) {
      fieldErrors.endDate = 'End date must use YYYY-MM-DD format.';
    }
  }
  if (
    payload.startDate &&
    payload.endDate &&
    ISO_DATE_RE.test(payload.startDate) &&
    ISO_DATE_RE.test(payload.endDate) &&
    payload.endDate < payload.startDate
  ) {
    fieldErrors.endDate = 'End date cannot precede start date.';
  }
  if (!isPartial || payload.budgetAmount !== undefined) {
    const budget = Number(payload.budgetAmount);
    if (!Number.isFinite(budget) || budget <= 0 || budget > 10_000_000) {
      fieldErrors.budgetAmount = 'Budget must be a positive amount under 10,000,000.';
    }
  }
  if (!isPartial || payload.currency !== undefined) {
    if (!payload.currency || !VALID_CURRENCIES.has(payload.currency)) {
      fieldErrors.currency = 'Unsupported currency code.';
    }
  }
  if (!isPartial || payload.status !== undefined) {
    if (!payload.status || !VALID_STATUSES.has(payload.status)) {
      fieldErrors.status = 'Invalid trip status.';
    }
  }
  if (
    payload.coverImage !== undefined &&
    payload.coverImage !== null &&
    payload.coverImage !== '' &&
    !payload.coverImage.startsWith('/src/assets/images/')
  ) {
    fieldErrors.coverImage = 'Invalid cover image reference.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw new ApiError('Please check the highlighted trip fields.', 400, fieldErrors);
  }
}

export const api = {
  async restoreSession(): Promise<AuthResponse> {
    const db = readDb();
    const user = requireActiveUser(db);
    return { token: user.id, user: toPublicUser(user) };
  },

  async loginDemo(): Promise<AuthResponse> {
    const db = readDb();
    const demoUser = db.users.find((u) => u.id === DEMO_USER_ID);
    if (!demoUser) {
      throw new ApiError('Demo workspace could not be initialized.', 500);
    }
    setAuthToken(demoUser.id);
    return { token: demoUser.id, user: toPublicUser(demoUser) };
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail.includes('@')) {
      throw new ApiError('Please provide a valid email address.', 400, {
        email: 'Valid email address is required.',
      });
    }
    const db = readDb();
    const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user || user.isDemo) {
      throw new ApiError('Invalid email or password for a local profile.', 401);
    }
    const ok = await verifyLocalPassword(password, user.passwordHash);
    if (!ok) {
      throw new ApiError('Invalid email or password.', 401);
    }
    setAuthToken(user.id);
    return { token: user.id, user: toPublicUser(user) };
  },

  async register(name: string, email: string, password: string): Promise<AuthResponse> {
    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const fieldErrors: Record<string, string> = {};

    if (trimmedName.length < 2) fieldErrors.name = 'Name must be at least 2 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      fieldErrors.email = 'Valid email address is required.';
    }
    if (password.length < 8) fieldErrors.password = 'Password must be at least 8 characters.';

    if (Object.keys(fieldErrors).length > 0) {
      throw new ApiError('Please check the highlighted fields.', 400, fieldErrors);
    }

    const db = readDb();
    if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new ApiError('A local profile with this email already exists.', 409, {
        email: 'Email is already registered.',
      });
    }

    const passwordHash = await hashLocalPassword(password);
    const now = new Date().toISOString();
    const newUser: StoredUser = {
      id: generateId('usr'),
      email: normalizedEmail,
      name: trimmedName,
      passwordHash,
      isDemo: false,
      createdAt: now,
    };

    const categories: StoredCategory[] = DEFAULT_CATEGORY_PRESETS.map((preset) => ({
      id: generateId('cat'),
      userId: newUser.id,
      name: preset.name,
      colorHex: preset.colorHex,
      isDefault: true,
      createdAt: now,
    }));

    db.users.push(newUser);
    db.categories.push(...categories);
    writeDb(db);
    setAuthToken(newUser.id);
    return { token: newUser.id, user: toPublicUser(newUser) };
  },

  async getMe(): Promise<{ user: PublicUser }> {
    const db = readDb();
    const user = requireActiveUser(db);
    return { user: toPublicUser(user) };
  },

  async getCategories(): Promise<CategoryDTO[]> {
    const db = readDb();
    const user = requireActiveUser(db);
    return db.categories
      .filter((c) => c.userId === user.id)
      .sort((a, b) => a.name.localeCompare(b.name));
  },

  async createCategory(payload: CreateCategoryPayload): Promise<CategoryDTO> {
    const name = payload.name.trim();
    const colorHex = (payload.colorHex || '#0F766E').trim();
    const fieldErrors: Record<string, string> = {};
    if (name.length < 2) fieldErrors.name = 'Category name must be at least 2 characters.';
    if (!HEX_COLOR_RE.test(colorHex)) {
      fieldErrors.colorHex = 'Color must be a valid 6-digit hex value.';
    }
    if (Object.keys(fieldErrors).length > 0) {
      throw new ApiError('Please check the category details.', 400, fieldErrors);
    }

    const db = readDb();
    const user = requireActiveUser(db);
    if (db.categories.some((c) => c.userId === user.id && c.name.toLowerCase() === name.toLowerCase())) {
      throw new ApiError('A category with that name already exists.', 409, {
        name: 'Category already exists.',
      });
    }

    const category: StoredCategory = {
      id: generateId('cat'),
      userId: user.id,
      name: name.slice(0, 40),
      colorHex,
      isDefault: false,
      createdAt: new Date().toISOString(),
    };
    db.categories.push(category);
    writeDb(db);
    return category;
  },

  async getTrips(): Promise<TripDTO[]> {
    const db = readDb();
    const user = requireActiveUser(db);
    const userTrips = db.trips.filter((t) => t.userId === user.id);
    const userExpenses = db.expenses.filter((e) => e.userId === user.id);

    return userTrips
      .map((trip) => {
        const tripExpenses = userExpenses.filter((e) => e.tripId === trip.id);
        return {
          ...trip,
          spentCents: tripExpenses.reduce((sum, e) => sum + e.amountCents, 0),
          expenseCount: tripExpenses.length,
        };
      })
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  },

  async createTrip(payload: CreateTripPayload): Promise<TripDTO> {
    validateTripPayload(payload, false);
    const db = readDb();
    const user = requireActiveUser(db);
    const now = new Date().toISOString();

    const trip: StoredTrip = {
      id: generateId('trp'),
      userId: user.id,
      title: payload.title.trim().slice(0, 120),
      destination: payload.destination.trim().slice(0, 120),
      startDate: payload.startDate,
      endDate: payload.endDate,
      budgetCents: Math.round(Number(payload.budgetAmount) * 100),
      currency: payload.currency,
      status: payload.status,
      coverImage: payload.coverImage ?? null,
      notes: (payload.notes ?? '').trim().slice(0, 600),
      createdAt: now,
      updatedAt: now,
    };

    db.trips.push(trip);
    writeDb(db);
    return { ...trip, spentCents: 0, expenseCount: 0 };
  },

  async updateTrip(tripId: string, payload: UpdateTripPayload): Promise<TripDTO> {
    validateTripPayload(payload, true);
    const db = readDb();
    const user = requireActiveUser(db);
    const idx = db.trips.findIndex((t) => t.id === tripId && t.userId === user.id);
    if (idx === -1) {
      throw new ApiError('Trip not found.', 404);
    }

    const current = db.trips[idx];
    const nextStart = payload.startDate ?? current.startDate;
    const nextEnd = payload.endDate ?? current.endDate;
    if (nextEnd < nextStart) {
      throw new ApiError('Please check the highlighted trip fields.', 400, {
        endDate: 'End date cannot precede start date.',
      });
    }

    const updated: StoredTrip = {
      ...current,
      ...(payload.title !== undefined ? { title: payload.title.trim().slice(0, 120) } : {}),
      ...(payload.destination !== undefined
        ? { destination: payload.destination.trim().slice(0, 120) }
        : {}),
      startDate: nextStart,
      endDate: nextEnd,
      ...(payload.budgetAmount !== undefined
        ? { budgetCents: Math.round(Number(payload.budgetAmount) * 100) }
        : {}),
      ...(payload.currency !== undefined ? { currency: payload.currency } : {}),
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(payload.coverImage !== undefined ? { coverImage: payload.coverImage || null } : {}),
      ...(payload.notes !== undefined ? { notes: payload.notes.trim().slice(0, 600) } : {}),
      updatedAt: new Date().toISOString(),
    };

    db.trips[idx] = updated;
    writeDb(db);

    const tripExpenses = db.expenses.filter((e) => e.tripId === updated.id && e.userId === user.id);
    return {
      ...updated,
      spentCents: tripExpenses.reduce((sum, e) => sum + e.amountCents, 0),
      expenseCount: tripExpenses.length,
    };
  },

  async deleteTrip(tripId: string): Promise<void> {
    const db = readDb();
    const user = requireActiveUser(db);
    const exists = db.trips.some((t) => t.id === tripId && t.userId === user.id);
    if (!exists) {
      throw new ApiError('Trip not found.', 404);
    }
    db.trips = db.trips.filter((t) => !(t.id === tripId && t.userId === user.id));
    db.expenses = db.expenses.filter((e) => !(e.tripId === tripId && e.userId === user.id));
    writeDb(db);
  },

  async getExpenses(filters?: {
    tripId?: string;
    categoryId?: string;
    search?: string;
  }): Promise<ExpenseDTO[]> {
    const db = readDb();
    const user = requireActiveUser(db);
    const tripMap = new Map(
      db.trips.filter((t) => t.userId === user.id).map((t) => [t.id, t])
    );
    const categoryMap = new Map(
      db.categories.filter((c) => c.userId === user.id).map((c) => [c.id, c])
    );
    const term = filters?.search?.trim().toLowerCase() ?? '';

    return db.expenses
      .filter((expense) => {
        if (expense.userId !== user.id) return false;
        if (filters?.tripId && expense.tripId !== filters.tripId) return false;
        if (filters?.categoryId && expense.categoryId !== filters.categoryId) return false;
        if (term) {
          const tripTitle = tripMap.get(expense.tripId)?.title.toLowerCase() ?? '';
          const categoryName = categoryMap.get(expense.categoryId)?.name.toLowerCase() ?? '';
          const haystack = `${expense.merchant} ${expense.description} ${tripTitle} ${categoryName}`.toLowerCase();
          if (!haystack.includes(term)) return false;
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
      .sort(
        (a, b) => b.incurredAt.localeCompare(a.incurredAt) || b.createdAt.localeCompare(a.createdAt)
      );
  },

  async createExpense(payload: CreateExpensePayload): Promise<ExpenseDTO> {
    const fieldErrors: Record<string, string> = {};
    if (!payload.tripId) fieldErrors.tripId = 'Please select a trip.';
    if (!payload.categoryId) fieldErrors.categoryId = 'Please select an expense category.';
    if (!payload.merchant || payload.merchant.trim().length < 2) {
      fieldErrors.merchant = 'Merchant or title must be at least 2 characters.';
    }
    if (!payload.incurredAt || !ISO_DATE_RE.test(payload.incurredAt)) {
      fieldErrors.incurredAt = 'Expense date must use YYYY-MM-DD format.';
    }
    const rawAmount = Number(payload.amount);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 1_000_000) {
      fieldErrors.amount = 'Amount must be greater than 0.';
    }
    if (!VALID_CURRENCIES.has(payload.currency)) {
      fieldErrors.currency = 'Unsupported currency code.';
    }
    if (Object.keys(fieldErrors).length > 0) {
      throw new ApiError('Please check the highlighted expense fields.', 400, fieldErrors);
    }

    const db = readDb();
    const user = requireActiveUser(db);
    const trip = db.trips.find((t) => t.id === payload.tripId && t.userId === user.id);
    if (!trip) {
      throw new ApiError('Selected trip was not found.', 404, { tripId: 'Trip does not exist.' });
    }
    const category = db.categories.find((c) => c.id === payload.categoryId && c.userId === user.id);
    if (!category) {
      throw new ApiError('Selected category was not found.', 404, {
        categoryId: 'Category does not exist.',
      });
    }

    const now = new Date().toISOString();
    const expense: StoredExpense = {
      id: generateId('exp'),
      userId: user.id,
      tripId: trip.id,
      categoryId: category.id,
      merchant: payload.merchant.trim().slice(0, 120),
      description: (payload.description ?? '').trim().slice(0, 280),
      amountCents: Math.round(rawAmount * 100),
      currency: payload.currency,
      incurredAt: payload.incurredAt,
      paymentMethod: (payload.paymentMethod || 'Corporate Card').trim().slice(0, 80),
      createdAt: now,
      updatedAt: now,
    };

    db.expenses.push(expense);
    writeDb(db);

    return {
      ...expense,
      tripTitle: trip.title,
      categoryName: category.name,
      categoryColor: category.colorHex,
    };
  },

  async deleteExpense(expenseId: string): Promise<void> {
    const db = readDb();
    const user = requireActiveUser(db);
    const before = db.expenses.length;
    db.expenses = db.expenses.filter((e) => !(e.id === expenseId && e.userId === user.id));
    if (db.expenses.length === before) {
      throw new ApiError('Expense not found.', 404);
    }
    writeDb(db);
  },

  exportWorkspaceJson(): string {
    const db = readDb();
    const user = requireActiveUser(db);
    const snapshot = {
      exportedAt: new Date().toISOString(),
      profile: toPublicUser(user),
      trips: db.trips.filter((t) => t.userId === user.id),
      categories: db.categories.filter((c) => c.userId === user.id),
      expenses: db.expenses.filter((e) => e.userId === user.id),
    };
    return JSON.stringify(snapshot, null, 2);
  },

  async resetDemoWorkspace(): Promise<AuthResponse> {
    const db = readDb();
    const freshSeed = buildDemoSeed();
    // Preserve custom user profiles while restoring the demo workspace cleanly
    const otherUsers = db.users.filter((u) => u.id !== DEMO_USER_ID);
    const otherTrips = db.trips.filter((t) => t.userId !== DEMO_USER_ID);
    const otherCategories = db.categories.filter((c) => c.userId !== DEMO_USER_ID);
    const otherExpenses = db.expenses.filter((e) => e.userId !== DEMO_USER_ID);

    writeDb({
      users: [...freshSeed.users, ...otherUsers],
      trips: [...freshSeed.trips, ...otherTrips],
      categories: [...freshSeed.categories, ...otherCategories],
      expenses: [...freshSeed.expenses, ...otherExpenses],
    });
    setAuthToken(DEMO_USER_ID);
    return { token: DEMO_USER_ID, user: toPublicUser(freshSeed.users[0]) };
  },
};
