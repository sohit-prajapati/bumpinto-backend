import { Router } from 'express';
import { requireAuth } from '../middlewares/auth';
import * as eventController from '../controllers/eventController';

const router = Router();

router.use(requireAuth);

// { title, description, category, location: { label, city, lat?, lng? }, photoUrl?, startsAt, endsAt?, capacity }
router.post('/events',              eventController.createEvent);
router.get('/events',               eventController.listEvents);       // ?city=&limit=&offset=
router.get('/events/mine',          eventController.listMyEvents);
router.get('/events/:id',           eventController.getEvent);
router.post('/events/:id/register', eventController.register);
router.post('/events/:id/cancel',   eventController.cancelRegistration);
router.post('/events/:id/cancel-event', eventController.cancelEvent); // host-only

export default router;
