import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';

export const SOCIETY_STATUSES = ['active', 'suspended'] as const;
export type SocietyStatus = (typeof SOCIETY_STATUSES)[number];

const societySchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 160,
    },
    status: {
      type: String,
      enum: SOCIETY_STATUSES,
      default: 'active',
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

societySchema.index({ slug: 1 }, { unique: true });

export type SocietyRecord = InferSchemaType<typeof societySchema>;
export type SocietyDocument = HydratedDocument<SocietyRecord>;

export const Society: Model<SocietyRecord> =
  (mongoose.models.Society as Model<SocietyRecord> | undefined) ??
  mongoose.model<SocietyRecord>('Society', societySchema);
