export type TripStatus = 'UPCOMING' | 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';

export type SupportedCurrency = 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CHF';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  isDemo: boolean;
  createdAt: string;
}

export interface CategoryDTO {
  id: string;
  userId: string;
  name: string;
  colorHex: string;
  isDefault: boolean;
  createdAt: string;
}

export interface TripDTO {
  id: string;
  userId: string;
  title: string;
  destination: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  budgetCents: number;
  currency: SupportedCurrency;
  status: TripStatus;
  coverImage: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  // Computed aggregates
  spentCents: number;
  expenseCount: number;
}

export interface ExpenseDTO {
  id: string;
  userId: string;
  tripId: string;
  categoryId: string;
  merchant: string;
  description: string;
  amountCents: number;
  currency: SupportedCurrency;
  incurredAt: string; // YYYY-MM-DD
  paymentMethod: string;
  createdAt: string;
  updatedAt: string;
  // Joined display helpers
  tripTitle?: string;
  categoryName?: string;
  categoryColor?: string;
}

export interface CreateTripPayload {
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  budgetAmount: number;
  currency: SupportedCurrency;
  status: TripStatus;
  coverImage?: string | null;
  notes?: string;
}

export interface UpdateTripPayload extends Partial<CreateTripPayload> {}

export interface CreateExpensePayload {
  tripId: string;
  categoryId: string;
  merchant: string;
  description?: string;
  amount: number;
  currency: SupportedCurrency;
  incurredAt: string;
  paymentMethod: string;
}

export interface CreateCategoryPayload {
  name: string;
  colorHex?: string;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}
