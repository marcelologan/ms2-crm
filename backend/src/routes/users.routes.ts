import { Router } from 'express';
import { userController } from '../controllers/user.controller';
import { ensureAuthenticated } from '../middlewares/ensureAuthenticated';
import { ensureRole } from '../middlewares/ensureRole';

const usersRoutes = Router();

usersRoutes.use(ensureAuthenticated, ensureRole('GESTOR'));

usersRoutes.get('/', userController.list);
usersRoutes.post('/', userController.create);
usersRoutes.patch('/:id/status', userController.updateStatus);

export { usersRoutes };
