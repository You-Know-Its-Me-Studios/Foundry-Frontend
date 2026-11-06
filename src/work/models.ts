// Generated from Backend/src/work/models.ts. Run node scripts/check-work-contract.mjs --write.
/** Shared wire contract. Frontend generation is checked by scripts/check-work-contract.mjs. */
export type WorkCard = {
  id: string; name: string; tagline: string; stage: string; categories: string[];
  demo?: boolean; creator: { id: string; name: string };
  version?: Pick<WorkVersion, "id" | "number" | "changes" | "checks" | "url">;
  request?: Pick<FeedbackRequest, "id" | "focus" | "versionId" | "curation">;
};
export type WorkListing = { items: WorkCard[]; total: number; page: number; next?: number; ordering: string };
export type WorkActivityPage = {
  items: { id: string; title: string; href: string; createdAt: string; read: boolean; events: number; workId: string; name: string; version: number; demo: boolean }[];
  requests: { id: string; workId: string; versionId: string; focus: string; createdAt: string; name: string; responses: number }[];
  next?: number;
};
export type WorkReport = {
  id: string; workId: string; versionId: string; feedbackId: string; reporterId: string; authorId: string;
  reason: string; details: string; status: "open" | "appealed" | "dismissed" | "hidden" | "restored";
  revision: number; createdAt: string;
  history: { action: "appealed" | "dismissed" | "hidden" | "restored"; actorId: string; note: string; at: string }[];
};
export type WorkReportListing = { items: (Omit<WorkReport, "reporterId" | "details" | "history"> & { reporterId?: string; details?: string; feedbackRevision?: number; history: Omit<WorkReport["history"][number], "actorId">[]; feedback?: WorkFeedback | null })[]; next?: number };
export type WorkReviewExamples = { items: { id: string; workId: string; versionId: string; requestId: string; name: string; number: number; body: string; examined: string; notChecked: string; helpful: boolean; relationship: WorkFeedback["relationship"]; createdAt: string; demo: boolean }[]; next?: number };
export type ReviewAvailability = { items: { id: string; name: string; focus: string; remaining: number; until: string }[]; next?: number; mine?: { revision: number; remaining: number; focus: string; until: string } };
export type WorkVersion = {
  id: string;
  workId: string;
  number: number;
  authorId: string;
  createdAt: string;
  title: string;
  url: string;
  text: string;
  changes: string;
  aiUse: string;
  checks: string;
  limitations: string;
  credits: string;
  license: string;
  visibility: "public" | "private";
  meaningful: boolean;
  source?: { artifactId: string; versionId: string; conversationId: string };
};
export type FeedbackRequest = {
  audience: "public" | "workspace";
  id: string;
  workId: string;
  versionId: string;
  authorId: string;
  createdAt: string;
  focus: string;
  kind:
    | "first-impressions"
    | "usability"
    | "technical"
    | "bug"
    | "creative"
    | "learning"
    | "readiness";
  state: "open" | "paused" | "closed";
  curation?: { revision: number; until: string; reason: string };
};
export type WorkFeedback = {
  audience: "public" | "workspace";
  id: string;
  workId: string;
  versionId: string;
  requestId: string;
  authorId: string;
  createdAt: string;
  kind:
    | "opinion"
    | "observation"
    | "reproduced-problem"
    | "suggestion"
    | "human-review";
  examined: string;
  body: string;
  impact: string;
  suggestion: string;
  notChecked: string;
  location: string;
  relationship: "creator" | "collaborator" | "community";
  helpful: boolean;
  response?: {
    state: "clarification" | "accepted" | "declined" | "addressed";
    explanation: string;
    versionId?: string;
    at: string;
    audience: "public" | "workspace";
  };
  rechecks: {
    id: string;
    authorId: string;
    versionId: string;
    result: "confirmed" | "still-present" | "inconclusive";
    note: string;
    at: string;
    audience: "public" | "workspace";
  }[];
};
export const PRACTICAL_ACTIVITIES = {
  "first-useful": "Make a first useful thing", "understand-output": "Understand what AI produced",
  "test-improve": "Test and improve a project", "tool-technique": "Learn a tool or technique", "useful-feedback": "Practice useful feedback",
} as const;
export type LearningSubmission = {
  id: string; workId: string; versionId: string; learnerId: string;
  source: { kind: "practical" | "challenge"; id: string; title: string; ownerId?: string };
  notes: string; state: "in-progress" | "self-checked"; shareWithAuthor: boolean;
  createdAt: string; previousId?: string;
  review?: { authorId: string; note: string; createdAt: string };
};
export type WorkDetail = {
  work: {
    id: string;
    ownerId: string;
    name: string;
    tagline: string;
    overview: string;
    stage: string;
    categories: string[];
    visibility: string;
    demo?: boolean;
    recruitment: string;
    status: string;
  };
  versions: WorkVersion[];
  requests: FeedbackRequest[];
  feedback: WorkFeedback[];
  people: { id: string; name: string; handle: string }[];
  following: boolean;
  muted: boolean;
  canEdit: boolean;
  canCurate?: boolean;
  selectedVersionId?: string;
  paging: { versionsPage: number; requestsPage: number; feedbackPage: number; moreVersions: boolean; moreRequests: boolean; moreFeedback: boolean };
};
