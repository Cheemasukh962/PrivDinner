// All stub data — no backend required

export const STUB_CALL_EVENTS = [
  {
    id: 'ce-001',
    sessionId: 'demo',
    role: 'system' as const,
    text: 'Call connected. Intake agent online.',
    createdAt: new Date(Date.now() - 90000).toISOString(),
    leg: 'intake' as const,
  },
  {
    id: 'ce-002',
    sessionId: 'demo',
    role: 'agent' as const,
    text: "Hi! I'm finding private dining venues for you. Where is your event starting from?",
    createdAt: new Date(Date.now() - 80000).toISOString(),
    leg: 'intake' as const,
  },
  {
    id: 'ce-003',
    sessionId: 'demo',
    role: 'human' as const,
    text: "We're at 560 20th St — the Intern Expo. About 30 people, steak dinner, 15 minute walk.",
    createdAt: new Date(Date.now() - 70000).toISOString(),
    leg: 'intake' as const,
  },
  {
    id: 'ce-004',
    sessionId: 'demo',
    role: 'agent' as const,
    text: 'Perfect — 30 seated, steak, 15 min walk from 560 20th. Any date in mind?',
    createdAt: new Date(Date.now() - 60000).toISOString(),
    leg: 'intake' as const,
  },
  {
    id: 'ce-005',
    sessionId: 'demo',
    role: 'human' as const,
    text: 'Tonight if possible, otherwise tomorrow.',
    createdAt: new Date(Date.now() - 50000).toISOString(),
    leg: 'intake' as const,
  },
  {
    id: 'ce-006',
    sessionId: 'demo',
    role: 'agent' as const,
    text: 'Got it. Searching now…',
    createdAt: new Date(Date.now() - 45000).toISOString(),
    leg: 'intake' as const,
  },
];

export const STUB_AGENT_EVENTS = [
  {
    id: 'ae-001',
    sessionId: 'demo',
    kind: 'log' as const,
    text: 'Intake complete — brief extracted, starting venue search',
    createdAt: new Date(Date.now() - 48000).toISOString(),
  },
  {
    id: 'ae-002',
    sessionId: 'demo',
    kind: 'search' as const,
    text: 'Searching steak, 30 seated, 15 min walk from 560 20th St',
    createdAt: new Date(Date.now() - 44000).toISOString(),
  },
  {
    id: 'ae-003',
    sessionId: 'demo',
    kind: 'ranked' as const,
    text: 'Ranked 5 venues · 3 ruled out (too small, closed, outside walk)',
    createdAt: new Date(Date.now() - 40000).toISOString(),
  },
];

export const STUB_BRIEF = {
  where: 'Intern Expo, 560 20th St',
  headcount: 30,
  format: 'Seated dinner',
  commute: 'Walk · 15 min',
  cuisineVibe: 'Steak',
  date: null as string | null,
};

export const STUB_RESULTS = [
  {
    rank: 1,
    venueId: 'venue-third-rail',
    spaceId: 'space-mezzanine',
    venueName: 'Third Rail',
    place: 'Financial District',
    commuteChip: '8 min walk',
    trustLevel: 'verified' as const,
    fitLine: 'Mezzanine seats 30 · two sources agree',
    selectedOnCall: false,
  },
  {
    rank: 2,
    venueId: 'venue-libertine',
    spaceId: 'space-library',
    venueName: 'Libertine',
    place: 'Tribeca',
    commuteChip: '12 min walk',
    trustLevel: 'likely' as const,
    fitLine: 'Library Room fits 30–40 seated · one source',
    selectedOnCall: false,
  },
  {
    rank: 3,
    venueId: 'venue-capital-grille',
    spaceId: 'space-boardroom',
    venueName: 'The Capital Grille',
    place: 'Midtown · 42nd St',
    commuteChip: '6 min walk',
    trustLevel: 'verified' as const,
    fitLine: 'Private Boardroom seats 28–32 · confirmed on-site',
    selectedOnCall: false,
  },
  {
    rank: 4,
    venueId: 'venue-tamarind',
    spaceId: 'space-private',
    venueName: 'Tamarind',
    place: 'Tribeca',
    commuteChip: '14 min walk',
    trustLevel: 'needs_call' as const,
    fitLine: 'Private room capacity unconfirmed · needs a call',
    selectedOnCall: false,
  },
  {
    rank: 5,
    venueId: 'venue-del-posto',
    spaceId: 'space-sala',
    venueName: 'Del Posto Events',
    place: 'Chelsea',
    commuteChip: '11 min walk',
    trustLevel: 'likely' as const,
    fitLine: 'Sala seats up to 40 · two sources, minor discrepancy',
    selectedOnCall: false,
  },
];

export const STUB_REJECTED = [
  { name: 'The Old Counting House', reason: 'too small' },
  { name: 'Pier 17 Events', reason: 'outside walk' },
  { name: 'Norma Gastronomia Siciliana', reason: 'closed' },
];

export const STUB_VENUES: Record<string, {
  id: string;
  name: string;
  address: string;
  isClosed: boolean;
  closedDate: string | null;
  trustLevel: 'verified' | 'likely' | 'needs_call';
  commuteChip: string | null;
  rank: number | null;
  scoreReasons: string[];
  spaces: {
    id: string;
    name: string;
    seated: number | null;
    standing: number | null;
    privacy: string | null;
    trustLevel: 'verified' | 'likely' | 'needs_call';
    seatedSources: number[];
    selfContradicted: boolean;
  }[];
  minSpend: number | null;
  perPerson: number | null;
  priceNotes: string | null;
  priceTrustLevel: 'verified' | 'likely' | 'needs_call' | null;
  serviceChargePct: number | null;
  taxPct: number | null;
  menuUrl: string | null;
  dietaryNotes: string | null;
  eventsEmail: string | null;
  eventsPhone: string | null;
  sources: { name: string; date: string; url: string }[];
}> = {
  'venue-third-rail': {
    id: 'venue-third-rail',
    name: 'Third Rail',
    address: '240 Front St, New York, NY 10038',
    isClosed: false,
    closedDate: null,
    trustLevel: 'verified',
    commuteChip: '8 min walk',
    rank: 1,
    scoreReasons: [
      'Capacity exactly matches 30 seated requirement',
      'Two independent sources confirm mezzanine layout',
      'Steak-forward menu — high cuisine-vibe alignment',
      'Private entry, no shared-space noise',
    ],
    spaces: [
      { id: 'space-mezzanine', name: 'Mezzanine', seated: 30, standing: 45, privacy: 'Full buyout', trustLevel: 'verified', seatedSources: [30, 30], selfContradicted: false },
      { id: 'space-bar', name: 'Bar Lounge', seated: null, standing: 20, privacy: 'Semi-private', trustLevel: 'likely', seatedSources: [], selfContradicted: false },
    ],
    minSpend: 3500,
    perPerson: null,
    priceNotes: 'F&B minimum, excludes tax and service',
    priceTrustLevel: 'verified',
    serviceChargePct: 22,
    taxPct: 8.875,
    menuUrl: 'https://thirdrailnyc.com/menus/events',
    dietaryNotes: 'Vegetarian and GF options available on request',
    eventsEmail: 'events@thirdrailnyc.com',
    eventsPhone: '+1 (212) 555-0182',
    sources: [
      { name: 'Venue website', date: '2024-11', url: 'https://thirdrailnyc.com/events' },
      { name: 'OpenTable Events', date: '2024-10', url: 'https://opentable.com/r/third-rail' },
    ],
  },
  'venue-libertine': {
    id: 'venue-libertine',
    name: 'Libertine',
    address: '11 Worth St, New York, NY 10013',
    isClosed: false,
    closedDate: null,
    trustLevel: 'likely',
    commuteChip: '12 min walk',
    rank: 2,
    scoreReasons: [
      'Library Room capacity close match (30–40 seated)',
      'Modern French menu — steak available à la carte',
      'One source confirms layout; second source uncontacted',
    ],
    spaces: [
      { id: 'space-library', name: 'Library Room', seated: 35, standing: 50, privacy: 'Full buyout', trustLevel: 'likely', seatedSources: [30, 40], selfContradicted: true },
    ],
    minSpend: 5000,
    perPerson: null,
    priceNotes: null,
    priceTrustLevel: 'needs_call',
    serviceChargePct: 20,
    taxPct: 8.875,
    menuUrl: null,
    dietaryNotes: 'Not published',
    eventsEmail: 'hello@libertinenyc.com',
    eventsPhone: null,
    sources: [
      { name: 'Resy Events', date: '2024-09', url: 'https://resy.com/cities/ny/libertine' },
    ],
  },
  'venue-capital-grille': {
    id: 'venue-capital-grille',
    name: 'The Capital Grille',
    address: '120 W 51st St, New York, NY 10020',
    isClosed: false,
    closedDate: null,
    trustLevel: 'verified',
    commuteChip: '6 min walk',
    rank: 3,
    scoreReasons: [
      'Boardroom private dining room — exact seated count 28–32',
      'Confirmed by venue event coordinator',
      'Classic steakhouse — highest cuisine-vibe match',
    ],
    spaces: [
      { id: 'space-boardroom', name: 'Private Boardroom', seated: 30, standing: 30, privacy: 'Full buyout', trustLevel: 'verified', seatedSources: [28, 32], selfContradicted: false },
      { id: 'space-private-dining', name: 'Private Dining Room', seated: 48, standing: 70, privacy: 'Full buyout', trustLevel: 'verified', seatedSources: [48], selfContradicted: false },
    ],
    minSpend: 6000,
    perPerson: null,
    priceNotes: 'F&B minimum per room, varies by day',
    priceTrustLevel: 'verified',
    serviceChargePct: 22,
    taxPct: 8.875,
    menuUrl: 'https://thecapitalgrille.com/private-dining',
    dietaryNotes: 'GF, vegan, and halal available on request',
    eventsEmail: 'events-ny@thecapitalgrille.com',
    eventsPhone: '+1 (212) 545-5800',
    sources: [
      { name: 'Venue website', date: '2024-12', url: 'https://thecapitalgrille.com/private-dining' },
      { name: 'Phone confirmation', date: '2024-11', url: '' },
    ],
  },
  'venue-tamarind': {
    id: 'venue-tamarind',
    name: 'Tamarind',
    address: '99 Hudson St, New York, NY 10013',
    isClosed: false,
    closedDate: null,
    trustLevel: 'needs_call',
    commuteChip: '14 min walk',
    rank: 4,
    scoreReasons: [
      'Private room listed on website but capacity unconfirmed',
      'Premium Indian — cuisine-vibe partial match',
      'Needs a verification call',
    ],
    spaces: [
      { id: 'space-private', name: 'Private Dining Room', seated: null, standing: null, privacy: 'Full buyout', trustLevel: 'needs_call', seatedSources: [], selfContradicted: false },
    ],
    minSpend: null,
    perPerson: null,
    priceNotes: null,
    priceTrustLevel: 'needs_call',
    serviceChargePct: null,
    taxPct: null,
    menuUrl: 'https://tamarind-nyc.com/menus',
    dietaryNotes: 'Extensive vegetarian and vegan menu',
    eventsEmail: null,
    eventsPhone: '+1 (212) 775-9000',
    sources: [
      { name: 'Venue website', date: '2024-08', url: 'https://tamarind-nyc.com/private-dining' },
    ],
  },
  'venue-del-posto': {
    id: 'venue-del-posto',
    name: 'Del Posto Events',
    address: '85 Tenth Ave, New York, NY 10011',
    isClosed: false,
    closedDate: null,
    trustLevel: 'likely',
    commuteChip: '11 min walk',
    rank: 5,
    scoreReasons: [
      'Sala can seat 30–50 depending on layout',
      'Two sources with minor capacity discrepancy',
      'Italian steakhouse — partial cuisine-vibe match',
    ],
    spaces: [
      { id: 'space-sala', name: 'Sala', seated: 40, standing: 60, privacy: 'Full buyout', trustLevel: 'likely', seatedSources: [36, 45], selfContradicted: false },
    ],
    minSpend: 8000,
    perPerson: null,
    priceNotes: 'F&B minimum for full sala buyout',
    priceTrustLevel: 'likely',
    serviceChargePct: 22,
    taxPct: 8.875,
    menuUrl: null,
    dietaryNotes: 'Not published',
    eventsEmail: 'events@delposto.com',
    eventsPhone: '+1 (212) 497-8090',
    sources: [
      { name: 'Resy Events', date: '2024-10', url: 'https://resy.com/cities/ny/del-posto' },
      { name: 'OpenTable', date: '2024-09', url: 'https://opentable.com/del-posto' },
    ],
  },
};
