import { Router } from 'express';
import { authenticate } from './middleware/auth.js';

// Import modular routers
import authRouter from './modules/auth/auth.routes.js';
import crmRouter from './modules/crm/crm.routes.js';
import customersRouter from './modules/customers/customers.routes.js';
import quotationsRouter from './modules/sales/quotations.routes.js';
import ordersRouter from './modules/sales/orders.routes.js';
import inventoryRouter from './modules/inventory/inventory.routes.js';
import procurementRouter from './modules/procurement/procurement.routes.js';
import engineeringRouter from './modules/engineering/engineering.routes.js';
import fulfilmentRouter from './modules/fulfilment/fulfilment.routes.js';
import financeRouter from './modules/finance/finance.routes.js';
import serviceRouter from './modules/service/service.routes.js';
import hrRouter from './modules/hr/hr.routes.js';
import portalRouter from './modules/portal/portal.routes.js';
import aiRouter from './modules/ai/ai.routes.js';
import reportsRouter from './modules/reports/reports.routes.js';
import notificationsRouter from './modules/notifications/notifications.routes.js';
import staffRouter from './modules/staff/staff.routes.js';
import departmentsRouter from './modules/staff/departments.routes.js';
import designationsRouter from './modules/staff/designations.routes.js';
import invitationsRouter from './modules/staff/invitations.routes.js';

import { getDashboardKpis } from './modules/reports/reports.service.js';

const router = Router();

// 1. Unauthenticated Health & Readiness Check
router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'Trivector 360 Enterprise API',
    version: '2.0.0',
    timestamp: new Date().toISOString()
  });
});

// 2. Public Onboarding & Invitations Router (token verification & password setup)
router.use('/invitations', invitationsRouter);

// 3. Authentication Router (includes /login which is unauthenticated)
router.use('/auth', authRouter);

// 4. Authenticated API Modules
router.use(authenticate);

// Staff & Organizational Management
router.use('/staff', staffRouter);
router.use('/departments', departmentsRouter);
router.use('/designations', designationsRouter);
router.use('/hr', hrRouter);

// Core Enterprise Operations Modules
router.use('/crm', crmRouter);
router.use('/customers', customersRouter);
router.use('/quotations', quotationsRouter);
router.use('/orders', ordersRouter);
router.use('/inventory', inventoryRouter);
router.use('/procurement', procurementRouter);
router.use('/engineering', engineeringRouter);
router.use('/fulfilment', fulfilmentRouter);
router.use('/finance', financeRouter);
router.use('/service', serviceRouter);
router.use('/portal', portalRouter);
router.use('/ai', aiRouter);
router.use('/reports', reportsRouter);
router.use('/notifications', notificationsRouter);

// Legacy/Root compatibility alias for Dashboard KPIs
router.get('/dashboard', async (_req, res, next) => {
  try {
    const kpis = await getDashboardKpis();
    res.json(kpis);
  } catch (err) {
    next(err);
  }
});

// Root aliases for direct navigation compatibility
router.use('/leads', crmRouter);
router.use('/products', inventoryRouter);
router.use('/invoices', financeRouter);
router.use('/employees', staffRouter);

export default router;
