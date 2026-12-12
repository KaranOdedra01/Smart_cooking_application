import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';

export const HOUSEHOLD_MEMBER_ROLES = ['owner', 'member'] as const;
export type HouseholdMemberRole = (typeof HOUSEHOLD_MEMBER_ROLES)[number];

export const HOUSEHOLD_MEMBER_STATUSES = ['active', 'removed'] as const;
export type HouseholdMemberStatus = (typeof HOUSEHOLD_MEMBER_STATUSES)[number];

const householdMemberSchema = new Schema(
  {
    householdId: {
      type: Schema.Types.ObjectId,
      ref: 'Household',
      required: true,
    },
    // Denormalised for society-scoped queries and defence-in-depth: every
    // household membership is bound to the household's society.
    societyId: {
      type: Schema.Types.ObjectId,
      ref: 'Society',
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: HOUSEHOLD_MEMBER_ROLES,
      default: 'member',
      required: true,
    },
    status: {
      type: String,
      enum: HOUSEHOLD_MEMBER_STATUSES,
      default: 'active',
      required: true,
    },
    joinedAt: {
      type: Date,
      default: null,
    },
    addedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    removedAt: {
      type: Date,
      default: null,
    },
    removedBy: {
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

// One membership row per (household, user). Removed rows are retained so a
// re-add reactivates the same row instead of creating duplicates.
householdMemberSchema.index({ householdId: 1, userId: 1 }, { unique: true });
householdMemberSchema.index({ householdId: 1, status: 1, role: 1 });
householdMemberSchema.index({ userId: 1, status: 1 });
householdMemberSchema.index({ societyId: 1, status: 1 });

export type HouseholdMemberRecord = InferSchemaType<typeof householdMemberSchema>;
export type HouseholdMemberDocument = HydratedDocument<HouseholdMemberRecord>;

export const HouseholdMember: Model<HouseholdMemberRecord> =
  (mongoose.models.HouseholdMember as Model<HouseholdMemberRecord> | undefined) ??
  mongoose.model<HouseholdMemberRecord>('HouseholdMember', householdMemberSchema);
