import { AuditLog, type AuditAction, type AuditTargetType } from '../models';

export interface AuditEntry {
  actorUserId: string | null;
  societyId?: string | null;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId?: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Append-only audit writer. Only IDs, action codes, and non-secret metadata are
 * recorded; passwords, tokens, and their hashes must never be passed here.
 */
export async function recordAudit(entry: AuditEntry): Promise<void> {
  await AuditLog.create({
    actorUserId: entry.actorUserId,
    societyId: entry.societyId ?? null,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId ?? null,
    reason: entry.reason ?? null,
    metadata: entry.metadata,
    createdAt: new Date(),
  });
}
