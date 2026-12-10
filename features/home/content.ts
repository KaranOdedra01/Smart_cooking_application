export type RoleKey = 'resident' | 'cook' | 'admin';

export interface RoleSummary {
  key: RoleKey;
  title: string;
  description: string;
}

export const roleSummaries: RoleSummary[] = [
  {
    key: 'resident',
    title: 'Resident',
    description:
      'Choose a verified cook, pick a time that fits your household, and share cooking instructions for your own kitchen.',
  },
  {
    key: 'cook',
    title: 'Cook',
    description:
      'Publish availability and skills, receive visits that respect travel time, and manage each household booking from one schedule.',
  },
  {
    key: 'admin',
    title: 'Society admin',
    description:
      'Verify cooks, configure society rules, monitor conflicts, and keep every household booking accountable.',
  },
];

export interface CapabilitySummary {
  key: string;
  title: string;
  description: string;
}

export const capabilitySummaries: CapabilitySummary[] = [
  {
    key: 'verified-network',
    title: 'Verified cook network',
    description: 'Cooks are reviewed by the society before they can receive bookings.',
  },
  {
    key: 'travel-aware',
    title: 'Travel-aware scheduling',
    description:
      'Every assignment accounts for the walk between households, not just cooking time.',
  },
  {
    key: 'recurring',
    title: 'Recurring plans',
    description: 'Set a weekly cooking pattern and let the platform materialise it safely.',
  },
  {
    key: 'backup-cover',
    title: 'Backup cover',
    description: 'When a cook cancels, eligible replacements are offered the slot automatically.',
  },
];

export interface FoundationCheck {
  key: string;
  label: string;
  detail: string;
}

export const foundationChecks: FoundationCheck[] = [
  {
    key: 'mobile',
    label: 'Mobile shell',
    detail: 'Expo Router, theme tokens, and reusable UI primitives.',
  },
  {
    key: 'api',
    label: 'API foundation',
    detail: 'Express, validated environment, logging, and health checks.',
  },
  {
    key: 'contracts',
    label: 'Shared contracts',
    detail: 'Typed schemas shared across the app and backend.',
  },
  {
    key: 'scheduling',
    label: 'Scheduling scaffold',
    detail: 'A pure package boundary ready for the constraint engine.',
  },
];
