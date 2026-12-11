import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';

/**
 * Non-authoritative pointer to the society a user last selected. It is a
 * convenience preference only; every use re-validates an active membership.
 */
const activeSocietySelectionSchema = new Schema(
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
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

activeSocietySelectionSchema.index({ userId: 1 }, { unique: true });

export type ActiveSocietySelectionRecord = InferSchemaType<typeof activeSocietySelectionSchema>;
export type ActiveSocietySelectionDocument = HydratedDocument<ActiveSocietySelectionRecord>;

export const ActiveSocietySelection: Model<ActiveSocietySelectionRecord> =
  (mongoose.models.ActiveSocietySelection as Model<ActiveSocietySelectionRecord> | undefined) ??
  mongoose.model<ActiveSocietySelectionRecord>(
    'ActiveSocietySelection',
    activeSocietySelectionSchema,
  );
