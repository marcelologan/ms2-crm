import { Router } from 'express';
import { dashboardController } from '../controllers/dashboard.controller';
import { ensureAuthenticated } from '../middlewares/ensureAuthenticated';

const dashboardRoutes = Router();

dashboardRoutes.use(ensureAuthenticated);

dashboardRoutes.get('/metrics', dashboardController.getMetrics);

export { dashboardRoutes };
