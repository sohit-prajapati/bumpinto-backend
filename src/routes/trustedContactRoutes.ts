import { Router } from 'express';
import { requireAuth } from '../middlewares/auth';
import * as trustedContactController from '../controllers/trustedContactController';

const router = Router();

router.use(requireAuth);

router.post('/trusted-contacts',    trustedContactController.addContact);    // { name, phone?, email?, relationship? }
router.get('/trusted-contacts',     trustedContactController.listContacts);
router.delete('/trusted-contacts/:id', trustedContactController.removeContact);

export default router;
