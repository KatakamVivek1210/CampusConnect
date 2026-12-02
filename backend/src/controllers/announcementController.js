import Announcement from '../models/Announcement.js';
import Notification from '../models/Notification.js';
import Student from '../models/Student.js';
import Faculty from '../models/Faculty.js';
import TeachingAssignment from '../models/TeachingAssignment.js';
import ClassModel from '../models/Class.js';
import User from '../models/User.js';
import { uploadFileBuffer } from '../config/cloudinary.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { buildPaginationMeta, getPaginationParams } from '../utils/pagination.js';
import { recordAuditLog } from '../utils/audit.js';

export const listAnnouncements = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPaginationParams(req.query);
  const filter = {};
  const now = new Date();

  if (req.query.category) filter.category = req.query.category;
  if (req.query.scope) filter.scope = req.query.scope;

  if (req.user.role === 'student') {
    const stu = await Student.findOne({ user: req.user._id }).lean();
    if (!stu) throw new ApiError(404, 'Student profile not found');
    filter.isPublished = true;
    filter.$and = [
      { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
      {
        $or: [
          { scope: 'college' },
          { scope: 'department', department: stu.department },
          ...(stu.classRef ? [{ scope: 'class', classRef: stu.classRef }] : []),
        ],
      },
    ];
  } else if (req.user.role === 'faculty') {
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    const tas = fac ? await TeachingAssignment.find({ faculty: fac._id, isActive: true }).select('classRef').lean() : [];
    const classIds = tas.map((t) => t.classRef);
    filter.$or = [
      { createdBy: req.user._id },
      {
        isPublished: true,
        $and: [
          { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
          {
            $or: [
              { scope: 'college' },
              { scope: 'department', department: req.user.department },
              { scope: 'class', classRef: { $in: classIds } },
            ],
          },
        ],
      },
    ];
  } else if (req.user.role === 'hod') {
    filter.$or = [
      { scope: 'college', isPublished: true },
      { department: req.user.department },
      { createdBy: req.user._id },
    ];
  }

  const [items, total] = await Promise.all([
    Announcement.find(filter)
      .populate('createdBy', 'name role')
      .populate('department', 'name code')
      .populate('classRef', 'name')
      .sort({ isPinned: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Announcement.countDocuments(filter),
  ]);

  const formatted = items.map((a) => {
    const obj = a.toObject();
    obj.isReadByMe = (a.readBy || []).some((id) => String(id) === String(req.user._id));
    obj.readCount = (a.readBy || []).length;
    return obj;
  });

  return sendSuccess(res, {
    message: 'Announcements retrieved',
    data: formatted,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const createAnnouncement = asyncHandler(async (req, res) => {
  const { title, content, category, scope, department, classRef, isPinned, isPublished, expiresAt } = req.body;

  if (!title || !content) throw new ApiError(400, 'Title and content are required');

  const resolvedScope = scope || 'college';
  let resolvedDept = department || null;
  const resolvedClass = classRef || null;

  if (req.user.role === 'hod') {
    if (resolvedScope === 'college') {
      throw new ApiError(403, 'HOD can only publish department or class announcements');
    }
    resolvedDept = req.user.department;
  }

  if (req.user.role === 'faculty') {
    if (resolvedScope !== 'class' || !resolvedClass) {
      throw new ApiError(403, 'Faculty can only publish class-specific announcements');
    }
    const fac = await Faculty.findOne({ user: req.user._id }).lean();
    if (!fac) throw new ApiError(403, 'Faculty profile not found');
    const assigned = await TeachingAssignment.exists({ faculty: fac._id, classRef: resolvedClass, isActive: true });
    if (!assigned) {
      throw new ApiError(403, 'You can only publish announcements for classes you teach');
    }
    const cls = await ClassModel.findById(resolvedClass).lean();
    resolvedDept = cls?.department || req.user.department;
  }

  if (resolvedScope === 'department' && !resolvedDept) {
    throw new ApiError(400, 'Department is required for department-scoped announcements');
  }
  if (resolvedScope === 'class' && !resolvedClass) {
    throw new ApiError(400, 'Class is required for class-scoped announcements');
  }

  let attachmentUrl = '';
  let attachmentName = '';
  if (req.file) {
    const uploaded = await uploadFileBuffer(req.file, 'announcements');
    attachmentUrl = uploaded.url;
    attachmentName = uploaded.originalName;
  }

  const notice = await Announcement.create({
    title,
    content,
    category: category || 'general',
    scope: resolvedScope,
    department: resolvedDept,
    classRef: resolvedClass,
    attachmentUrl,
    attachmentName,
    isPinned: isPinned === true || isPinned === 'true',
    isPublished: isPublished === undefined ? true : isPublished === true || isPublished === 'true',
    expiresAt: expiresAt || null,
    createdBy: req.user._id,
  });

  // Dispatch in-app notifications if published
  if (notice.isPublished) {
    let recipientIds = [];
    if (resolvedScope === 'college') {
      const users = await User.find({ isActive: true, _id: { $ne: req.user._id } }).select('_id').lean();
      recipientIds = users.map((u) => u._id);
    } else if (resolvedScope === 'department' && resolvedDept) {
      const users = await User.find({ isActive: true, department: resolvedDept, _id: { $ne: req.user._id } }).select('_id').lean();
      recipientIds = users.map((u) => u._id);
    } else if (resolvedScope === 'class' && resolvedClass) {
      const stus = await Student.find({ classRef: resolvedClass, isActive: true }).select('user').lean();
      recipientIds = stus.map((s) => s.user);
    }

    if (recipientIds.length > 0) {
      await Notification.insertMany(
        recipientIds.map((uid) => ({
          recipient: uid,
          title: `Notice: ${notice.title}`,
          message: notice.content.slice(0, 140),
          type: 'announcement',
          link: '/student/announcements',
        }))
      );
    }
  }

  await recordAuditLog({
    req,
    action: 'ANNOUNCEMENT_CREATE',
    entityType: 'Announcement',
    entityId: notice._id,
    metadata: { scope: notice.scope, category: notice.category },
  });

  return sendSuccess(res, { statusCode: 201, message: 'Announcement created', data: notice });
});

export const togglePublishAnnouncement = asyncHandler(async (req, res) => {
  const notice = await Announcement.findById(req.params.id);
  if (!notice) throw new ApiError(404, 'Announcement not found');

  if (
    req.user.role !== 'admin' &&
    String(notice.createdBy) !== String(req.user._id) &&
    !(req.user.role === 'hod' && String(notice.department) === String(req.user.department))
  ) {
    throw new ApiError(403, 'Not authorized to modify this announcement');
  }

  if (req.body.isPublished !== undefined) notice.isPublished = Boolean(req.body.isPublished);
  if (req.body.isPinned !== undefined) notice.isPinned = Boolean(req.body.isPinned);
  await notice.save();

  return sendSuccess(res, { message: 'Announcement updated', data: notice });
});

export const markAnnouncementRead = asyncHandler(async (req, res) => {
  const notice = await Announcement.findByIdAndUpdate(
    req.params.id,
    { $addToSet: { readBy: req.user._id } },
    { new: true }
  );
  if (!notice) throw new ApiError(404, 'Announcement not found');
  return sendSuccess(res, { message: 'Marked as read', data: { readCount: notice.readBy.length } });
});

export const deleteAnnouncement = asyncHandler(async (req, res) => {
  const notice = await Announcement.findById(req.params.id);
  if (!notice) throw new ApiError(404, 'Announcement not found');

  if (req.user.role !== 'admin' && String(notice.createdBy) !== String(req.user._id)) {
    throw new ApiError(403, 'Not authorized to delete this announcement');
  }
  await notice.deleteOne();
  return sendSuccess(res, { message: 'Announcement deleted' });
});

// ================= NOTIFICATIONS =================
export const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPaginationParams(req.query);
  const filter = { recipient: req.user._id };
  const [items, total] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
  ]);
  return sendSuccess(res, {
    message: 'Notifications retrieved',
    data: items,
    meta: buildPaginationMeta({ page, limit, total }),
  });
});

export const getUnreadNotificationCount = asyncHandler(async (req, res) => {
  const count = await Notification.countDocuments({ recipient: req.user._id, isRead: false });
  return sendSuccess(res, { message: 'Unread count retrieved', data: { count } });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const notif = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { isRead: true },
    { new: true }
  );
  if (!notif) throw new ApiError(404, 'Notification not found');
  return sendSuccess(res, { message: 'Notification marked read', data: notif });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true });
  return sendSuccess(res, { message: 'All notifications marked as read' });
});
