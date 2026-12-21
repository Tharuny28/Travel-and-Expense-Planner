import type { SupportedCurrency, TripStatus } from '../types/planner.ts';

const VALID_CURRENCIES: ReadonlySet<SupportedCurrency> = new Set([
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'CHF',
]);

const VALID_STATUSES: ReadonlySet<TripStatus> = new Set([
  'UPCOMING',
  'ACTIVE',
  'COMPLETED',
  'ARCHIVED',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export class ValidationError extends Error {
  public readonly fieldErrors: Record<string, string>;

  constructor(message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = 'ValidationError';
    this.fieldErrors = fieldErrors;
  }
}

export function asTrimmedString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function validateEmail(value: unknown): string {
  const email = asTrimmedString(value, 180).toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError('Please provide a valid email address.', {
      email: 'Valid email address is required.',
    });
  }
  return email;
}

export function validateTripInput(body: Record<string, unknown>, isPartial = false) {
  const errors: Record<string, string> = {};

  const title = body.title !== undefined ? asTrimmedString(body.title, 120) : undefined;
  const destination =
    body.destination !== undefined ? asTrimmedString(body.destination, 120) : undefined;
  const startDate = body.startDate !== undefined ? asTrimmedString(body.startDate, 20) : undefined;
  const endDate = body.endDate !== undefined ? asTrimmedString(body.endDate, 20) : undefined;
  const notes = body.notes !== undefined ? asTrimmedString(body.notes, 600) : undefined;

  if (!isPartial || title !== undefined) {
    if (!title || title.length < 2) {
      errors.title = 'Trip title must be at least 2 characters.';
    }
  }

  if (!isPartial || destination !== undefined) {
    if (!destination || destination.length < 2) {
      errors.destination = 'Destination must be at least 2 characters.';
    }
  }

  if (!isPartial || startDate !== undefined) {
    if (!startDate || !ISO_DATE_RE.test(startDate)) {
      errors.startDate = 'Start date must use YYYY-MM-DD format.';
    }
  }

  if (!isPartial || endDate !== undefined) {
    if (!endDate || !ISO_DATE_RE.test(endDate)) {
      errors.endDate = 'End date must use YYYY-MM-DD format.';
    }
  }

  if (startDate && endDate && ISO_DATE_RE.test(startDate) && ISO_DATE_RE.test(endDate)) {
    if (endDate < startDate) {
      errors.endDate = 'End date cannot precede start date.';
    }
  }

  let budgetCents: number | undefined;
  if (!isPartial || body.budgetAmount !== undefined) {
    const rawBudget = Number(body.budgetAmount);
    if (!Number.isFinite(rawBudget) || rawBudget <= 0 || rawBudget > 10_000_000) {
      errors.budgetAmount = 'Budget must be a positive amount under 10,000,000.';
    } else {
      budgetCents = Math.round(rawBudget * 100);
    }
  }

  let currency: SupportedCurrency | undefined;
  if (!isPartial || body.currency !== undefined) {
    const cur = typeof body.currency === 'string' ? (body.currency.toUpperCase() as SupportedCurrency) : 'USD';
    if (!VALID_CURRENCIES.has(cur)) {
      errors.currency = 'Unsupported currency code.';
    } else {
      currency = cur;
    }
  }

  let status: TripStatus | undefined;
  if (!isPartial || body.status !== undefined) {
    const st = typeof body.status === 'string' ? (body.status.toUpperCase() as TripStatus) : 'UPCOMING';
    if (!VALID_STATUSES.has(st)) {
      errors.status = 'Invalid trip status.';
    } else {
      status = st;
    }
  }

  let coverImage: string | null | undefined = undefined;
  if (body.coverImage !== undefined) {
    if (body.coverImage === null || body.coverImage === '') {
      coverImage = null;
    } else if (
      typeof body.coverImage === 'string' &&
      body.coverImage.startsWith('/src/assets/images/')
    ) {
      coverImage = body.coverImage;
    } else {
      errors.coverImage = 'Invalid cover image reference.';
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError('Please check the highlighted trip fields.', errors);
  }

  return {
    title,
    destination,
    startDate,
    endDate,
    budgetCents,
    currency,
    status,
    coverImage,
    notes,
  };
}

export function validateExpenseInput(body: Record<string, unknown>) {
  const errors: Record<string, string> = {};

  const tripId = asTrimmedString(body.tripId, 80);
  const categoryId = asTrimmedString(body.categoryId, 80);
  const merchant = asTrimmedString(body.merchant, 120);
  const description = asTrimmedString(body.description, 280);
  const incurredAt = asTrimmedString(body.incurredAt, 20);
  const paymentMethod = asTrimmedString(body.paymentMethod, 80) || 'Corporate Card';

  if (!tripId) errors.tripId = 'Please select a trip.';
  if (!categoryId) errors.categoryId = 'Please select an expense category.';
  if (!merchant || merchant.length < 2) {
    errors.merchant = 'Merchant or title must be at least 2 characters.';
  }
  if (!incurredAt || !ISO_DATE_RE.test(incurredAt)) {
    errors.incurredAt = 'Expense date must use YYYY-MM-DD format.';
  }

  const rawAmount = Number(body.amount);
  if (!Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 1_000_000) {
    errors.amount = 'Amount must be greater than 0.';
  }

  const currency = typeof body.currency === 'string'
    ? (body.currency.toUpperCase() as SupportedCurrency)
    : 'USD';
  if (!VALID_CURRENCIES.has(currency)) {
    errors.currency = 'Unsupported currency code.';
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError('Please check the highlighted expense fields.', errors);
  }

  return {
    tripId,
    categoryId,
    merchant,
    description,
    amountCents: Math.round(rawAmount * 100),
    currency,
    incurredAt,
    paymentMethod,
  };
}

export function validateCategoryInput(body: Record<string, unknown>) {
  const errors: Record<string, string> = {};
  const name = asTrimmedString(body.name, 40);
  const colorHex = asTrimmedString(body.colorHex, 12) || '#0F766E';

  if (!name || name.length < 2) {
    errors.name = 'Category name must be at least 2 characters.';
  }
  if (!HEX_COLOR_RE.test(colorHex)) {
    errors.colorHex = 'Color must be a valid 6-digit hex value.';
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError('Please check the category details.', errors);
  }

  return { name, colorHex };
}
