import AuditLog from '../models/AuditLog.js';

export const recordAuditLog = async ({
  req = null,
  actor = null,
  actorRole = null,
  action,
  entityType,
  entityId = null,
  metadata = {},
  session = null,
}) => {
  try {
    const doc = {
      actor: actor || req?.user?._id || null,
      actorRole: actorRole || req?.user?.role || 'system',
      action,
      entityType,
      entityId: entityId ? String(entityId) : null,
      metadata,
      ipAddress: req?.ip || null,
      userAgent: req?.get?.('user-agent') || null,
    };

    if (session) {
      await AuditLog.create([doc], { session });
    } else {
      await AuditLog.create(doc);
    }
  } catch (err) {
    // Audit log errors should never leak secrets or crash non-critical paths
    if (process.env.NODE_ENV !== 'test') {
      console.error('[AuditLog] Failed to record:', err.message);
    }
  }
};
