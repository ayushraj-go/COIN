// COIN — core domain types (Scope of Work v1.0)

export type RoleKey =
  | 'submitter'
  | 'supplier'
  | 'buyer'
  | 'lead'
  | 'head'
  | 'finance'
  | 'mgmt'
  | 'admin'
  // carried by a department ID (one per department)
  | 'teamlead'
  | 'deptlead'
  | 'depthead'
  | 'execowner'

export type Department = 'R&D' | 'DQA' | 'Quality' | 'Process' | 'Production' | 'Sourcing' | 'Finance' | 'HR' | 'Execution' | 'Management' | 'Sourcing Excellence' | 'Supplier'

export type BuyingType = 'Direct' | 'Indirect'
export type IdeaScope = 'Open' | 'Part-specific'
export type SavingsType = 'Hard' | 'Cost avoidance' | 'One-time'
export type RouteKey = 'Commercial' | 'Supplier change' | 'Technical' | 'Internal' | 'To be confirmed'
export type LeverGroup = 'Commercial' | 'Supply base' | 'Engineering' | 'Logistics & packing' | 'Operational'
export type Bucket = 'Draft' | 'Pipeline' | 'In Execution' | 'Implemented' | 'Dropped'
export type Health = 'On track' | 'At risk' | 'Delayed'

export interface User {
  id: string
  name: string
  employeeId: string
  email: string
  password: string
  roles: RoleKey[]
  department: Department
  plant: string
  designation: string
  commodities: string[] // commodity codes mapped; empty + org-wide role = all
  supplierCode?: string
  avatarColor: string
  active: boolean
}

export interface Lever {
  id: string
  group: LeverGroup
  name: string
  savingsType: string // 'Hard' | 'One-time' | 'Hard / Avoidance' ...
  defaultSavingsType: SavingsType
  route: RouteKey
  evaluator: string // '—' | 'R&D' | 'R&D + DQA' ...
  npdSample: string // 'No' | 'Yes' | 'Yes (supplier qualification)' | 'Trial only' | 'To be confirmed'
  icon: string // lucide icon name
  active: boolean
}

export interface Category { id: string; name: string; buyingType: BuyingType }
export interface Commodity { code: string; name: string; categoryId: string; target: number /* FY target ₹ */; buyerId: string; leadId: string; addressableSpend: number }
export interface Plant { id: string; name: string; bu: string }

export interface Supplier {
  code: string
  name: string
  commodities: string[]
  contactEmail: string
  contactName: string
  city: string
  spend: number // last FY spend ₹
  tier?: 'Tier 1' | 'Tier 2'
}

export interface Part {
  code: string
  description: string
  uom: string
  commodity: string
  supplierCode: string
  lbp: number | null // last buying price
  poPrice: number
  lastFyMrnQty: number
  plant: string
}

export interface IdeaPart {
  partCode: string
  description: string
  uom: string
  currentSupplier: string // "V10021 · Sunrise Fasteners"
  baselinePrice: number
  baselineSource: 'LBP' | 'PO price' | 'Item master' | 'Quoted' | 'Override'
  baselineOverrideReason?: string
  newPrice: number
  approvedPrice?: number
  annualVolume: number
  volumeSource: 'MRN FY26' | 'Forecast' | 'Override'
  volumeOverrideReason?: string
}

export interface Attachment { id: string; name: string; size: number; type: string; dataUrl?: string; uploadedAt: string; by: string }

export interface ActivityEntry {
  id: string
  at: string
  userId: string
  userName: string
  action: string
  field?: string
  oldValue?: string
  newValue?: string
  remarks?: string
}

export interface StageHistory {
  stage: string
  enteredAt: string
  exitedAt?: string
  by?: string
  action?: string
  remarks?: string
}

export type RiskLevel = 'Low' | 'Medium' | 'High'
export interface RiskItem { key: string; label: string; level: RiskLevel; costAtRisk: number; note?: string }

export interface Comment { id: string; at: string; userId: string; userName: string; text: string; mentions: string[] }

export interface Milestone { id: string; name: string; dueDate: string; doneDate?: string; note?: string }

export interface Execution {
  ownerId: string
  startDate: string
  targetDate: string
  originalTargetDate: string
  phasing: { Q1: number; Q2: number; Q3: number; Q4: number }
  milestones: Milestone[]
  slippage: { at: string; by: string; oldDate: string; newDate: string; reason: string }[]
  progress: number
  notes: { at: string; by: string; text: string }[]
  status: 'In Execution' | 'Done' | 'Dropped'
  effectiveDate?: string
  approvedPrice?: number
}

export interface Feasibility {
  requestedAt: string
  supplierCode: string
  respondedAt?: string
  respondedBy?: string
  feasible?: boolean
  offeredPrice?: number
  leadTimeDays?: number
  moq?: number
  remarks?: string
  onBehalf?: boolean
}

// ─── Five-stage workflow records (stage 2 → 5) ────────────────────────────────
/** Stage 2 — Technical feasibility check: four checks */
export interface FeasibilityCheck {
  technical: 'Yes' | 'No'
  technicalNote?: string
  cost: 'Valid' | 'Not valid'
  costNote?: string
  conflict: 'None' | 'Duplicate' | 'Conflict'
  conflictWith?: string
  conflictNote?: string
  decision: 'Go' | 'No-go'
  departments: string[]
  remarks?: string
  by: string
  byDept: string
  at: string
}

/** Stage 2 — supplier capability check (email + public form, no Amber data) */
export interface SupplierCheck {
  status: 'Not sent' | 'Sent' | 'Responded' | 'Skipped'
  token?: string
  supplierCode?: string
  supplierName?: string
  contactName?: string
  email?: string
  subject?: string
  body?: string
  sentAt?: string
  sentBy?: string
  item?: string
  spec?: string
  requiredBy?: string
  skippedReason?: string
  response?: {
    canSupply: 'Yes' | 'Partly' | 'No'
    meetsSpec: 'Yes' | 'With deviation' | 'No'
    capacityPerMonth?: string
    leadTimeDays?: number
    indicativePrice?: number
    certifications?: string
    remarks?: string
    contactName: string
    respondedAt: string
  }
}

/** Stage 2 — commercial evaluation: cost-benefit, risk, supplier capability, decision */
export interface Evaluation {
  dept: string
  /** cost-benefit inputs the evaluator changed (auto values come from the idea); see cbaFigures */
  cbaInputs?: {
    /** forecast saving a year as evaluated — replaces the part-wise forecast for the idea (see ideaAnnualised) */
    annual?: number
    investment?: number; goLive?: string; payback?: number; carryOver?: number; committed?: number
    netYear1?: number; net3yr?: number
    phasing?: { Q1: number; Q2: number; Q3: number; Q4: number }
  }
  /** opportunity cost below ₹ 5 L — no commercial evaluation needed */
  skipped?: boolean
  skippedReason?: string
  cbaVerified?: boolean
  cbaNote?: string
  risks?: RiskItem[]
  riskRemarks?: string
  supplier?: SupplierCheck
  decision?: 'Recommend' | 'Reject'
  remarks?: string
  by?: string
  at?: string
}

/** Stage 2 — one workshop event: what will be discussed, who attends, who is the point of contact, and how it closed */
export interface WorkshopEvent {
  id: string
  no: number
  date: string
  time?: string
  venue: string
  points: string[]
  attendees: string[]
  /** the person answering for this event — the ID is shared, so a name and email are recorded here */
  spoc: { name: string; email: string }
  createdBy: string
  createdAt: string
  status: 'Scheduled' | 'Held'
  notes?: string
  outcome?: 'Follow-up' | 'Go ahead'
  closedBy?: string
  closedAt?: string
}
export interface Workshop {
  events: WorkshopEvent[]
  goAheadAt?: string
  goAheadBy?: string
}

/** Stage 3 — management approval: commercial assessment, supplier alignment, signed budget + timeline lock and the KPI */
export interface ApprovalLock {
  commercialOk: boolean
  supplierAligned: 'Confirmed' | 'Skipped' | 'Not confirmed'
  budget: number
  timelineMonths: number
  startDate: string
  endDate: string
  targetSaving: number
  /** the forecast for each month of the window, signed with the lock (season-adjusted) */
  monthlyPlan?: number[]
  /** the idea's forecast a year when the lock was signed — a later change asks for a new signature */
  forecastAtLock?: number
  signatureName: string
  signatureData?: string
  signedAt: string
  signedBy: string
  /** part-wise one-time budget (tooling, trials, validation…) — Σ = budget */
  parts?: { partCode: string; budget: number; note?: string }[]
  /** dated execution plan signed with the lock; execution starts from these dates */
  milestones?: { name: string; dueDate: string }[]
  /** commercial notes from the detailed assessment */
  commercialNote?: string
  /** the KPI allocated at sign-off: who carries the saving through Cost Optimisation, and the target */
  kpi?: { owner: string; ownerEmail?: string; target: number }
}

/** Stage 5 — Verification: business side confirms the target was achieved */
export interface Verification {
  handedAt?: string
  handedBy?: string
  mrnAtApproved?: boolean
  financeValidated?: boolean
  targetAchieved?: boolean
  realisedAtVerification?: number
  targetAtVerification?: number
  /** captured when the locked timeline ended and COIN moved the idea to Verification: locked target vs MRN actual in the window */
  forecastAtClose?: number
  /** the last month of the locked window — verification opens once its MRN is read */
  finalMrnMonth?: string
  actualAtClose?: number
  verifiedAt?: string
  verifiedBy?: string
  remarks?: string
  returnedAt?: string
  returnReason?: string
}

export interface Idea {
  id: string // COIN-FY27-FAS-0012
  seq: number
  fy: string // FY27
  title: string
  currentState: string
  proposedChange: string
  evidence: string
  evidenceTags: string[]
  attachments: Attachment[]

  submitterId: string
  submitterName: string
  employeeId: string
  /** typed on the form: the ID is shared, so this is how to reach the person who raised the idea */
  submitterEmail?: string
  department: string
  plant: string
  buyingType: BuyingType
  categoryId: string
  commodity: string // commodity code
  leverId: string
  scope: IdeaScope
  campaignId?: string

  parts: IdeaPart[]
  proposedSupplier?: { code?: string; name: string; isNew: boolean }
  savingsType: SavingsType
  oneTimeInvestment: number
  expectedQuarter: string // "Q3 FY27"
  openEstimateLakh?: number
  gainSharePct?: number
  offerValidity?: string
  isSupplierSubmission: boolean
  supplierCode?: string

  route: RouteKey
  stage: string
  bucket: Bucket
  stageEnteredAt: string
  createdAt: string
  submittedAt?: string
  approvedAt?: string
  implementedAt?: string
  droppedAt?: string
  dropReason?: string
  dropRemarks?: string
  dropStage?: string

  buyerId: string
  ownerId?: string
  approvals: { level: string; approverId?: string; decision?: 'Approved' | 'Rejected'; at?: string; remarks?: string }[]
  stageHistory: StageHistory[]
  activity: ActivityEntry[]
  comments: Comment[]
  feasibility?: Feasibility
  feasibilityCheck?: FeasibilityCheck
  evaluation?: Evaluation
  workshop?: Workshop
  lock?: ApprovalLock
  verification?: Verification
  /** Change-over (CO) date — when the new price / part / source cuts in on the line */
  coDate?: string
  /** Demo walkthrough idea 1–6 (one per stage) */
  showcase?: number
  execution?: Execution
  npdRequestId?: string
  npdStatus?: 'Not raised' | 'ECN raised' | 'Sample submitted' | 'Sample approved' | 'Sample failed'
  papRequestId?: string
  papStatus?: 'Not raised' | 'Raised' | 'Price approved' | 'Rejected'
  infoRequested?: boolean
  locked?: boolean
}

export interface Campaign {
  id: string
  name: string
  type: 'Campaign' | 'Workshop'
  commodity: string
  categoryId: string
  startDate: string
  endDate: string
  workshopDate?: string
  venue?: string
  suppliers: string[] // supplier codes
  internalInvitees: string[] // user ids
  targetIdeas: number
  targetValue: number // ₹
  status: 'Draft' | 'Live' | 'Closed'
  description: string
  attendance: Record<string, 'Invited' | 'Accepted' | 'Declined' | 'Attended'>
  summary?: string
  createdBy: string
  createdAt: string
  invitesSentAt?: string
}

/** Why an MRN receipt for a tracked part was not counted as saving */
export type MrnReason = 'Other supplier' | 'Old price billed' | 'Before the savings start' | 'No live idea for this part'
/** One MRN (material receipt) line as read from the ERP or uploaded in the ERP layout */
export interface MrnLine {
  id: string // MRN number
  date: string // receipt (GRN) date, YYYY-MM-DD
  month: string // YYYY-MM
  plant: string
  partCode: string
  supplierCode: string
  qty: number
  price: number // unit price billed
  poNo: string
  source: 'ERP feed' | 'Upload'
  /** set by the claim rules: the idea the saving is counted for */
  ideaId?: string
  status: 'Claimed' | 'Not claimed'
  reason?: MrnReason
}
/** One read of MRN: the monthly ERP feed or an uploaded extract */
export interface MrnRead {
  id: string
  month: string
  at: string
  source: 'ERP feed' | 'Upload'
  by: string
  lines: number
  claimed: number
  saving: number
  notClaimed: Partial<Record<MrnReason, number>>
}

export interface LedgerEntry {
  id: string
  ideaId: string
  partCode: string
  supplierCode: string
  month: string // YYYY-MM
  mrnQty: number
  plannedQty: number
  mrnPrice: number
  baseline: number
  approvedPrice: number
  realised: number
  leakage: number
  exceptions: ('Price leakage' | 'No MRN received' | 'Volume below 50% of plan')[]
  financeStatus: 'Pending' | 'Validated' | 'Queried'
  /** the MRN receipts behind this saving */
  mrnIds?: string[]
  financeRemarks?: string
  financeBy?: string
  financeAt?: string
  postedAt: string
}

export interface Notification {
  id: string
  userId: string // recipient
  at: string
  title: string
  body: string
  trigger: string
  channel: string
  ideaId?: string
  link?: string
  read: boolean
  severity: 'info' | 'success' | 'warning' | 'danger'
}

export interface EmailLog {
  id: string
  at: string
  to: string[]
  subject: string
  body: string
  template: string
  attachments?: string[]
}

export interface SlaRule { stage: string; slaDays: number; reminderDay: number; escalateTo: string; escalateDay: number }

export interface ApprovalRule { id: string; condition: string; approver: string; thresholdLakh: number | null; kind: 'value' | 'investment' }

export interface EmailTemplate { id: string; name: string; subject: string; body: string }

export interface SavedView { id: string; name: string; userId: string; filters: Record<string, any>; columns: string[] }

export interface Settings {
  financeValidation: boolean
  xThresholdLakh: number
  yThresholdLakh: number
  fyStartMonth: number // 4 = April
  currentFy: string
  reapprovalPct: number
  sessionTimeoutMin: number
  mailerRecipients: string[]
  leaderboardVisible: boolean
  density: 'compact' | 'comfortable'
  lastRealisationMonth: string // YYYY-MM
}

export interface EmailPrefs { mutedTriggers: string[]; dailyDigest: boolean }

export interface Filters {
  fy: string
  quarter: string // 'All' | 'Q1'..'Q4'
  plant: string
  categoryId: string
  commodity: string
  buyerId: string
  leverId: string
  buyingType: string
}

// ─── Supplier outreach by email (suppliers never log in; they reply via the external Supplier Portal) ───
export interface SupplierEmailTemplate {
  id: string
  name: string
  purpose: string // one-line description shown in the list
  subject: string // supports {{supplierName}} {{contactName}} {{commodity}} {{workshopDate}} {{portalLink}} {{replyBy}} {{senderName}}
  body: string
  updatedAt?: string
  updatedBy?: string
}

export interface OutreachBatch {
  id: string
  templateId: string
  templateName: string
  commodities: string[] // commodity codes
  recipients: string[] // supplier codes
  recipientCount: number
  workshopDate?: string
  replyBy?: string
  sentAt: string
  sentBy: string // user id
  sentByName: string
}

export type SupplierResponseType = 'Idea' | 'Problem' | 'Complaint'
export type SupplierResponseStatus = 'New' | 'Under review' | 'Converted to idea' | 'Closed'

export interface SupplierResponse {
  id: string
  source: 'Supplier Portal'
  portalRef: string // reference id in the external portal
  supplierCode: string
  commodity: string // commodity code
  type: SupplierResponseType
  scope: 'Supplier' | 'Part-specific'
  partCodes?: string[]
  subject: string
  body: string
  estSavingLakh?: number
  receivedAt: string
  status: SupplierResponseStatus
  batchId?: string
  ideaId?: string
  updatedAt?: string
  updatedBy?: string
}

// Submit Idea — "Supplier" idea scope (appended; merges into the Idea interface above).
// `scope` stays 'Part-specific' (parts entered) or 'Open' (estimate only) so every calculation is unchanged.
export interface Idea {
  /** Vendor code the idea targets when it was raised with scope "Supplier" */
  scopeSupplierCode?: string
}

// Campaign workspace — an outreach batch is an email campaign (appended; merges into OutreachBatch above).
export type OutreachKind = 'Supplier idea drive' | 'Improvement workshop' | 'Reminder'
export interface OutreachBatch {
  /** Campaign name given in the New campaign wizard (older batches derive one from template + commodities) */
  name?: string
  /** Campaign type chosen in the wizard */
  kind?: OutreachKind
}
