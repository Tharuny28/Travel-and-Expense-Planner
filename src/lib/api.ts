import type {
  AuthResponse,
  CategoryDTO,
  CreateCategoryPayload,
  CreateExpensePayload,
  CreateTripPayload,
  ExpenseDTO,
  PublicUser,
  TripDTO,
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

// Keep bearer token exclusively in JS memory (never localStorage/sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(path, { ...init, headers });
  } catch {
    throw new ApiError('Network connection failed. Please check your connection and retry.', 0);
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Request failed with status ${response.status}.`;
    const fieldErrors =
      data && typeof data.fieldErrors === 'object' && data.fieldErrors !== null
        ? (data.fieldErrors as Record<string, string>)
        : {};
    throw new ApiError(message, response.status, fieldErrors);
  }

  return data as T;
}

export const api = {
  async loginDemo(): Promise<AuthResponse> {
    const res = await request<AuthResponse>('/api/auth/demo', { method: 'POST' });
    setAuthToken(res.token);
    return res;
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    const res = await request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    return res;
  },

  async register(name: string, email: string, password: string): Promise<AuthResponse> {
    const res = await request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setAuthToken(res.token);
    return res;
  },

  async getMe(): Promise<{ user: PublicUser }> {
    return request<{ user: PublicUser }>('/api/auth/me');
  },

  async getCategories(): Promise<CategoryDTO[]> {
    const res = await request<{ categories: CategoryDTO[] }>('/api/categories');
    return res.categories;
  },

  async createCategory(payload: CreateCategoryPayload): Promise<CategoryDTO> {
    const res = await request<{ category: CategoryDTO }>('/api/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.category;
  },

  async getTrips(): Promise<TripDTO[]> {
    const res = await request<{ trips: TripDTO[] }>('/api/trips');
    return res.trips;
  },

  async createTrip(payload: CreateTripPayload): Promise<TripDTO> {
    const res = await request<{ trip: TripDTO }>('/api/trips', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.trip;
  },

  async updateTrip(tripId: string, payload: UpdateTripPayload): Promise<TripDTO> {
    const res = await request<{ trip: TripDTO }>(`/api/trips/${encodeURIComponent(tripId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.trip;
  },

  async deleteTrip(tripId: string): Promise<void> {
    await request<{ deleted: boolean }>(`/api/trips/${encodeURIComponent(tripId)}`, {
      method: 'DELETE',
    });
  },

  async getExpenses(filters?: {
    tripId?: string;
    categoryId?: string;
    search?: string;
  }): Promise<ExpenseDTO[]> {
    const params = new URLSearchParams();
    if (filters?.tripId) params.set('tripId', filters.tripId);
    if (filters?.categoryId) params.set('categoryId', filters.categoryId);
    if (filters?.search) params.set('search', filters.search);
    const qs = params.toString();
    const res = await request<{ expenses: ExpenseDTO[] }>(`/api/expenses${qs ? `?${qs}` : ''}`);
    return res.expenses;
  },

  async createExpense(payload: CreateExpensePayload): Promise<ExpenseDTO> {
    const res = await request<{ expense: ExpenseDTO }>('/api/expenses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.expense;
  },

  async deleteExpense(expenseId: string): Promise<void> {
    await request<{ deleted: boolean }>(`/api/expenses/${encodeURIComponent(expenseId)}`, {
      method: 'DELETE',
    });
  },
};
