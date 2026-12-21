import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  hashPassword,
  issueAuthToken,
  requireAuth,
  verifyPassword,
  type AuthenticatedRequest,
} from './src/server/auth.ts';
import { store } from './src/server/store.ts';
import {
  asTrimmedString,
  validateCategoryInput,
  validateEmail,
  validateExpenseInput,
  validateTripInput,
  ValidationError,
} from './src/server/validation.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Health probe
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'wayfarer-ledger' });
  });

  // --- Authentication Routes ---

  app.post('/api/auth/register', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const email = validateEmail(req.body?.email);
      const name = asTrimmedString(req.body?.name, 80);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!name || name.length < 2) {
        throw new ValidationError('Name must be at least 2 characters.', {
          name: 'Name must be at least 2 characters.',
        });
      }
      if (password.length < 8) {
        throw new ValidationError('Password must be at least 8 characters.', {
          password: 'Password must be at least 8 characters.',
        });
      }

      const passwordHash = hashPassword(password);
      const user = await store.createUser({ email, name, passwordHash });
      const token = issueAuthToken(user.id, user.email);

      res.status(201).json({
        token,
        user: store.toPublicUser(user),
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'EMAIL_EXISTS') {
        res.status(409).json({
          error: 'An account with this email already exists.',
          fieldErrors: { email: 'Email is already registered.' },
        });
        return;
      }
      next(error);
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const email = validateEmail(req.body?.email);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!password) {
        throw new ValidationError('Password is required.', {
          password: 'Password is required.',
        });
      }

      const user = await store.findUserByEmail(email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = issueAuthToken(user.id, user.email);
      res.json({
        token,
        user: store.toPublicUser(user),
      });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/auth/demo', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const demoUser = await store.getDemoUser();
      const token = issueAuthToken(demoUser.id, demoUser.email);
      res.json({
        token,
        user: store.toPublicUser(demoUser),
      });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const user = await store.findUserById(req.authUser!.id);
      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      res.json({ user: store.toPublicUser(user) });
    } catch (error) {
      next(error);
    }
  });

  // --- Categories Routes ---

  app.get('/api/categories', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const categories = await store.listCategories(req.authUser!.id);
      res.json({ categories });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/categories', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const parsed = validateCategoryInput(req.body ?? {});
      const category = await store.createCategory(req.authUser!.id, parsed);
      res.status(201).json({ category });
    } catch (error) {
      if (error instanceof Error && error.message === 'CATEGORY_EXISTS') {
        res.status(409).json({
          error: 'A category with that name already exists.',
          fieldErrors: { name: 'Category already exists.' },
        });
        return;
      }
      next(error);
    }
  });

  // --- Trips Routes ---

  app.get('/api/trips', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const trips = await store.listTrips(req.authUser!.id);
      res.json({ trips });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/trips', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const parsed = validateTripInput(req.body ?? {}, false);
      const trip = await store.createTrip(req.authUser!.id, {
        title: parsed.title!,
        destination: parsed.destination!,
        startDate: parsed.startDate!,
        endDate: parsed.endDate!,
        budgetCents: parsed.budgetCents!,
        currency: parsed.currency!,
        status: parsed.status!,
        coverImage: parsed.coverImage ?? null,
        notes: parsed.notes ?? '',
      });
      res.status(201).json({ trip });
    } catch (error) {
      next(error);
    }
  });

  app.patch('/api/trips/:id', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const tripId = String(req.params.id || '').trim();
      const parsed = validateTripInput(req.body ?? {}, true);
      const updates: Record<string, unknown> = {};
      if (parsed.title !== undefined) updates.title = parsed.title;
      if (parsed.destination !== undefined) updates.destination = parsed.destination;
      if (parsed.startDate !== undefined) updates.startDate = parsed.startDate;
      if (parsed.endDate !== undefined) updates.endDate = parsed.endDate;
      if (parsed.budgetCents !== undefined) updates.budgetCents = parsed.budgetCents;
      if (parsed.currency !== undefined) updates.currency = parsed.currency;
      if (parsed.status !== undefined) updates.status = parsed.status;
      if (parsed.coverImage !== undefined) updates.coverImage = parsed.coverImage;
      if (parsed.notes !== undefined) updates.notes = parsed.notes;

      const updated = await store.updateTrip(req.authUser!.id, tripId, updates);
      if (!updated) {
        res.status(404).json({ error: 'Trip not found.' });
        return;
      }
      res.json({ trip: updated });
    } catch (error) {
      next(error);
    }
  });

  app.delete('/api/trips/:id', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const tripId = String(req.params.id || '').trim();
      const deleted = await store.deleteTrip(req.authUser!.id, tripId);
      if (!deleted) {
        res.status(404).json({ error: 'Trip not found.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      next(error);
    }
  });

  // --- Expenses Routes ---

  app.get('/api/expenses', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const tripId = typeof req.query.tripId === 'string' ? req.query.tripId.trim() : undefined;
      const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId.trim() : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;

      const expenses = await store.listExpenses(req.authUser!.id, {
        tripId: tripId || undefined,
        categoryId: categoryId || undefined,
        search,
      });
      res.json({ expenses });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/expenses', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const parsed = validateExpenseInput(req.body ?? {});
      const expense = await store.createExpense(req.authUser!.id, parsed);
      res.status(201).json({ expense });
    } catch (error) {
      if (error instanceof Error && error.message === 'TRIP_NOT_FOUND') {
        res.status(404).json({
          error: 'Selected trip was not found.',
          fieldErrors: { tripId: 'Trip does not exist.' },
        });
        return;
      }
      if (error instanceof Error && error.message === 'CATEGORY_NOT_FOUND') {
        res.status(404).json({
          error: 'Selected category was not found.',
          fieldErrors: { categoryId: 'Category does not exist.' },
        });
        return;
      }
      next(error);
    }
  });

  app.delete('/api/expenses/:id', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const expenseId = String(req.params.id || '').trim();
      const deleted = await store.deleteExpense(req.authUser!.id, expenseId);
      if (!deleted) {
        res.status(404).json({ error: 'Expense not found.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      next(error);
    }
  });

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ValidationError) {
      res.status(400).json({
        error: err.message,
        fieldErrors: err.fieldErrors,
      });
      return;
    }
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  // --- Frontend Serving ---
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Wayfarer Ledger server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
