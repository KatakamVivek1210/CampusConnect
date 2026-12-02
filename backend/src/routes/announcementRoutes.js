import { Router } from 'express';
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
  markAnnouncementRead,
  togglePublishAnnouncement,
} from '../controllers/announcementController.js';
import { authorize, protect } from '../middleware/auth.js';
import { uploadDocument } from '../middleware/upload.js';

const router = Router();
router.use(protect);

router.get('/', listAnnouncements);
router.post('/', authorize('admin', 'hod', 'faculty'), uploadDocument.single('attachment'), createAnnouncement);
router.patch('/:id', authorize('admin', 'hod', 'faculty'), togglePublishAnnouncement);
router.post('/:id/read', markAnnouncementRead);
router.delete('/:id', authorize('admin', 'hod', 'faculty'), deleteAnnouncement);

export default router;
