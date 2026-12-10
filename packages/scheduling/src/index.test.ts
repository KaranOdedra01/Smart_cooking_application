import { describe, expect, it } from 'vitest';

import {
  SCHEDULING_ENGINE_VERSION,
  SchedulingEngineNotImplementedError,
  createSchedulingEngine,
} from './index';

describe('scheduling engine scaffold', () => {
  it('exposes a stable version marker', () => {
    expect(SCHEDULING_ENGINE_VERSION).toBe('0.0.0-m0');
    expect(createSchedulingEngine().version).toBe(SCHEDULING_ENGINE_VERSION);
  });

  it('fails loudly instead of returning mock assignments in M0', () => {
    const engine = createSchedulingEngine();

    expect(() => engine.findCandidates({} as never)).toThrow(SchedulingEngineNotImplementedError);
    expect(() => engine.validateAssignment({} as never, 'cook-1', {} as never)).toThrow(
      SchedulingEngineNotImplementedError,
    );
  });
});
