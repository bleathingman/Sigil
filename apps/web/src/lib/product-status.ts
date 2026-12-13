/**
 * Availability of each product capability, shown on the landing page.
 * Flip a status only when the feature is implemented and its exit criteria pass (ROADMAP.md).
 */
export type FeatureStatus = 'available' | 'in-development';

export const PRODUCT_FEATURES: {
  title: string;
  body: string;
  status: FeatureStatus;
}[] = [
  {
    title: 'Keys you cannot guess',
    body: 'CSPRNG keys with at least 96 bits of entropy, custom formats, expiry, use limits and tiers. Stored only as peppered hashes.',
    status: 'in-development',
  },
  {
    title: 'Device binding',
    body: 'Bind a key to one or more devices on first use. Resets are logged, and end users can self-reset on a cooldown you choose.',
    status: 'in-development',
  },
  {
    title: 'Server-gated delivery',
    body: 'Sources are encrypted at rest and only served to a validated, live session — never from a public URL.',
    status: 'in-development',
  },
  {
    title: 'Live sessions',
    body: 'See who is running what, right now. Terminate a session or revoke a key and it stops on the next heartbeat.',
    status: 'in-development',
  },
  {
    title: 'Key flows',
    body: 'Ordered monetization checkpoints. Each provider is labelled with whether completion is actually verified.',
    status: 'in-development',
  },
  {
    title: 'API, SDK & Discord',
    body: 'Scoped API tokens, a typed Luau SDK, and a Discord bot that uses the same permissions as the dashboard.',
    status: 'in-development',
  },
  {
    title: 'Teams & roles',
    body: 'Workspaces with owners, admins, developers, support and viewers. Every change lands in an audit log.',
    status: 'available',
  },
];

export const SECURITY_CLAIMS: { claim: string; holds: 'yes' | 'partly' | 'no'; why: string }[] = [
  {
    claim: 'Source is never served without a valid, active session',
    holds: 'yes',
    why: 'Delivery happens server-side, after the full validation pipeline.',
  },
  {
    claim: 'A leaked database does not leak usable keys',
    holds: 'yes',
    why: 'Keys, tokens and device IDs are stored as HMAC-SHA256 digests under a server-side pepper.',
  },
  {
    claim: 'Revocation takes effect on the next heartbeat',
    holds: 'yes',
    why: 'Session state is re-checked on the server every heartbeat.',
  },
  {
    claim: 'Device binding stops key sharing',
    holds: 'partly',
    why: 'It stops casual sharing. Device identifiers come from the client, so a determined attacker can spoof one.',
  },
  {
    claim: 'A valid key holder cannot copy delivered code',
    holds: 'no',
    why: 'Anything that runs on a client can be dumped. Obfuscation and leak attribution raise the cost; they do not prevent it.',
  },
];
