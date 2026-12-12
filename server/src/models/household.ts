import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';

export const HOUSEHOLD_STATUSES = ['active', 'archived'] as const;
export type HouseholdStatus = (typeof HOUSEHOLD_STATUSES)[number];

const householdSchema = new Schema(
  {
    societyId: {
      type: Schema.Types.ObjectId,
      ref: 'Society',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    unitLabel: {
      type: String,
      trim: true,
      maxlength: 60,
      default: null,
    },
    addressLine: {
      type: String,
      trim: true,
      maxlength: 240,
      default: null,
    },
    status: {
      type: String,
      enum: HOUSEHOLD_STATUSES,
      default: 'active',
      required: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    archivedBy: {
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

// Households are always queried within a single society. The compound indexes
// keep society-scoped listings and lookups cheap while the unique-free design
// still allows two households to share a name (families may repeat labels).
householdSchema.index({ societyId: 1, status: 1, createdAt: 1 });
householdSchema.index({ societyId: 1, name: 1 });
householdSchema.index({ createdBy: 1 });

export type HouseholdRecord = InferSchemaType<typeof householdSchema>;
export type HouseholdDocument = HydratedDocument<HouseholdRecord>;

export const Household: Model<HouseholdRecord> =
  (mongoose.models.Household as Model<HouseholdRecord> | undefined) ??
  mongoose.model<HouseholdRecord>('Household', householdSchema);
