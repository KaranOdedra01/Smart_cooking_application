import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';

export const SESSION_REVOKE_REASONS = [
  'logout',
  'logout_all',
  'rotated',
  'reuse_detected',
  'account_unavailable',
] as const;
export type SessionRevokeReason = (typeof SESSION_REVOKE_REASONS)[number];

const deviceInfoSchema = new Schema(
  {
    platform: {
      type: String,
      enum: ['android', 'ios', 'web', 'unknown'],
      default: 'unknown',
    },
    appVersion: { type: String, trim: true, maxlength: 40 },
    deviceName: { type: String, trim: true, maxlength: 120 },
  },
  { _id: false },
);

const sessionSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    refreshTokenHash: {
      type: String,
      required: true,
      select: false,
    },
    tokenFamilyId: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedReason: {
      type: String,
      enum: SESSION_REVOKE_REASONS,
      default: null,
    },
    replacedBySessionId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    lastUsedAt: {
      type: Date,
      required: true,
    },
    deviceInfo: {
      type: deviceInfoSchema,
      default: undefined,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

sessionSchema.index({ refreshTokenHash: 1 }, { unique: true });
sessionSchema.index({ tokenFamilyId: 1 });
sessionSchema.index({ userId: 1, revokedAt: 1 });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type SessionRecord = InferSchemaType<typeof sessionSchema>;
export type SessionDocument = HydratedDocument<SessionRecord>;

export const Session: Model<SessionRecord> =
  (mongoose.models.Session as Model<SessionRecord> | undefined) ??
  mongoose.model<SessionRecord>('Session', sessionSchema);
