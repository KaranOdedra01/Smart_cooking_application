import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';

/**
 * Single-document guard that makes first-society bootstrap a one-time
 * operation. The fixed key has a unique index, so concurrent bootstrap
 * requests fail closed instead of creating multiple initial administrators.
 */
export const BOOTSTRAP_KEYS = ['initial_society'] as const;
export type BootstrapKey = (typeof BOOTSTRAP_KEYS)[number];

const bootstrapStateSchema = new Schema(
  {
    key: {
      type: String,
      enum: BOOTSTRAP_KEYS,
      required: true,
    },
    societyId: {
      type: Schema.Types.ObjectId,
      ref: 'Society',
      required: true,
    },
    actorUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    completedAt: {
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

bootstrapStateSchema.index({ key: 1 }, { unique: true });

export type BootstrapStateRecord = InferSchemaType<typeof bootstrapStateSchema>;
export type BootstrapStateDocument = HydratedDocument<BootstrapStateRecord>;

export const BootstrapState: Model<BootstrapStateRecord> =
  (mongoose.models.BootstrapState as Model<BootstrapStateRecord> | undefined) ??
  mongoose.model<BootstrapStateRecord>('BootstrapState', bootstrapStateSchema);
