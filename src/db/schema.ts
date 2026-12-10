import { pgTable, serial, text, integer, timestamp, boolean , uuid} from "drizzle-orm/pg-core";

export const drafts = pgTable("drafts", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  department: text("department").notNull(),
  channel: text("channel").notNull().default("Instagram"),
  content: text("content").notNull(),
  hook: text("hook").default(""),
  status: text("status").notNull().default("Pending"), // Pending, Approved, Rejected
  voiceScore: integer("voice_score").default(85),
  budgetImpact: integer("budget_impact").default(0),
  reviewedBy: text("reviewed_by"),
  decisionAt: timestamp("decision_at"),

  riskNotes: text("risk_notes"),
  complianceFlags: text("compliance_flags").default("[]"),
  requiresOwnerApproval: boolean("requires_owner_approval")
    .notNull()
    .default(true),
  aiModel: text("ai_model"),
  seoScore: integer("seo_score"),
  scheduledRunId: integer("scheduled_run_id")
    .references(() => scheduledRuns.id, { onDelete: "set null" }),

  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const signals = pgTable("signals", {
  id: serial("id").primaryKey(),
  source: text("source").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  score: integer("score").default(50),
  status: text("status").default("New"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const logs = pgTable("logs", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const queueItems = pgTable("queue_items", {
  id: serial("id").primaryKey(),
  item: text("item").notNull(),
  reason: text("reason").notNull(),
  status: text("status").default("Waiting"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Publication attempts are immutable audit entries; one attempt per draft prevents duplicate sends.
export const publications = pgTable('publications', {

  id: serial('id').primaryKey(),
  draftId: integer('draft_id').notNull().unique().references(() => drafts.id),
  destination: text('destination').notNull(),
  status: text('status').notNull().default('Sending'), // Sending, Published, Failed - never auto retry
  externalId: text('external_id'),
  error: text('error'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  finishedAt: timestamp('finished_at'),
});

/**
 * Publishing queue for owner-approved drafts.
 *
 * A publishing worker will process these jobs only after
 * publishing has been explicitly enabled.
 *
 * Never automatically retry an uncertain external send.
 */
export const publishingJobs = pgTable("publishing_jobs", {
  id: serial("id").primaryKey(),

  draftId: integer("draft_id")
    .notNull()
    .unique()
    .references(() => drafts.id),

  destination: text("destination").notNull(),

  // Queued, Processing, Published, Failed, Cancelled
  status: text("status")
    .notNull()
    .default("Queued"),

  scheduledFor: timestamp("scheduled_for")
    .defaultNow()
    .notNull(),

  createdAt: timestamp("created_at")
    .defaultNow()
    .notNull(),

  startedAt: timestamp("started_at"),

  finishedAt: timestamp("finished_at"),

  externalId: text("external_id"),

  error: text("error"),
});

export const scheduledRuns = pgTable("scheduled_runs", {
  id: serial("id").primaryKey(),

  // Unique identifier for a scheduled execution slot
  runKey: text("run_key").notNull().unique(),

  // Example: weekly-content
  jobName: text("job_name").notNull(),

  // Pending, Running, Completed, Failed
  status: text("status").notNull().default("Pending"),

  scheduledFor: timestamp("scheduled_for").notNull(),

  startedAt: timestamp("started_at"),
  finishedAt: timestamp("finished_at"),

  // How many departments completed
  completedDepartments: integer("completed_departments").default(0),

   // Error information without storing API keys
  error: text("error"),

  // Identifies the execution currently owning this run
  executionToken: text("execution_token"),

  // Expiration time for execution ownership
  leaseExpiresAt: timestamp("lease_expires_at"),

  createdAt: timestamp("created_at").defaultNow().notNull(),

});

// Database lock: prevents simultaneous execution of the same job.
export const jobLocks = pgTable("job_locks", {
  jobName: text("job_name").primaryKey(),

  runId: integer("run_id")
    .notNull()
    .references(() => scheduledRuns.id, {
      onDelete: "cascade",
    }),

  lockedAt: timestamp("locked_at")
    .notNull()
    .defaultNow(),
});


export const draftImages = pgTable("draft_images", {
  id: serial("id").primaryKey(),
  draftId: integer("draft_id")
    .notNull()
    .references(() => drafts.id, { onDelete: "cascade" })
    .unique(),
  imageId: uuid("image_id").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const draftVideos = pgTable('draft_videos', {
  id: serial('id').primaryKey(),
  draftId: integer('draft_id').notNull().unique().references(() => drafts.id, { onDelete: 'cascade' }),
  videoId: uuid('video_id').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
