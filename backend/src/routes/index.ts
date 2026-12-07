import { Router } from 'express';
import { authRoutes } from './auth.routes';
import { dashboardRoutes } from './dashboard.routes';
import { healthRoutes } from './health.routes';
import { leadsRoutes } from './leads.routes';
import { usersRoutes } from './users.routes';

const routes = Router();

routes.use('/health', healthRoutes);
routes.use('/auth', authRoutes);
routes.use('/users', usersRoutes);
routes.use('/leads', leadsRoutes);
routes.use('/dashboard', dashboardRoutes);

export { routes };
