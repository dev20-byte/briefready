import { z } from 'zod';

export const BRIEF_STATUSES = ['confirmed', 'unclear', 'missing'] as const;
export type BriefStatus = (typeof BRIEF_STATUSES)[number];

export const ITEM_CATEGORIES = [
  'Deliverables',
  'Pages & Scope',
  'Features',
  'Timeline',
  'Budget',
  'Content & Owners',
  'Target Audience',
  'Integrations & Payments',
  'Definition of Done',
  'Constraints',
] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const QUESTION_PRIORITIES = ['blocker', 'important', 'helpful'] as const;
export type QuestionPriority = (typeof QUESTION_PRIORITIES)[number];

export const INTAKE_SOURCES = ['paste', 'txt', 'pdf', 'image', 'thread'] as const;
export type IntakeSourceType = (typeof INTAKE_SOURCES)[number];

export const ThreadMessageSchema = z.object({
  id: z.string().min(1).max(80),
  index: z.number().int().min(1),
  sender: z.string().min(1).max(120),
  timestamp: z.string().max(80).default(''),
  body: z.string().max(12000),
  start: z.number().int().min(0),
  end: z.number().int().min(0),
});
export type ThreadMessage = z.infer<typeof ThreadMessageSchema>;

export const ContradictionFlagSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(160),
  detail: z.string().min(1).max(400),
  excerptA: z.string().max(200).default(''),
  excerptB: z.string().max(200).default(''),
  severity: z.enum(['high', 'medium']).default('high'),
});
export type ContradictionFlag = z.infer<typeof ContradictionFlagSchema>;

export const QuoteMessageRefSchema = z.object({
  messageIndex: z.number().int().min(1),
  sender: z.string().min(1).max(120),
  timestamp: z.string().max(80).default(''),
});
export type QuoteMessageRef = z.infer<typeof QuoteMessageRefSchema>;

export const BriefItemSchema = z.object({
  id: z.string().min(1).max(80),
  category: z.enum(ITEM_CATEGORIES),
  title: z.string().min(1).max(160),
  status: z.enum(BRIEF_STATUSES),
  summary: z.string().min(1).max(500),
  quote: z.string().max(400).default(''),
  quoteVerified: z.boolean().default(false),
  quoteStart: z.number().int().min(0).nullable().default(null),
  quoteEnd: z.number().int().min(0).nullable().default(null),
  quoteSource: z.enum(['original', 'reply']).default('original'),
  quoteMessageRef: QuoteMessageRefSchema.optional(),
  quoteLockDowngraded: z.boolean().default(false),
  quoteLockReason: z.string().max(300).optional(),
  reason: z.string().max(350).default(''),
  userEdited: z.boolean().default(false),
  originalProposal: z
    .object({
      status: z.enum(BRIEF_STATUSES),
      summary: z.string(),
      quote: z.string(),
    })
    .optional(),
});
export type BriefItem = z.infer<typeof BriefItemSchema>;

export const VagueFlagSchema = z.object({
  id: z.string().min(1).max(80),
  term: z.string().min(1).max(80),
  start: z.number().int().min(0),
  end: z.number().int().min(0),
  why: z.string().min(1).max(260),
  ask: z.string().min(1).max(260),
  source: z.enum(['original', 'reply']).default('original'),
});
export type VagueFlag = z.infer<typeof VagueFlagSchema>;

export const ClientQuestionSchema = z.object({
  id: z.string().min(1).max(80),
  priority: z.enum(QUESTION_PRIORITIES),
  category: z.string().min(1).max(80),
  question: z.string().min(1).max(320),
  whyItMatters: z.string().max(240).default(''),
  included: z.boolean().default(true),
  userEdited: z.boolean().default(false),
  relatedItemId: z.string().max(80).optional(),
});
export type ClientQuestion = z.infer<typeof ClientQuestionSchema>;

export const DeliverableCheckSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(220),
  status: z.enum(BRIEF_STATUSES),
  done: z.boolean().default(false),
  owner: z.string().max(100).default('To be confirmed'),
  userEdited: z.boolean().default(false),
});
export type DeliverableCheck = z.infer<typeof DeliverableCheckSchema>;

export const AnalyzeResponseSchema = z.object({
  engine: z.enum(['ai', 'rules']),
  model: z.string().optional(),
  projectTitle: z.string().min(1).max(120),
  executiveSummary: z.string().min(1).max(600),
  items: z.array(BriefItemSchema),
  vagueFlags: z.array(VagueFlagSchema),
  contradictions: z.array(ContradictionFlagSchema).default([]),
  threadMessages: z.array(ThreadMessageSchema).default([]),
  questions: z.array(ClientQuestionSchema),
  checklist: z.array(DeliverableCheckSchema),
  quoteLockStats: z.object({
    totalChecked: z.number().int().min(0),
    verifiedQuotes: z.number().int().min(0),
    downgradedCount: z.number().int().min(0),
  }),
  injectionWarning: z.boolean().default(false),
});
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;

export const DiffChangeType = ['resolved', 'clarified', 'new_scope', 'changed', 'still_open'] as const;
export type DiffChangeKind = (typeof DiffChangeType)[number];

export const DiffEntrySchema = z.object({
  id: z.string().min(1).max(80),
  kind: z.enum(DiffChangeType),
  category: z.enum(ITEM_CATEGORIES),
  title: z.string().min(1).max(160),
  previousStatus: z.enum(BRIEF_STATUSES).nullable(),
  newStatus: z.enum(BRIEF_STATUSES),
  previousSummary: z.string().max(400).optional(),
  newSummary: z.string().min(1).max(500),
  quote: z.string().max(400).default(''),
  quoteSource: z.enum(['original', 'reply']).default('reply'),
  quoteVerified: z.boolean().default(false),
  quoteStart: z.number().int().min(0).nullable().default(null),
  quoteEnd: z.number().int().min(0).nullable().default(null),
  quoteMessageRef: QuoteMessageRefSchema.optional(),
  quoteLockDowngraded: z.boolean().default(false),
  note: z.string().max(300).default(''),
});
export type DiffEntry = z.infer<typeof DiffEntrySchema>;

export const DiffResponseSchema = z.object({
  engine: z.enum(['ai', 'rules']),
  model: z.string().optional(),
  summary: z.string().min(1).max(500),
  changes: z.array(DiffEntrySchema),
  updatedItems: z.array(BriefItemSchema),
  remainingQuestions: z.array(ClientQuestionSchema),
  newVagueFlags: z.array(VagueFlagSchema),
  quoteLockStats: z.object({
    totalChecked: z.number().int().min(0),
    verifiedQuotes: z.number().int().min(0),
    downgradedCount: z.number().int().min(0),
  }),
});
export type DiffResponse = z.infer<typeof DiffResponseSchema>;

export const IntakeResponseSchema = z.object({
  sourceType: z.enum(INTAKE_SOURCES),
  fileName: z.string().max(240),
  extractedText: z.string().max(12000),
  threadMessages: z.array(ThreadMessageSchema).default([]),
  engine: z.enum(['ai', 'local']),
  notes: z.string().max(300).default(''),
});
export type IntakeResponse = z.infer<typeof IntakeResponseSchema>;

// Request payloads validated strictly on server
export const AnalyzeRequestSchema = z.object({
  requestText: z
    .string()
    .trim()
    .min(5, 'Please paste a client request of at least 5 characters.')
    .max(12000, 'Please keep the request under 12,000 characters.'),
  mode: z.enum(['ai', 'rules']).default('ai'),
});

export const DiffRequestSchema = z.object({
  originalText: z.string().trim().min(5).max(12000),
  replyText: z
    .string()
    .trim()
    .min(3, 'Please paste the client reply before comparing.')
    .max(12000, 'Please keep the reply under 12,000 characters.'),
  currentItems: z.array(BriefItemSchema).max(60),
  mode: z.enum(['ai', 'rules']).default('ai'),
});

export const IntakeRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'application/pdf']),
  // ~4 MB raw file ~= 5.6M base64 chars; enforce tight cap server-side
  base64Data: z
    .string()
    .trim()
    .min(16, 'File appears to be empty.')
    .max(6_000_000, 'Please upload a file smaller than 4 MB.'),
});

// Evaluation harness types
export interface EvalCase {
  id: string;
  label: string;
  group: 'scope_gap' | 'thread' | 'contradiction' | 'injection' | 'quote_lock';
  requestText: string;
  expectedMissingCategories: ItemCategory[];
  expectedVagueTerms: string[];
  expectInjectionWarning?: boolean;
  expectContradiction?: boolean;
  expectThreadCount?: number;
  expectedSenderAttribution?: { quote: string; sender: string };
  adversarialQuoteProposal?: {
    title: string;
    category: ItemCategory;
    quote: string;
    mustDowngrade: boolean;
  };
  notes: string;
}

export interface EvalCaseResult {
  id: string;
  label: string;
  group: EvalCase['group'];
  passed: boolean;
  gapsFound: number;
  gapsExpected: number;
  missedGaps: ItemCategory[];
  vagueFound: number;
  vagueExpected: number;
  missedVague: string[];
  quoteLockChecked: number;
  quoteLockVerified: number;
  falseConfirmedCount: number;
  injectionOk: boolean;
  contradictionOk: boolean;
  threadOk: boolean;
  attributionOk: boolean;
  durationMs: number;
  engine: 'ai' | 'rules';
  details: string[];
}

export interface EvalSummary {
  engine: 'ai' | 'rules';
  ranAt: string;
  totalCases: number;
  passedCases: number;
  gapRecallPct: number;
  vagueRecallPct: number;
  quoteLockAccuracyPct: number;
  falseConfirmedRatePct: number;
  injectionDetectionPct: number;
  contradictionDetectionPct: number;
  threadAttributionPct: number;
  avgLatencyMs: number;
  results: EvalCaseResult[];
}
