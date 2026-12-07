import { Router } from 'express';
import { leadController } from '../controllers/lead.controller';
import { ensureAuthenticated } from '../middlewares/ensureAuthenticated';
import { ensureRole } from '../middlewares/ensureRole';

const leadsRoutes = Router();

leadsRoutes.use(ensureAuthenticated);

leadsRoutes.get('/', leadController.list);
leadsRoutes.post('/', leadController.create);
leadsRoutes.patch('/:id', leadController.update);
leadsRoutes.patch('/:id/owner', ensureRole('GESTOR'), leadController.updateOwner);
leadsRoutes.patch('/:id/stage', leadController.updateStage);
leadsRoutes.delete('/:id', ensureRole('GESTOR'), leadController.remove);

export { leadsRoutes };
