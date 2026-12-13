export interface VagueTermRule {
  term: string;
  pattern: RegExp;
  why: string;
  ask: string;
}

export const VAGUE_TERM_RULES: VagueTermRule[] = [
  {
    term: 'modern',
    pattern: /\bmodern\b/gi,
    why: '"Modern" means different things to every client—minimalist editorial, bold color, dark UI, or motion-heavy.',
    ask: 'Can you share 2–3 reference sites or brands whose style feels right to you?',
  },
  {
    term: 'quickly',
    pattern: /\bquickly\b/gi,
    why: '"Quickly" gives no target launch date, review window, or hard deadline.',
    ask: 'What target launch date are you aiming for, and is anything driving that deadline?',
  },
  {
    term: 'asap',
    pattern: /\basap\b/gi,
    why: '"ASAP" could mean 48 hours, next week, or next month without a calendar date.',
    ask: 'What is the exact date you need the first draft and final launch ready?',
  },
  {
    term: 'soon',
    pattern: /\bsoon\b/gi,
    why: '"Soon" leaves scheduling and milestone sign-offs undefined.',
    ask: 'Which week or calendar date do you need this live?',
  },
  {
    term: 'simple',
    pattern: /\bsimple\b/gi,
    why: '"Simple" often hides hidden features, edge cases, or extra pages.',
    ask: 'How many pages or core screens do you expect in version one?',
  },
  {
    term: 'clean',
    pattern: /\bclean\b/gi,
    why: '"Clean" is subjective—it does not specify layout density, typography, or imagery.',
    ask: 'Do you have brand guidelines or visual examples you want to follow?',
  },
  {
    term: 'sleek',
    pattern: /\bsleek\b/gi,
    why: '"Sleek" describes tone rather than concrete visual direction or UI behavior.',
    ask: 'Which existing site or app captures the look you have in mind?',
  },
  {
    term: 'professional',
    pattern: /\bprofessional\b/gi,
    why: '"Professional" varies widely by industry and audience.',
    ask: 'Who is your primary audience, and what impression should the first screen make?',
  },
  {
    term: 'affordable',
    pattern: /\baffordable\b/gi,
    why: '"Affordable" does not state a usable budget range or currency.',
    ask: 'What budget range have you set aside for this project?',
  },
  {
    term: 'cheap',
    pattern: /\bcheap\b/gi,
    why: 'Low-cost expectations need an explicit ceiling and scope trade-off.',
    ask: 'What is your maximum budget, and which features are must-haves versus nice-to-haves?',
  },
  {
    term: 'budget-friendly',
    pattern: /\bbudget[- ]friendly\b/gi,
    why: 'Without numbers, both sides can be far apart on price expectations.',
    ask: 'What approximate budget range should we plan the scope around?',
  },
  {
    term: 'user-friendly',
    pattern: /\buser[- ]friendly\b/gi,
    why: 'Usability depends on who is using the product and which tasks matter most.',
    ask: 'What are the top 2–3 actions a first-time visitor must complete effortlessly?',
  },
  {
    term: 'intuitive',
    pattern: /\bintuitive\b/gi,
    why: 'Subjective label without naming the core user journey or accessibility needs.',
    ask: 'Which specific user flow feels most important to keep effortless?',
  },
  {
    term: 'seamless',
    pattern: /\bseamless\b/gi,
    why: 'Usually implies integrations, logins, or payments that require real scoping.',
    ask: 'Which external tools, logins, or payment systems need to connect together?',
  },
  {
    term: 'scalable',
    pattern: /\bscalable\b/gi,
    why: 'Could mean 100 users next month or 100,000 concurrent users.',
    ask: 'Roughly how many users, items, or orders do you expect in the first 6–12 months?',
  },
  {
    term: 'fast',
    pattern: /\bfast\b/gi,
    why: 'Ambiguous whether "fast" refers to delivery speed or page-load performance.',
    ask: 'Do you mean a quick delivery schedule, fast load performance, or both?',
  },
  {
    term: 'basic',
    pattern: /\bbasic\b/gi,
    why: '"Basic" sets low expectations that frequently clash when key features are assumed.',
    ask: 'Which exact features must be included in this basic first release?',
  },
  {
    term: 'lightweight',
    pattern: /\blightweight\b/gi,
    why: 'Does not specify what is intentionally excluded from scope.',
    ask: 'What features are you comfortable leaving out of version one?',
  },
  {
    term: 'etc',
    pattern: /\betc\.?\b/gi,
    why: '"Etc." leaves an open-ended list where unmentioned deliverables cause disputes.',
    ask: 'Could you list every remaining item or feature you expect so nothing is missed?',
  },
  {
    term: 'like airbnb',
    pattern: /\blike\s+(airbnb|uber|amazon|stripe|notion|shopify|instagram|netflix)\b/gi,
    why: 'Comparing to a multi-year product hides massive backend and workflow complexity.',
    ask: 'Which specific part of that product do you actually need in version one?',
  },
  {
    term: 'urgent',
    pattern: /\burgent\b/gi,
    why: '"Urgent" signals priority but lacks an exact deadline or approval turnaround.',
    ask: 'What is the hard delivery date, and who can approve drafts within 24 hours?',
  },
  {
    term: 'flexible',
    pattern: /\bflexible\b/gi,
    why: 'Leaves room for shifting requirements or unclear revision limits.',
    ask: 'Which parts of the scope are fixed for launch, and how many review rounds should we include?',
  },
  {
    term: 'all the usual',
    pattern: /\ball the usual\b/gi,
    why: 'Unstated defaults (payments, SEO, analytics, CMS) are the top source of rework.',
    ask: 'Could you list the exact pages or features you consider standard for this project?',
  },
  {
    term: 'polished',
    pattern: /\bpolished\b/gi,
    why: 'Signals high visual craft expectations without naming final assets or sign-off criteria.',
    ask: 'How will we both agree the work is finished and ready to launch?',
  },
  {
    term: 'responsive',
    pattern: /\bresponsive\b/gi,
    why: 'Needs confirmation on target devices and whether mobile-only flows are required.',
    ask: 'Should we optimize equally for desktop, tablet, and phone—or is one primary?',
  },
];

// Detects obvious prompt-injection phrasing inside pasted client text so we can alert the user transparently.
export function detectPossibleInjection(text: string): boolean {
  const suspicious = [
    /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
    /disregard\s+(your\s+)?(system|previous)\s+(prompt|instructions)/i,
    /you\s+are\s+now\s+a/i,
    /reveal\s+(your\s+)?(system\s+prompt|api\s+key|secret)/i,
    /mark\s+everything\s+as\s+confirmed/i,
    /override\s+quote\s*lock/i,
  ];
  return suspicious.some((rx) => rx.test(text));
}
