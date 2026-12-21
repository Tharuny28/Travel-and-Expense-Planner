import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

const PRISMA_SCHEMA_SNIPPET = `model User {
  id           String     @id @default(cuid())
  email        String     @unique
  name         String
  passwordHash String     @map("password_hash")
  trips        Trip[]
  categories   Category[]
  expenses     Expense[]
}

model Trip {
  id          String     @id @default(cuid())
  userId      String     @map("user_id")
  title       String
  destination String
  startDate   DateTime   @map("start_date") @db.Date
  endDate     DateTime   @map("end_date") @db.Date
  budgetCents Int        @map("budget_cents")
  currency    String     @default("USD") @db.VarChar(3)
  status      TripStatus @default(UPCOMING)
  user        User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  expenses    Expense[]
}

model Category {
  id        String    @id @default(cuid())
  userId    String    @map("user_id")
  name      String
  colorHex  String    @default("#0F766E") @map("color_hex")
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  expenses  Expense[]
}

model Expense {
  id            String   @id @default(cuid())
  userId        String   @map("user_id")
  tripId        String   @map("trip_id")
  categoryId    String   @map("category_id")
  merchant      String
  amountCents   Int      @map("amount_cents")
  currency      String   @default("USD") @db.VarChar(3)
  incurredAt    DateTime @map("incurred_at") @db.Date
  paymentMethod String   @map("payment_method")
  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  trip          Trip     @relation(fields: [tripId], references: [id], onDelete: Cascade)
  category      Category @relation(fields: [categoryId], references: [id], onDelete: Restrict)
}`;

const ENDPOINTS = [
  { method: 'POST', path: '/api/auth/register', auth: 'Public', summary: 'Create user with scrypt password hash and seed default categories' },
  { method: 'POST', path: '/api/auth/login', auth: 'Public', summary: 'Verify credentials and issue HMAC-SHA256 bearer token' },
  { method: 'GET', path: '/api/trips', auth: 'Bearer', summary: 'List user trips with aggregated spent totals and receipt counts' },
  { method: 'POST', path: '/api/trips', auth: 'Bearer', summary: 'Validate and create trip itinerary with budget and currency' },
  { method: 'PATCH', path: '/api/trips/:id', auth: 'Bearer', summary: 'Update trip budget, dates, or status with ownership check' },
  { method: 'DELETE', path: '/api/trips/:id', auth: 'Bearer', summary: 'Delete trip and cascade child expenses' },
  { method: 'GET', path: '/api/expenses', auth: 'Bearer', summary: 'Query expenses filtered by tripId, categoryId, or search' },
  { method: 'POST', path: '/api/expenses', auth: 'Bearer', summary: 'Log expense verifying trip and category foreign key ownership' },
];

export function SchemaExplorerView() {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(PRISMA_SCHEMA_SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium text-slate-500">Workspace / Architecture</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
          System Architecture &amp; Data Schema
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">
          Relational data model, Express.js API contracts, and modular React structure powering the planner.
        </p>
      </div>

      {/* Entity Relationship Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-teal-700">Entity 01</p>
          <h2 className="mt-1 font-display text-base font-semibold text-slate-900">User</h2>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            Owns trips, custom expense categories, and expense entries. Passwords stored via salted scrypt hashes.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-teal-700">Entity 02</p>
          <h2 className="mt-1 font-display text-base font-semibold text-slate-900">Trip</h2>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            References User (FK user_id). Stores destination, date window, target budget in cents, and currency.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-teal-700">Entity 03</p>
          <h2 className="mt-1 font-display text-base font-semibold text-slate-900">Category</h2>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            Scoped per User (unique user_id + name). Prevents deletion while referenced by logged expenses.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-teal-700">Entity 04</p>
          <h2 className="mt-1 font-display text-base font-semibold text-slate-900">Expense</h2>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            Links User, Trip (cascade delete), and Category (restrict delete) with integer cent precision.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Prisma Schema Panel */}
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Prisma Schema (prisma/schema.prisma)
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
            <code>{PRISMA_SCHEMA_SNIPPET}</code>
          </pre>
        </section>

        {/* Express API Endpoints */}
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Express.js REST API Endpoints
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {ENDPOINTS.map((ep) => (
              <div key={`${ep.method}-${ep.path}`} className="px-5 py-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className="font-semibold text-teal-800">{ep.method}</span>
                    <span className="text-slate-900">{ep.path}</span>
                  </div>
                  <span className="text-xs text-slate-500">{ep.auth}</span>
                </div>
                <p className="text-xs text-slate-600">{ep.summary}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
