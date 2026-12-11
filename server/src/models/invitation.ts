import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';

import { MEMBERSHIP_ROLES } from './society-membership';

export const INVITATION_STATUSES = ['pending', 'accepted', 'revoked', 'expired'] as const;
export type InvitationStatus = (typeof INVITATION_STATUSES)[number];

const invitationSchema = new Schema(
  {
    societyId: {
      type: Schema.Types.ObjectId,
      ref: 'Society',
      required: true,
    },
    normalizedEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    intendedRole: {
      type: String,
      enum: MEMBERSHIP_ROLES,
      required: true,
    },
    tokenHash: {
      type: String,
      required: true,
      select: false,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    acceptedAt: { type: Date, default: null },
    acceptedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    revokedAt: { type: Date, default: null },
    invitedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

invitationSchema.index({ tokenHash: 1 }, { unique: true });
invitationSchema.index({ societyId: 1, normalizedEmail: 1, acceptedAt: 1, revokedAt: 1 });
invitationSchema.index({ societyId: 1, createdAt: -1 });
invitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type InvitationRecord = InferSchemaType<typeof invitationSchema>;
export type InvitationDocument = HydratedDocument<InvitationRecord>;

export const Invitation: Model<InvitationRecord> =
  (mongoose.models.Invitation as Model<InvitationRecord> | undefined) ??
  mongoose.model<InvitationRecord>('Invitation', invitationSchema);
