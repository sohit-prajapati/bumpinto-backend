import { Router } from 'express';
import authRoutes from './authRoutes';
import chatRoutes from './chatRoutes';
import matchRoutes from './matchRoutes';
import safetyRoutes from './safetyRoutes';
import userRoutes from './userRoutes';
import proximityRoutes from './proximityRoutes';
import trustedContactRoutes from './trustedContactRoutes';
import safeDateRoutes from './safeDateRoutes';
import billingRoutes from './billingRoutes';
import boostRoutes from './boostRoutes';
import deviceRoutes from './deviceRoutes';
import uploadRoutes from './uploadRoutes';
import adminRoutes from './adminRoutes';
import eventRoutes from './eventRoutes';

const router = Router();

router.use('/auth',  authRoutes);
router.use('/admin', adminRoutes);
// Mounted before the auth-gated "/" routers below — each of those applies its own
// blanket requireAuth with no path restriction, so it intercepts every request that
// reaches it (matched or not) and would 401 this unauthenticated pre-signup route.
router.use('/',      uploadRoutes);         // /uploads/sign
router.use('/chats', chatRoutes);
router.use('/users', userRoutes);
router.use('/',      safetyRoutes);         // /blocks, /reports
router.use('/',      matchRoutes);          // /discovery, /swipes, /matches, /likes
router.use('/',      proximityRoutes);      // /crossed-paths
router.use('/',      trustedContactRoutes); // /trusted-contacts
router.use('/',      safeDateRoutes);       // /dates
router.use('/',      billingRoutes);        // /billing/*
router.use('/',      boostRoutes);          // /boost/*
router.use('/',      deviceRoutes);         // /devices
router.use('/',      eventRoutes);          // /events

export default router;
