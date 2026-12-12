import express from 'express';
import {
  addWebsite,
  getUserWebsites,
  getWebsiteHistory,
  triggerManualCheck,
  deleteWebsite,
} from '../controllers/websiteController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Every website route requires a valid logged-in user token
router.use(protect);

router.route('/').get(getUserWebsites).post(addWebsite);
router.get('/:id/history', getWebsiteHistory);
router.post('/:id/check', triggerManualCheck);
router.delete('/:id', deleteWebsite);

export default router;