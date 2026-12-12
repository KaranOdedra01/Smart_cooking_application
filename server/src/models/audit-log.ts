import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';

export const AUDIT_ACTIONS = [
  'society.created',
  'society.status_changed',
  'society.bootstrap_completed',
  'membership.invited',
  'membership.invitation_accepted',
  'membership.invitation_revoked',
  'membership.role_changed',
  'membership.status_changed',
  'membership.suspended',
  'membership.reactivated',
  'membership.removed',
  'society_admin.added',
  'society_admin.removed',
  'household.created',
  'household.updated',
  'household.archived',
  'household_member.added',
  'household_member.role_changed',
  'household_member.removed',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const AUDIT_TARGET_TYPES = [
  'society',
  'membership',
  'invitation',
  'user',
  'bootstrap',
  'household',
  'household_member',
] as const;
export type AuditTargetType = (typeof AUDIT_TARGET_TYPES)[number];

const auditLogSchema = new Schema(
  {
    actorUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    societyId: {
      type: Schema.Types.ObjectId,
      ref: 'Society',
      default: null,
    },
    action: {
      type: String,
      enum: AUDIT_ACTIONS,
      required: true,
    },
    targetType: {
      type: String,
      enum: AUDIT_TARGET_TYPES,
      required: true,
    },
    targetId: {
      type: String,
      default: null,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    createdAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
  },
  {
    timestamps: false,
    versionKey: false,
  },
);

auditLogSchema.index({ societyId: 1, createdAt: -1 });
auditLogSchema.index({ actorUserId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ targetType: 1, targetId: 1 });

export type AuditLogRecord = InferSchemaType<typeof auditLogSchema>;
export type AuditLogDocument = HydratedDocument<AuditLogRecord>;

export const AuditLog: Model<AuditLogRecord> =
  (mongoose.models.AuditLog as Model<AuditLogRecord> | undefined) ??
  mongoose.model<AuditLogRecord>('AuditLog', auditLogSchema);
