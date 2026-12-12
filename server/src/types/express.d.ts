import type { AuthContext } from '../auth/types';
import type { HouseholdContext } from '../households/types';
import type { SocietyContext } from '../societies/types';

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      society?: SocietyContext;
      household?: HouseholdContext;
    }
  }
}

export {};
