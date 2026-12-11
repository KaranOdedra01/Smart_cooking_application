import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';

export const SOCIETY_STATUSES = ['active', 'suspended', 'archived'] as const;
export type SocietyStatus = (typeof SOCIETY_STATUSES)[number];

export function normalizeSocietyName(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

const societySchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    normalizedName: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 160,
      index: true,
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 160,
    },
    address: { type: String, trim: true, maxlength: 240, default: null },
    city: { type: String, trim: true, maxlength: 120, default: null },
    state: { type: String, trim: true, maxlength: 120, default: null },
    postalCode: { type: String, trim: true, maxlength: 20, default: null },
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

societySchema.pre('validate', function deriveNormalizedName(next) {
  if (!this.normalizedName && this.name) {
    this.normalizedName = normalizeSocietyName(this.name);
  }
  next();
});

societySchema.index({ slug: 1 }, { unique: true, sparse: true });
societySchema.index({ normalizedName: 1, city: 1 });

export type SocietyRecord = InferSchemaType<typeof societySchema>;
export type SocietyDocument = HydratedDocument<SocietyRecord>;

export const Society: Model<SocietyRecord> =
  (mongoose.models.Society as Model<SocietyRecord> | undefined) ??
  mongoose.model<SocietyRecord>('Society', societySchema);
