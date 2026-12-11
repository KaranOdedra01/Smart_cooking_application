import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';

export const MEMBERSHIP_ROLES = ['resident', 'cook', 'admin'] as const;
export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

export const MEMBERSHIP_STATUSES = ['pending', 'active', 'suspended', 'removed'] as const;
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

const societyMembershipSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    societyId: {
      type: Schema.Types.ObjectId,
      ref: 'Society',
      required: true,
    },
    role: {
      type: String,
      enum: MEMBERSHIP_ROLES,
      required: true,
    },
    status: {
      type: String,
      enum: MEMBERSHIP_STATUSES,
      default: 'active',
      required: true,
    },
    joinedAt: {
      type: Date,
      default: null,
    },
    invitedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

societyMembershipSchema.index({ userId: 1, societyId: 1 }, { unique: true });
societyMembershipSchema.index({ societyId: 1, role: 1, status: 1 });
societyMembershipSchema.index({ userId: 1, status: 1 });
societyMembershipSchema.index({ societyId: 1, status: 1, role: 1 });

export type SocietyMembershipRecord = InferSchemaType<typeof societyMembershipSchema>;
export type SocietyMembershipDocument = HydratedDocument<SocietyMembershipRecord>;

export const SocietyMembership: Model<SocietyMembershipRecord> =
  (mongoose.models.SocietyMembership as Model<SocietyMembershipRecord> | undefined) ??
  mongoose.model<SocietyMembershipRecord>('SocietyMembership', societyMembershipSchema);
