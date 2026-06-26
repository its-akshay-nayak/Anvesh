import type { InferSelectModel } from 'drizzle-orm';
import {
  pgTable,
  varchar,
  timestamp,
  json,
  uuid,
  text,
  primaryKey,
  foreignKey,
  boolean,
  integer,
  index,
  uniqueIndex,
  date,
  real,
} from 'drizzle-orm/pg-core';

export const user = pgTable('User', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  email: varchar('email', { length: 64 }).notNull(),
  password: varchar('password', { length: 64 }),
  name: varchar('name', { length: 128 }),
  institution: varchar('institution', { length: 128 }),
  /** 'professor' | 'teacher' | 'researcher' | 'student' | 'other' */
  role: varchar('role', { length: 32 }).default('professor'),
  /** Must be approved by admin before creating chatbots */
  isApproved: boolean('isApproved').notNull().default(false),
  isAdmin: boolean('isAdmin').notNull().default(false),
});

export type User = InferSelectModel<typeof user>;

export const chat = pgTable('Chat', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  createdAt: timestamp('createdAt').notNull(),
  title: text('title').notNull(),
  userId: uuid('userId')
    .notNull()
    .references(() => user.id),
  visibility: varchar('visibility', { enum: ['public', 'private'] })
    .notNull()
    .default('private'),
});

export type Chat = InferSelectModel<typeof chat>;

// DEPRECATED: The following schema is deprecated and will be removed in the future.
// Read the migration guide at https://chat-sdk.dev/docs/migration-guides/message-parts
export const messageDeprecated = pgTable('Message', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  chatId: uuid('chatId')
    .notNull()
    .references(() => chat.id),
  role: varchar('role').notNull(),
  content: json('content').notNull(),
  createdAt: timestamp('createdAt').notNull(),
});

export type MessageDeprecated = InferSelectModel<typeof messageDeprecated>;

export const message = pgTable('Message_v2', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  chatId: uuid('chatId')
    .notNull()
    .references(() => chat.id),
  role: varchar('role').notNull(),
  parts: json('parts').notNull(),
  attachments: json('attachments').notNull(),
  createdAt: timestamp('createdAt').notNull(),
});

export type DBMessage = InferSelectModel<typeof message>;

// DEPRECATED: The following schema is deprecated and will be removed in the future.
// Read the migration guide at https://chat-sdk.dev/docs/migration-guides/message-parts
export const voteDeprecated = pgTable(
  'Vote',
  {
    chatId: uuid('chatId')
      .notNull()
      .references(() => chat.id),
    messageId: uuid('messageId')
      .notNull()
      .references(() => messageDeprecated.id),
    isUpvoted: boolean('isUpvoted').notNull(),
  },
  (table) => {
    return {
      pk: primaryKey({ columns: [table.chatId, table.messageId] }),
    };
  },
);

export type VoteDeprecated = InferSelectModel<typeof voteDeprecated>;

export const vote = pgTable(
  'Vote_v2',
  {
    chatId: uuid('chatId')
      .notNull()
      .references(() => chat.id),
    messageId: uuid('messageId')
      .notNull()
      .references(() => message.id),
    isUpvoted: boolean('isUpvoted').notNull(),
  },
  (table) => {
    return {
      pk: primaryKey({ columns: [table.chatId, table.messageId] }),
    };
  },
);

export type Vote = InferSelectModel<typeof vote>;

export const document = pgTable(
  'Document',
  {
    id: uuid('id').notNull().defaultRandom(),
    createdAt: timestamp('createdAt').notNull(),
    title: text('title').notNull(),
    content: text('content'),
    kind: varchar('text', { enum: ['text', 'code', 'image', 'sheet'] })
      .notNull()
      .default('text'),
    userId: uuid('userId')
      .notNull()
      .references(() => user.id),
  },
  (table) => {
    return {
      pk: primaryKey({ columns: [table.id, table.createdAt] }),
    };
  },
);

export type Document = InferSelectModel<typeof document>;

export const suggestion = pgTable(
  'Suggestion',
  {
    id: uuid('id').notNull().defaultRandom(),
    documentId: uuid('documentId').notNull(),
    documentCreatedAt: timestamp('documentCreatedAt').notNull(),
    originalText: text('originalText').notNull(),
    suggestedText: text('suggestedText').notNull(),
    description: text('description'),
    isResolved: boolean('isResolved').notNull().default(false),
    userId: uuid('userId')
      .notNull()
      .references(() => user.id),
    createdAt: timestamp('createdAt').notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.id] }),
    documentRef: foreignKey({
      columns: [table.documentId, table.documentCreatedAt],
      foreignColumns: [document.id, document.createdAt],
    }),
  }),
);

export type Suggestion = InferSelectModel<typeof suggestion>;

export const stream = pgTable(
  'Stream',
  {
    id: uuid('id').notNull().defaultRandom(),
    chatId: uuid('chatId').notNull(),
    createdAt: timestamp('createdAt').notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.id] }),
    chatRef: foreignKey({
      columns: [table.chatId],
      foreignColumns: [chat.id],
    }),
  }),
);

export type Stream = InferSelectModel<typeof stream>;

export const fileFolder = pgTable(
  'FileFolder',
  {
    id: uuid('id').primaryKey().notNull().defaultRandom(),
    name: varchar('name', { length: 128 }).notNull(),
    color: varchar('color', { length: 16 }).notNull().default('#6366f1'),
    userId: uuid('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('createdAt').notNull().defaultNow(),
  },
  (table) => ({
    userIdx: index('fileFolder_userId_idx').on(table.userId),
  }),
);

export type DBFileFolder = InferSelectModel<typeof fileFolder>;

export const managedFile = pgTable(
  'ManagedFile',
  {
    id: uuid('id').primaryKey().notNull().defaultRandom(),
    name: text('name').notNull(),
    blobUrl: text('blobUrl').notNull(),
    blobDownloadUrl: text('blobDownloadUrl'),
    mimeType: text('mimeType').notNull(),
    size: integer('size').notNull(),
    aiSummary: text('aiSummary'),
    tags: json('tags').$type<string[]>(),
    folderId: uuid('folderId').references(() => fileFolder.id, {
      onDelete: 'set null',
    }),
    uploadedAt: timestamp('uploadedAt', { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    isEmbedded: boolean('isEmbedded').notNull().default(false),
    embeddingStatus: varchar('embeddingStatus', { length: 20 })
      .notNull()
      .default('pending'), // pending | processing | ready | error
    embeddingError: text('embeddingError'),
  },
  (table) => {
    return {
      userIdx: index('managedFile_userId_idx').on(table.userId),
      folderIdx: index('managedFile_folderId_idx').on(table.folderId),
    };
  },
);

export type DBManagedFileType = typeof managedFile.$inferSelect;
export type NewManagedFile = Omit<
  typeof managedFile.$inferInsert,
  'id' | 'uploadedAt' | 'isEmbedded' | 'embeddingStatus' | 'embeddingError'
> & { folderId?: string | null };

export const tag = pgTable('Tag', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  name: varchar('name', { length: 64 }).notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  userId: uuid('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
});

export type DBTag = InferSelectModel<typeof tag>;

// ─── EduAI Platform Tables ───────────────────────────────────────────────────

export const chatbot = pgTable(
  'Chatbot',
  {
    id: uuid('id').primaryKey().notNull().defaultRandom(),
    slug: varchar('slug', { length: 128 }).notNull().unique(),
    name: varchar('name', { length: 128 }).notNull(),
    description: text('description'),
    avatarEmoji: varchar('avatarEmoji', { length: 8 }).notNull().default('🤖'),
    welcomeMessage: text('welcomeMessage').notNull().default('Hi! How can I help you today?'),
    systemPrompt: text('systemPrompt'),
    modelId: varchar('modelId', { length: 64 }).notNull().default('groq-llama3-70b'), // groq/llama-3.3-70b-versatile
    themeColor: varchar('themeColor', { length: 16 }).notNull().default('#6366f1'),
    isPublic: boolean('isPublic').notNull().default(true),
    conversationStarters: json('conversationStarters').$type<string[]>().default([]),
    /** Maximum number of RAG context tokens sent to the LLM (0 = unlimited) */
    maxContextTokens: integer('maxContextTokens').notNull().default(0),
    /** LLM temperature × 100 (0–100 stored as integer; 70 = 0.7). Default 70. */
    temperature: integer('temperature').notNull().default(70),
    /** Max tokens the LLM can generate per response (0 = provider default) */
    maxTokens: integer('maxTokens').notNull().default(0),
    userId: uuid('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('createdAt').notNull().defaultNow(),
    updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  },
  (table) => ({
    userIdx: index('chatbot_userId_idx').on(table.userId),
    slugIdx: index('chatbot_slug_idx').on(table.slug),
  }),
);

export type DBChatbot = InferSelectModel<typeof chatbot>;

export const chatbotFile = pgTable(
  'ChatbotFile',
  {
    chatbotId: uuid('chatbotId')
      .notNull()
      .references(() => chatbot.id, { onDelete: 'cascade' }),
    fileId: uuid('fileId')
      .notNull()
      .references(() => managedFile.id, { onDelete: 'cascade' }),
    addedAt: timestamp('addedAt').notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.chatbotId, table.fileId] }),
  }),
);

export type DBChatbotFile = InferSelectModel<typeof chatbotFile>;

export const studentSession = pgTable(
  'StudentSession',
  {
    id: uuid('id').primaryKey().notNull().defaultRandom(),
    chatbotId: uuid('chatbotId')
      .notNull()
      .references(() => chatbot.id, { onDelete: 'cascade' }),
    sessionToken: varchar('sessionToken', { length: 128 }).notNull(),
    createdAt: timestamp('createdAt').notNull().defaultNow(),
    lastActiveAt: timestamp('lastActiveAt').notNull().defaultNow(),
    metadata: json('metadata').$type<{ country?: string; lang?: string; userAgent?: string }>(),
  },
  (table) => ({
    chatbotIdx: index('studentSession_chatbotId_idx').on(table.chatbotId),
    tokenIdx: index('studentSession_token_idx').on(table.sessionToken),
    chatbotTokenIdx: index('studentSession_chatbotId_token_idx').on(table.chatbotId, table.sessionToken),
    chatbotTokenUniq: uniqueIndex('studentSession_chatbotId_token_uniq').on(
      table.chatbotId,
      table.sessionToken,
    ),
  }),
);

export type DBStudentSession = InferSelectModel<typeof studentSession>;

export const studentMessage = pgTable(
  'StudentMessage',
  {
    id: uuid('id').primaryKey().notNull().defaultRandom(),
    sessionId: uuid('sessionId')
      .notNull()
      .references(() => studentSession.id, { onDelete: 'cascade' }),
    chatbotId: uuid('chatbotId')
      .notNull()
      .references(() => chatbot.id, { onDelete: 'cascade' }),
    role: varchar('role', { enum: ['user', 'assistant'] }).notNull(),
    content: text('content').notNull(),
    sources: json('sources').$type<Array<{ id: string; url: string; title: string }>>(),
    isHelpful: boolean('isHelpful'),
    hadKnowledgeBaseHit: boolean('hadKnowledgeBaseHit').notNull().default(false),
    /** How long the assistant took to generate the response, in milliseconds */
    responseTimeMs: integer('responseTimeMs'),
    createdAt: timestamp('createdAt').notNull().defaultNow(),
  },
  (table) => ({
    sessionIdx: index('studentMessage_sessionId_idx').on(table.sessionId),
    chatbotIdx: index('studentMessage_chatbotId_idx').on(table.chatbotId),
    createdAtIdx: index('studentMessage_createdAt_idx').on(table.createdAt),
  }),
);

export type DBStudentMessage = InferSelectModel<typeof studentMessage>;

export const chatbotAnalyticsSummary = pgTable(
  'ChatbotAnalyticsSummary',
  {
    id: uuid('id').primaryKey().notNull().defaultRandom(),
    chatbotId: uuid('chatbotId')
      .notNull()
      .references(() => chatbot.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    totalMessages: integer('totalMessages').notNull().default(0),
    uniqueSessions: integer('uniqueSessions').notNull().default(0),
    avgResponseRating: real('avgResponseRating'),
    /** Average assistant response latency in milliseconds */
    avgResponseTimeMs: real('avgResponseTimeMs'),
    topQuestions: json('topQuestions').$type<string[]>().default([]),
    unansweredCount: integer('unansweredCount').notNull().default(0),
  },
  (table) => ({
    chatbotDateIdx: index('analyticsSummary_chatbotId_date_idx').on(table.chatbotId, table.date),
  }),
);

export type DBChatbotAnalyticsSummary = InferSelectModel<typeof chatbotAnalyticsSummary>;

export const crawledSource = pgTable(
  'CrawledSource',
  {
    id: uuid('id').primaryKey().notNull().defaultRandom(),
    chatbotId: uuid('chatbotId')
      .notNull()
      .references(() => chatbot.id, { onDelete: 'cascade' }),
    userId: uuid('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    title: text('title'),
    /** 'pending' | 'crawling' | 'embedded' | 'error' */
    status: varchar('status', { length: 32 }).notNull().default('pending'),
    errorMessage: text('errorMessage'),
    pageCount: integer('pageCount').notNull().default(0),
    crawlDepth: integer('crawlDepth').notNull().default(1),
    submittedAt: timestamp('submittedAt').notNull().defaultNow(),
    completedAt: timestamp('completedAt'),
  },
  (table) => ({
    chatbotIdx: index('crawledSource_chatbotId_idx').on(table.chatbotId),
    userIdx: index('crawledSource_userId_idx').on(table.userId),
  }),
);

export type DBCrawledSource = InferSelectModel<typeof crawledSource>;

/**
 * One row per discovered page within a crawl job.
 * contentHash enables deduplication — pages whose content hasn't changed
 * since the last crawl are skipped (no re-embedding cost, no duplicate vectors).
 */
export const crawledPage = pgTable(
  'CrawledPage',
  {
    id: uuid('id').primaryKey().notNull().defaultRandom(),
    crawledSourceId: uuid('crawledSourceId')
      .notNull()
      .references(() => crawledSource.id, { onDelete: 'cascade' }),
    chatbotId: uuid('chatbotId')
      .notNull()
      .references(() => chatbot.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    title: text('title'),
    /** SHA-256 hex digest of the page's extracted text — used for change detection */
    contentHash: varchar('contentHash', { length: 64 }),
    /** 'pending' | 'embedded' | 'skipped' | 'error' */
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    errorMessage: text('errorMessage'),
    crawledAt: timestamp('crawledAt').notNull().defaultNow(),
    embeddedAt: timestamp('embeddedAt'),
  },
  (table) => ({
    sourceIdx: index('crawledPage_sourceId_idx').on(table.crawledSourceId),
    chatbotIdx: index('crawledPage_chatbotId_idx').on(table.chatbotId),
    /** Unique per-source per-URL — enables upsert for re-crawl dedup */
    sourceUrlUniq: uniqueIndex('crawledPage_source_url_uniq').on(
      table.crawledSourceId,
      table.url,
    ),
  }),
);

export type DBCrawledPage = InferSelectModel<typeof crawledPage>;
