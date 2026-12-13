/** Dashboard sections that are not built yet, and what each will do. Remove an entry when it ships. */
export const UPCOMING_SECTIONS = {
  services: {
    title: 'Services',
    phase: 2,
    summary:
      'A service is a product you license. Keys, tiers and device rules are set per service.',
    points: [
      'Key format and default validity',
      'Device binding policy and self-reset cooldown',
      'Minimum tier',
    ],
  },
  scripts: {
    title: 'Scripts',
    phase: 2,
    summary:
      'Upload Luau sources with versioning. Sources are encrypted at rest and never publicly reachable.',
    points: [
      'Versions with publish and rollback',
      'Enable or disable delivery instantly',
      'Execution history',
    ],
  },
  keys: {
    title: 'Keys',
    phase: 2,
    summary: 'Generate, search and manage license keys.',
    points: [
      'Bulk generation with custom formats',
      'Expiry, use limits and tiers',
      'Revoke, suspend and reset devices',
    ],
  },
  users: {
    title: 'Users',
    phase: 2,
    summary: 'The people holding your keys, with their devices and history.',
    points: ['Discord-linked identities', 'Device bans', 'Per-user key history'],
  },
  sessions: {
    title: 'Sessions',
    phase: 3,
    summary: 'Live view of every running session, updated in real time.',
    points: ['Active sessions and history', 'Terminate a session instantly', 'Execution events'],
  },
  monetization: {
    title: 'Monetization',
    phase: 4,
    summary: 'Key flows with ordered checkpoints from ad-link providers.',
    points: [
      'Linkvertise, Work.ink and more',
      'Clear “provider-verified” vs “return-link only” labels',
      'Fraud controls',
    ],
  },
  analytics: {
    title: 'Analytics',
    phase: 6,
    summary: 'Executions, unique devices, key issuance and flow conversion over time.',
    points: ['Per service, script and provider', 'Retention follows your plan', 'Exportable'],
  },
  api: {
    title: 'API',
    phase: 3,
    summary: 'Scoped API tokens and the REST API reference.',
    points: [
      'Tokens shown once, stored hashed',
      'Per-token scopes and expiry',
      'OpenAPI documentation',
    ],
  },
  discord: {
    title: 'Discord',
    phase: 5,
    summary: 'Run key and script operations from your Discord server.',
    points: [
      'Server linking',
      'Slash commands with role gates',
      'Audit mirroring to a log channel',
    ],
  },
  billing: {
    title: 'Billing',
    phase: 6,
    summary: 'Plans, usage and invoices, powered by Stripe.',
    points: [
      'Upgrade or downgrade any time',
      'Usage against your plan limits',
      'Invoices and payment methods',
    ],
  },
} as const;

export type UpcomingSection = keyof typeof UPCOMING_SECTIONS;
