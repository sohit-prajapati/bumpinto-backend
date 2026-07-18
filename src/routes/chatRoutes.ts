import { Router } from 'express';
import { requireAuth } from '../middlewares/auth';
import * as chatController from '../controllers/chatController';

const router = Router();

router.use(requireAuth);

// Start or retrieve a conversation with another user
router.post('/',                                       chatController.startConversation);
// List all conversations for the current user
router.get('/',                                        chatController.listConversations);
// Paginated message history  ?limit=30&cursor=<messageId>
router.get('/:conversationId/messages',                chatController.getMessages);
// Soft-delete a conversation (only for the requesting user)
router.delete('/:conversationId',                      chatController.deleteConversation);
// Delete (unsend) a single message the user sent
router.delete('/:conversationId/messages/:messageId',  chatController.deleteMessage);

export default router;
