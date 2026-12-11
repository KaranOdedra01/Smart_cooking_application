import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';

export const SOCIETY_CONFIGURATION_DEFAULTS = {
  timezone: 'Asia/Kolkata',
  defaultCurrency: 'INR',
  defaultPrepMinutes: 60,
  maxBookingsPerCookPerDay: 6,
  serviceStartMinute: 7 * 60,
  serviceEndMinute: 22 * 60,
} as const;

const societyConfigurationSchema = new Schema(
  {
    societyId: {
      type: Schema.Types.ObjectId,
      ref: 'Society',
      required: true,
    },
    timezone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 64,
      default: SOCIETY_CONFIGURATION_DEFAULTS.timezone,
    },
    defaultCurrency: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: /^[A-Z]{3}$/,
      default: SOCIETY_CONFIGURATION_DEFAULTS.defaultCurrency,
    },
    defaultPrepMinutes: {
      type: Number,
      required: true,
      min: 5,
      max: 600,
      default: SOCIETY_CONFIGURATION_DEFAULTS.defaultPrepMinutes,
    },
    maxBookingsPerCookPerDay: {
      type: Number,
      required: true,
      min: 1,
      max: 48,
      default: SOCIETY_CONFIGURATION_DEFAULTS.maxBookingsPerCookPerDay,
    },
    serviceStartMinute: {
      type: Number,
      required: true,
      min: 0,
      max: 1439,
      default: SOCIETY_CONFIGURATION_DEFAULTS.serviceStartMinute,
    },
    serviceEndMinute: {
      type: Number,
      required: true,
      min: 1,
      max: 1440,
      default: SOCIETY_CONFIGURATION_DEFAULTS.serviceEndMinute,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

societyConfigurationSchema.index({ societyId: 1 }, { unique: true });

export type SocietyConfigurationRecord = InferSchemaType<typeof societyConfigurationSchema>;
export type SocietyConfigurationDocument = HydratedDocument<SocietyConfigurationRecord>;

export const SocietyConfiguration: Model<SocietyConfigurationRecord> =
  (mongoose.models.SocietyConfiguration as Model<SocietyConfigurationRecord> | undefined) ??
  mongoose.model<SocietyConfigurationRecord>('SocietyConfiguration', societyConfigurationSchema);
