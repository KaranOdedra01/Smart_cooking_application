/**
 * Pure scheduling-engine boundary.
 *
 * This package must stay independent of Express, Mongoose, Redis, and the
 * system clock. The API and worker adapt persisted documents into these DTOs,
 * inject the current time, and persist the engine's decisions themselves.
 *
 * M0 intentionally ships the interface and types only. The constraint and
 * scoring implementation lands in M3, after cook supply and availability data
 * exist.
 */

export const SCHEDULING_ENGINE_VERSION = '0.0.0-m0' as const;

export interface TimeInterval {
  startAt: string;
  endAt: string;
}

export interface SkillRequirement {
  key: string;
  minProficiency: number;
}

export type TravelSource = 'unit_estimate' | 'zone_estimate' | 'configured_default' | 'fallback';

export interface TravelEstimate {
  fromUnitId: string;
  toUnitId: string;
  minutes: number;
  source: TravelSource;
  usesFallback: boolean;
}

export interface ExistingCommitment extends TimeInterval {
  occurrenceId: string;
  unitId: string;
  zoneId: string;
}

export interface CookCandidateInput {
  cookId: string;
  active: boolean;
  verified: boolean;
  societyIds: string[];
  skills: Array<{ key: string; proficiency: number; verified: boolean }>;
  availabilityWindows: TimeInterval[];
  timeOff: TimeInterval[];
  commitments: ExistingCommitment[];
  limits: {
    maxDailyMinutes: number;
    maxWeeklyMinutes: number;
    maxConsecutiveMinutes: number;
    maxHouseholdsPerDay: number;
  };
}

export interface SchedulingRequest {
  societyId: string;
  unitId: string;
  zoneId: string;
  startAt: string;
  durationMinutes: number;
  requiredSkills: SkillRequirement[];
  preferredCookId?: string;
}

export interface SchedulingContext {
  now: string;
  timezone: string;
  leadTimeMinutes: number;
  maximumAdvanceDays: number;
  travelBufferMinutes: number;
  minimumDurationMinutes: number;
  maximumDurationMinutes: number;
  scoringWeights: Record<string, number>;
  request: SchedulingRequest;
  cooks: CookCandidateInput[];
  travel(fromUnitId: string, toUnitId: string): TravelEstimate;
}

export type SchedulingReasonCode =
  | 'OUTSIDE_AVAILABILITY'
  | 'SKILL_MISMATCH'
  | 'TRAVEL_CONFLICT'
  | 'OVERLAP'
  | 'WORKLOAD_LIMIT'
  | 'SOCIETY_MISMATCH'
  | 'CROSS_SOCIETY_TRAVEL_UNAVAILABLE'
  | 'LEAD_TIME'
  | 'DURATION_INVALID';

export interface CandidateScoreBreakdown {
  skill: number;
  travel: number;
  workload: number;
  rating: number;
  availability: number;
  reliability: number;
  fairness: number;
}

export interface CandidateResult {
  cookId: string;
  score: number;
  breakdown: CandidateScoreBreakdown;
  travelBefore: TravelEstimate;
  travelAfter: TravelEstimate;
  warnings: SchedulingReasonCode[];
}

export interface ValidationResult {
  valid: boolean;
  reasons: SchedulingReasonCode[];
}

export interface SchedulingEngine {
  readonly version: typeof SCHEDULING_ENGINE_VERSION;
  findCandidates(context: SchedulingContext): CandidateResult[];
  validateAssignment(
    context: SchedulingContext,
    cookId: string,
    occurrence: TimeInterval,
  ): ValidationResult;
}

export class SchedulingEngineNotImplementedError extends Error {
  constructor(operation: string) {
    super(
      `Scheduling operation "${operation}" is not implemented in M0. ` +
        'The constraint engine is scheduled for M3.',
    );
    this.name = 'SchedulingEngineNotImplementedError';
  }
}

/**
 * The M3 implementation will replace this scaffold. Keeping the factory here
 * gives the server a stable import surface from day one.
 */
export function createSchedulingEngine(): SchedulingEngine {
  return {
    version: SCHEDULING_ENGINE_VERSION,
    findCandidates() {
      throw new SchedulingEngineNotImplementedError('findCandidates');
    },
    validateAssignment() {
      throw new SchedulingEngineNotImplementedError('validateAssignment');
    },
  };
}
