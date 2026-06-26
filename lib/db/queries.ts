import 'server-only';

import {
  and,
  asc,
  avg,
  count,
  countDistinct,
  desc,
  eq,
  gt,
  gte,
  inArray,
  like,
  lt,
  sql,
  type SQL,
} from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import {
  user,
  chat,
  type User,
  document,
  type Suggestion,
  suggestion,
  message,
  vote,
  type DBMessage,
  type Chat,
  stream,
  managedFile,
  type DBManagedFileType,
  tag,
  fileFolder,
  type DBFileFolder,
  chatbot,
  chatbotFile,
  studentSession,
  studentMessage,
  chatbotAnalyticsSummary,
  crawledSource,
  crawledPage,
  type DBChatbot,
  type DBStudentSession,
  type DBStudentMessage,
  type DBChatbotAnalyticsSummary,
  type DBCrawledSource,
  type DBCrawledPage,
  type NewManagedFile,
} from './schema';
import type { ArtifactKind } from '@/components/artifact/artifact';
import { generateUUID } from '../utils';
import { generateHashedPassword } from './utils';
import type { VisibilityType } from '@/components/chat/visibility-selector';
import { getEffectiveVectorDimension } from '@/lib/ai/embeddings';
import { store as vectorStore } from './vector-store';

// Optionally, if not using email/pass login, you can
// use the Drizzle adapter for Auth.js / NextAuth
// https://authjs.dev/reference/adapter/drizzle

// biome-ignore lint: Forbidden non-null assertion.
const client = postgres(process.env.POSTGRES_URL!);
const db = drizzle(client);

export type { NewManagedFile } from './schema';

export async function getUser(email: string): Promise<Array<User>> {
  try {
    return await db.select().from(user).where(eq(user.email, email));
  } catch (error) {
    console.error('Failed to get user from database');
    throw error;
  }
}

/** Returns ALL users including guests — used only for first-user bootstrap checks */
export async function getAllUsers(): Promise<Array<User>> {
  return await db.select().from(user).orderBy(asc(user.email));
}

/**
 * Returns only real registered users (excludes guest session accounts).
 * Guest accounts have emails like "guest-1234567890" — no "@" character.
 * Use this for admin UI and any place that should not show anonymous sessions.
 */
export async function getRealUsers(): Promise<Array<User>> {
  return await db
    .select()
    .from(user)
    .where(like(user.email, '%@%'))
    .orderBy(asc(user.email));
}

export async function approveUser(userId: string): Promise<void> {
  await db.update(user).set({ isApproved: true }).where(eq(user.id, userId));
}

export async function rejectUser(userId: string): Promise<void> {
  await db.delete(user).where(eq(user.id, userId));
}

export async function setUserAdmin(userId: string, isAdmin: boolean): Promise<void> {
  await db.update(user).set({ isAdmin }).where(eq(user.id, userId));
}

export async function countPendingUsers(): Promise<number> {
  const [row] = await db
    .select({ count: count() })
    .from(user)
    .where(and(like(user.email, '%@%'), eq(user.isApproved, false)));
  return Number(row?.count ?? 0);
}

export async function autoApproveGoogleUser(email: string): Promise<void> {
  await db.update(user).set({ isApproved: true }).where(eq(user.email, email));
}

export async function createUser(
  email: string,
  password: string,
  profile?: { name?: string; institution?: string; role?: string },
) {
  const hashedPassword = generateHashedPassword(password);
  try {
    return await db.insert(user).values({
      email,
      password: hashedPassword,
      name: profile?.name ?? null,
      institution: profile?.institution ?? null,
      role: profile?.role ?? 'professor',
    });
  } catch (error) {
    console.error('Failed to create user in database');
    throw error;
  }
}

export async function createGuestUser() {
  const email = `guest-${Date.now()}`;
  const password = generateHashedPassword(generateUUID());

  try {
    return await db.insert(user).values({ email, password }).returning({
      id: user.id,
      email: user.email,
    });
  } catch (error) {
    console.error('Failed to create guest user in database');
    throw error;
  }
}

export async function saveChat({
  id,
  userId,
  title,
  visibility,
}: {
  id: string;
  userId: string;
  title: string;
  visibility: VisibilityType;
}) {
  try {
    return await db.insert(chat).values({
      id,
      createdAt: new Date(),
      userId,
      title,
      visibility,
    });
  } catch (error) {
    console.error('Failed to save chat in database');
    throw error;
  }
}

export async function deleteChatById({ id }: { id: string }) {
  try {
    await db.delete(vote).where(eq(vote.chatId, id));
    await db.delete(message).where(eq(message.chatId, id));
    await db.delete(stream).where(eq(stream.chatId, id));

    const [chatsDeleted] = await db
      .delete(chat)
      .where(eq(chat.id, id))
      .returning();
    return chatsDeleted;
  } catch (error) {
    console.error('Failed to delete chat by id from database');
    throw error;
  }
}

export async function getChatsByUserId({
  id,
  limit,
  startingAfter,
  endingBefore,
}: {
  id: string;
  limit: number;
  startingAfter: string | null;
  endingBefore: string | null;
}) {
  try {
    const extendedLimit = limit + 1;

    const query = (whereCondition?: SQL<any>) =>
      db
        .select()
        .from(chat)
        .where(
          whereCondition
            ? and(whereCondition, eq(chat.userId, id))
            : eq(chat.userId, id),
        )
        .orderBy(desc(chat.createdAt))
        .limit(extendedLimit);

    let filteredChats: Array<Chat> = [];

    if (startingAfter) {
      const [selectedChat] = await db
        .select()
        .from(chat)
        .where(eq(chat.id, startingAfter))
        .limit(1);

      if (!selectedChat) {
        throw new Error(`Chat with id ${startingAfter} not found`);
      }

      filteredChats = await query(gt(chat.createdAt, selectedChat.createdAt));
    } else if (endingBefore) {
      const [selectedChat] = await db
        .select()
        .from(chat)
        .where(eq(chat.id, endingBefore))
        .limit(1);

      if (!selectedChat) {
        throw new Error(`Chat with id ${endingBefore} not found`);
      }

      filteredChats = await query(lt(chat.createdAt, selectedChat.createdAt));
    } else {
      filteredChats = await query();
    }

    const hasMore = filteredChats.length > limit;

    return {
      chats: hasMore ? filteredChats.slice(0, limit) : filteredChats,
      hasMore,
    };
  } catch (error) {
    console.error('Failed to get chats by user from database');
    throw error;
  }
}

export async function getChatById({ id }: { id: string }) {
  try {
    const [selectedChat] = await db.select().from(chat).where(eq(chat.id, id));
    return selectedChat;
  } catch (error) {
    console.error('Failed to get chat by id from database');
    throw error;
  }
}

export async function saveMessages({
  messages,
}: {
  messages: Array<DBMessage>;
}) {
  try {
    return await db.insert(message).values(messages);
  } catch (error) {
    console.error('Failed to save messages in database', error);
    throw error;
  }
}

export async function getMessagesByChatId({ id }: { id: string }) {
  try {
    return await db
      .select()
      .from(message)
      .where(eq(message.chatId, id))
      .orderBy(asc(message.createdAt));
  } catch (error) {
    console.error('Failed to get messages by chat id from database', error);
    throw error;
  }
}

export async function voteMessage({
  chatId,
  messageId,
  type,
}: {
  chatId: string;
  messageId: string;
  type: 'up' | 'down';
}) {
  try {
    const [existingVote] = await db
      .select()
      .from(vote)
      .where(and(eq(vote.messageId, messageId)));

    if (existingVote) {
      return await db
        .update(vote)
        .set({ isUpvoted: type === 'up' })
        .where(and(eq(vote.messageId, messageId), eq(vote.chatId, chatId)));
    }
    return await db.insert(vote).values({
      chatId,
      messageId,
      isUpvoted: type === 'up',
    });
  } catch (error) {
    console.error('Failed to upvote message in database', error);
    throw error;
  }
}

export async function getVotesByChatId({ id }: { id: string }) {
  try {
    return await db.select().from(vote).where(eq(vote.chatId, id));
  } catch (error) {
    console.error('Failed to get votes by chat id from database', error);
    throw error;
  }
}

export async function saveDocument({
  id,
  title,
  kind,
  content,
  userId,
}: {
  id: string;
  title: string;
  kind: ArtifactKind;
  content: string;
  userId: string;
}) {
  try {
    return await db
      .insert(document)
      .values({
        id,
        title,
        kind,
        content,
        userId,
        createdAt: new Date(),
      })
      .returning();
  } catch (error) {
    console.error('Failed to save document in database');
    throw error;
  }
}

export async function getDocumentsById({ id }: { id: string }) {
  try {
    const documents = await db
      .select()
      .from(document)
      .where(eq(document.id, id))
      .orderBy(asc(document.createdAt));

    return documents;
  } catch (error) {
    console.error('Failed to get document by id from database');
    throw error;
  }
}

export async function getDocumentById({ id }: { id: string }) {
  try {
    const [selectedDocument] = await db
      .select()
      .from(document)
      .where(eq(document.id, id))
      .orderBy(desc(document.createdAt));

    return selectedDocument;
  } catch (error) {
    console.error('Failed to get document by id from database');
    throw error;
  }
}

export async function deleteDocumentsByIdAfterTimestamp({
  id,
  timestamp,
}: {
  id: string;
  timestamp: Date;
}) {
  try {
    await db
      .delete(suggestion)
      .where(
        and(
          eq(suggestion.documentId, id),
          gt(suggestion.documentCreatedAt, timestamp),
        ),
      );

    return await db
      .delete(document)
      .where(and(eq(document.id, id), gt(document.createdAt, timestamp)))
      .returning();
  } catch (error) {
    console.error(
      'Failed to delete documents by id after timestamp from database',
    );
    throw error;
  }
}

export async function saveSuggestions({
  suggestions,
}: {
  suggestions: Array<Suggestion>;
}) {
  try {
    return await db.insert(suggestion).values(suggestions);
  } catch (error) {
    console.error('Failed to save suggestions in database');
    throw error;
  }
}

export async function getSuggestionsByDocumentId({
  documentId,
}: {
  documentId: string;
}) {
  try {
    return await db
      .select()
      .from(suggestion)
      .where(and(eq(suggestion.documentId, documentId)));
  } catch (error) {
    console.error(
      'Failed to get suggestions by document version from database',
    );
    throw error;
  }
}

export async function getMessageById({ id }: { id: string }) {
  try {
    return await db.select().from(message).where(eq(message.id, id));
  } catch (error) {
    console.error('Failed to get message by id from database');
    throw error;
  }
}

export async function deleteMessagesByChatIdAfterTimestamp({
  chatId,
  timestamp,
}: {
  chatId: string;
  timestamp: Date;
}) {
  try {
    const messagesToDelete = await db
      .select({ id: message.id })
      .from(message)
      .where(
        and(eq(message.chatId, chatId), gte(message.createdAt, timestamp)),
      );

    const messageIds = messagesToDelete.map((message) => message.id);

    if (messageIds.length > 0) {
      await db
        .delete(vote)
        .where(
          and(eq(vote.chatId, chatId), inArray(vote.messageId, messageIds)),
        );

      return await db
        .delete(message)
        .where(
          and(eq(message.chatId, chatId), inArray(message.id, messageIds)),
        );
    }
  } catch (error) {
    console.error(
      'Failed to delete messages by id after timestamp from database',
    );
    throw error;
  }
}

export async function updateChatVisiblityById({
  chatId,
  visibility,
}: {
  chatId: string;
  visibility: 'private' | 'public';
}) {
  try {
    return await db.update(chat).set({ visibility }).where(eq(chat.id, chatId));
  } catch (error) {
    console.error('Failed to update chat visibility in database');
    throw error;
  }
}

export async function getMessageCountByUserId({
  id,
  differenceInHours,
}: { id: string; differenceInHours: number }) {
  try {
    const twentyFourHoursAgo = new Date(
      Date.now() - differenceInHours * 60 * 60 * 1000,
    );

    const [stats] = await db
      .select({ count: count(message.id) })
      .from(message)
      .innerJoin(chat, eq(message.chatId, chat.id))
      .where(
        and(
          eq(chat.userId, id),
          gte(message.createdAt, twentyFourHoursAgo),
          eq(message.role, 'user'),
        ),
      )
      .execute();

    return stats?.count ?? 0;
  } catch (error) {
    console.error(
      'Failed to get message count by user id for the last 24 hours from database',
    );
    throw error;
  }
}

export async function createStreamId({
  streamId,
  chatId,
}: {
  streamId: string;
  chatId: string;
}) {
  try {
    await db
      .insert(stream)
      .values({ id: streamId, chatId, createdAt: new Date() });
  } catch (error) {
    console.error('Failed to create stream id in database');
    throw error;
  }
}

export async function getStreamIdsByChatId({ chatId }: { chatId: string }) {
  try {
    const streamIds = await db
      .select({ id: stream.id })
      .from(stream)
      .where(eq(stream.chatId, chatId))
      .orderBy(asc(stream.createdAt))
      .execute();

    return streamIds.map(({ id }) => id);
  } catch (error) {
    console.error('Failed to get stream ids by chat id from database');
    throw error;
  }
}

export async function createManagedFile(
  newFile: NewManagedFile,
): Promise<DBManagedFileType | null> {
  try {
    const [result] = await db
      .insert(managedFile)
      .values({
        ...newFile,
        uploadedAt: new Date(),
        isEmbedded: false,
        embeddingStatus: 'pending',
      })
      .returning();
    return result || null;
  } catch (error) {
    console.error('Failed to create managed file in database', error);
    return null;
  }
}

export async function updateManagedFile({
  id,
  isEmbedded,
  aiSummary,
  tags,
  embeddingStatus,
  embeddingError,
}: {
  id: string;
  isEmbedded?: boolean;
  aiSummary?: string;
  tags?: string[];
  embeddingStatus?: 'pending' | 'processing' | 'ready' | 'error';
  embeddingError?: string | null;
}): Promise<DBManagedFileType | null> {
  try {
    const [result] = await db
      .update(managedFile)
      .set({
        ...(isEmbedded !== undefined ? { isEmbedded } : {}),
        ...(aiSummary !== undefined ? { aiSummary } : {}),
        ...(tags !== undefined ? { tags } : {}),
        ...(embeddingStatus !== undefined ? { embeddingStatus } : {}),
        ...(embeddingError !== undefined ? { embeddingError } : {}),
      })
      .where(eq(managedFile.id, id))
      .returning();
    return result || null;
  } catch (error) {
    console.error('Failed to update managed file', error);
    return null;
  }
}

export async function setFileEmbeddingState(
  id: string,
  state: {
    embeddingStatus: 'pending' | 'processing' | 'ready' | 'error';
    embeddingError?: string | null;
    isEmbedded?: boolean;
    aiSummary?: string;
    tags?: string[];
  },
): Promise<void> {
  await updateManagedFile({ id, ...state });
}

export async function getManagedFileById(
  id: string,
): Promise<DBManagedFileType | null> {
  try {
    const [result] = await db
      .select()
      .from(managedFile)
      .where(eq(managedFile.id, id));
    return result || null;
  } catch (error) {
    console.error('Failed to get managed file by id', error);
    return null;
  }
}

export async function getManagedFilesByUserId(
  userId: string,
): Promise<DBManagedFileType[]> {
  try {
    const results = await db
      .select()
      .from(managedFile)
      .where(eq(managedFile.userId, userId))
      .orderBy(desc(managedFile.uploadedAt));
    return results;
  } catch (error) {
    console.error('Failed to get managed files by user id', error);
    return [];
  }
}

export async function deleteManagedFile(
  id: string,
): Promise<DBManagedFileType | null> {
  try {
    // First find the file to check if it's embedded
    const fileToDelete = await getManagedFileById(id);
    if (!fileToDelete) return null;

    // Delete from vector store if embedded
    if (fileToDelete.isEmbedded) {
      const indexName = process.env.INDEX_NAME as string;
      try {
        // Get all vectors for the file
        const vector = new Array(getEffectiveVectorDimension()).fill(0) as number[];
        const vectors = await vectorStore.query({
          queryVector: vector,
          indexName,
          topK: 1000,
          filter: {
            fileId: id,
          },
        });

        // Wtf is mastra naming this?
        for (const vector of vectors) {
          await vectorStore.deleteIndexById(indexName, vector.id);
        }
      } catch (vectorStoreError) {
        console.error('Error deleting from vector store', vectorStoreError);
        // Continue with DB deletion even if vector store deletion fails
      }
    }

    // Delete from database
    const [result] = await db
      .delete(managedFile)
      .where(eq(managedFile.id, id))
      .returning();

    return result || null;
  } catch (error) {
    console.error('Failed to delete managed file', error);
    return null;
  }
}

export async function getAllTags(userId: string): Promise<string[]> {
  try {
    const tags = await db
      .select({ name: tag.name })
      .from(tag)
      .where(eq(tag.userId, userId))
      .orderBy(asc(tag.name));
    return tags.map((t) => t.name);
  } catch (error) {
    console.error('Failed to get tags', error);
    return [];
  }
}

export async function createTagIfNotExists(
  tagName: string,
  userId: string,
): Promise<boolean> {
  try {
    await db
      .insert(tag)
      .values({ name: tagName, userId })
      .onConflictDoNothing();
    return true;
  } catch (error) {
    console.error('Failed to create tag', error);
    return false;
  }
}

export async function deleteTag(id: string): Promise<boolean> {
  try {
    await db.delete(tag).where(eq(tag.id, id));
    return true;
  } catch (error) {
    console.error('Failed to delete tag', error);
    return false;
  }
}

// ─── EduAI: Chatbot Queries ──────────────────────────────────────────────────

export async function createChatbot(data: {
  slug: string;
  name: string;
  description?: string;
  avatarEmoji?: string;
  welcomeMessage?: string;
  systemPrompt?: string;
  modelId?: string;
  themeColor?: string;
  isPublic?: boolean;
  conversationStarters?: string[];
  userId: string;
}): Promise<DBChatbot | null> {
  try {
    const [result] = await db
      .insert(chatbot)
      .values({
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();
    return result || null;
  } catch (error) {
    console.error('Failed to create chatbot', error);
    return null;
  }
}

export async function getChatbotsByUserId(userId: string): Promise<DBChatbot[]> {
  try {
    return await db
      .select()
      .from(chatbot)
      .where(eq(chatbot.userId, userId))
      .orderBy(desc(chatbot.createdAt));
  } catch (error) {
    console.error('Failed to get chatbots by user', error);
    return [];
  }
}

export async function getChatbotById(id: string): Promise<DBChatbot | null> {
  try {
    const [result] = await db.select().from(chatbot).where(eq(chatbot.id, id));
    return result || null;
  } catch (error) {
    console.error('Failed to get chatbot by id', error);
    return null;
  }
}

export async function getChatbotBySlug(slug: string): Promise<DBChatbot | null> {
  try {
    const [result] = await db.select().from(chatbot).where(eq(chatbot.slug, slug));
    return result || null;
  } catch (error) {
    console.error('Failed to get chatbot by slug', error);
    return null;
  }
}

export async function updateChatbot(
  id: string,
  data: Partial<{
    name: string;
    description: string;
    avatarEmoji: string;
    welcomeMessage: string;
    systemPrompt: string;
    modelId: string;
    themeColor: string;
    isPublic: boolean;
    conversationStarters: string[];
    slug: string;
  }>,
): Promise<DBChatbot | null> {
  try {
    const [result] = await db
      .update(chatbot)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(chatbot.id, id))
      .returning();
    return result || null;
  } catch (error) {
    console.error('Failed to update chatbot', error);
    return null;
  }
}

export async function deleteChatbot(id: string): Promise<boolean> {
  try {
    await db.delete(chatbot).where(eq(chatbot.id, id));
    return true;
  } catch (error) {
    console.error('Failed to delete chatbot', error);
    return false;
  }
}

export async function slugExists(slug: string, excludeId?: string): Promise<boolean> {
  try {
    const query = db.select({ id: chatbot.id }).from(chatbot).where(eq(chatbot.slug, slug));
    const results = await query;
    if (excludeId) {
      return results.some((r) => r.id !== excludeId);
    }
    return results.length > 0;
  } catch {
    return false;
  }
}

// ─── EduAI: ChatbotFile Queries ───────────────────────────────────────────────

export async function linkFileToChatbot(chatbotId: string, fileId: string): Promise<boolean> {
  try {
    await db
      .insert(chatbotFile)
      .values({ chatbotId, fileId })
      .onConflictDoNothing();
    return true;
  } catch (error) {
    console.error('Failed to link file to chatbot', error);
    return false;
  }
}

export async function unlinkFileFromChatbot(chatbotId: string, fileId: string): Promise<boolean> {
  try {
    await db
      .delete(chatbotFile)
      .where(and(eq(chatbotFile.chatbotId, chatbotId), eq(chatbotFile.fileId, fileId)));
    return true;
  } catch (error) {
    console.error('Failed to unlink file from chatbot', error);
    return false;
  }
}

export async function getFilesByChatbotId(chatbotId: string): Promise<DBManagedFileType[]> {
  try {
    const results = await db
      .select({ file: managedFile })
      .from(chatbotFile)
      .innerJoin(managedFile, eq(chatbotFile.fileId, managedFile.id))
      .where(eq(chatbotFile.chatbotId, chatbotId))
      .orderBy(desc(managedFile.uploadedAt));
    return results.map((r) => r.file);
  } catch (error) {
    console.error('Failed to get files by chatbot id', error);
    return [];
  }
}

export async function getChatbotFileIds(chatbotId: string): Promise<string[]> {
  try {
    const results = await db
      .select({ fileId: chatbotFile.fileId })
      .from(chatbotFile)
      .where(eq(chatbotFile.chatbotId, chatbotId));
    return results.map((r) => r.fileId);
  } catch (error) {
    console.error('Failed to get chatbot file ids', error);
    return [];
  }
}

/**
 * Returns ALL source IDs for a chatbot's knowledge base:
 *   - ManagedFile IDs (from uploaded + linked files)
 *   - CrawledSource IDs for embedded web crawls
 *     (stored as `fileId` in the vector metadata by the crawler)
 *
 * Pass this array directly to buildRAGContext as `fileIds`.
 */
export async function getChatbotAllSourceIds(chatbotId: string): Promise<string[]> {
  try {
    const [fileResults, crawlResults] = await Promise.all([
      db
        .select({ fileId: chatbotFile.fileId })
        .from(chatbotFile)
        .where(eq(chatbotFile.chatbotId, chatbotId)),
      db
        .select({ id: crawledSource.id })
        .from(crawledSource)
        .where(
          and(
            eq(crawledSource.chatbotId, chatbotId),
            eq(crawledSource.status, 'embedded'),
          ),
        ),
    ]);
    return [
      ...fileResults.map((r) => r.fileId),
      ...crawlResults.map((r) => r.id),
    ];
  } catch (error) {
    console.error('Failed to get chatbot all source ids', error);
    return [];
  }
}

/**
 * Returns a unified LinkedFile[] list for the anti-hallucination file manifest:
 *   - Uploaded ManagedFiles (with AI summary)
 *   - Embedded CrawledSources (displayed as "Web: url")
 *
 * Pass this array directly to buildRAGContext as `linkedFiles`.
 */
export async function getChatbotAllLinkedContent(chatbotId: string): Promise<
  Array<{ id: string; name: string; aiSummary: string | null; blobUrl: string | null }>
> {
  try {
    const [files, crawls] = await Promise.all([
      db
        .select({ file: managedFile })
        .from(chatbotFile)
        .innerJoin(managedFile, eq(chatbotFile.fileId, managedFile.id))
        .where(eq(chatbotFile.chatbotId, chatbotId))
        .orderBy(desc(managedFile.uploadedAt)),
      db
        .select({
          id: crawledSource.id,
          url: crawledSource.url,
          title: crawledSource.title,
          pageCount: crawledSource.pageCount,
        })
        .from(crawledSource)
        .where(
          and(
            eq(crawledSource.chatbotId, chatbotId),
            eq(crawledSource.status, 'embedded'),
          ),
        ),
    ]);

    const fileItems = files.map((r) => ({
      id: r.file.id,
      name: r.file.name,
      aiSummary: r.file.aiSummary ?? null,
      blobUrl: r.file.blobUrl ?? null,
    }));

    const crawlItems = crawls.map((c) => ({
      id: c.id,
      name: c.title ? `Web: ${c.title}` : `Web: ${c.url}`,
      aiSummary: c.pageCount > 0 ? `${c.pageCount} page${c.pageCount !== 1 ? 's' : ''} crawled` : null,
      blobUrl: c.url,
    }));

    return [...fileItems, ...crawlItems];
  } catch (error) {
    console.error('Failed to get chatbot all linked content', error);
    return [];
  }
}

// ─── EduAI: Student Session Queries ──────────────────────────────────────────

export async function getOrCreateStudentSession(
  chatbotId: string,
  sessionToken: string,
  metadata?: { country?: string; lang?: string; userAgent?: string },
): Promise<DBStudentSession | null> {
  try {
    const [existing] = await db
      .select()
      .from(studentSession)
      .where(
        and(
          eq(studentSession.chatbotId, chatbotId),
          eq(studentSession.sessionToken, sessionToken),
        ),
      );
    if (existing) {
      const [updated] = await db
        .update(studentSession)
        .set({ lastActiveAt: new Date() })
        .where(eq(studentSession.id, existing.id))
        .returning();
      return updated || existing;
    }
    const [created] = await db
      .insert(studentSession)
      .values({
        chatbotId,
        sessionToken,
        metadata: metadata ?? {},
        createdAt: new Date(),
        lastActiveAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [studentSession.chatbotId, studentSession.sessionToken],
        set: { lastActiveAt: new Date() },
      })
      .returning();
    return created || null;
  } catch (error) {
    console.error('Failed to get or create student session', error);
    return null;
  }
}

export async function getStudentSessionsByBotId(
  chatbotId: string,
  limit = 50,
  offset = 0,
): Promise<DBStudentSession[]> {
  try {
    return await db
      .select()
      .from(studentSession)
      .where(eq(studentSession.chatbotId, chatbotId))
      .orderBy(desc(studentSession.lastActiveAt))
      .limit(limit)
      .offset(offset);
  } catch (error) {
    console.error('Failed to get student sessions', error);
    return [];
  }
}

// ─── EduAI: Student Message Queries ──────────────────────────────────────────

export async function saveStudentMessage(data: {
  sessionId: string;
  chatbotId: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: Array<{ id: string; url: string; title: string }>;
  hadKnowledgeBaseHit?: boolean;
  responseTimeMs?: number;
}): Promise<DBStudentMessage | null> {
  try {
    const [result] = await db
      .insert(studentMessage)
      .values({
        ...data,
        hadKnowledgeBaseHit: data.hadKnowledgeBaseHit ?? false,
        createdAt: new Date(),
      })
      .returning();
    return result || null;
  } catch (error) {
    console.error('Failed to save student message', error);
    return null;
  }
}

export async function getStudentMessagesBySessionId(
  sessionId: string,
): Promise<DBStudentMessage[]> {
  try {
    return await db
      .select()
      .from(studentMessage)
      .where(eq(studentMessage.sessionId, sessionId))
      .orderBy(asc(studentMessage.createdAt));
  } catch (error) {
    console.error('Failed to get student messages by session', error);
    return [];
  }
}

export async function rateStudentMessage(
  messageId: string,
  isHelpful: boolean,
): Promise<boolean> {
  try {
    await db
      .update(studentMessage)
      .set({ isHelpful })
      .where(eq(studentMessage.id, messageId));
    return true;
  } catch (error) {
    console.error('Failed to rate student message', error);
    return false;
  }
}

export async function getKnowledgeGapsByBotId(
  chatbotId: string,
  limit = 20,
): Promise<DBStudentMessage[]> {
  try {
    return await db
      .select()
      .from(studentMessage)
      .where(
        and(
          eq(studentMessage.chatbotId, chatbotId),
          eq(studentMessage.role, 'user'),
          eq(studentMessage.hadKnowledgeBaseHit, false),
        ),
      )
      .orderBy(desc(studentMessage.createdAt))
      .limit(limit);
  } catch (error) {
    console.error('Failed to get knowledge gaps', error);
    return [];
  }
}

// ─── EduAI: Analytics Queries ─────────────────────────────────────────────────

export async function getChatbotAnalytics(chatbotId: string): Promise<{
  totalMessages: number;
  totalSessions: number;
  avgRating: number | null;
  unansweredCount: number;
  dailyStats: DBChatbotAnalyticsSummary[];
}> {
  try {
    const [totals] = await db
      .select({
        totalMessages: count(studentMessage.id),
        totalSessions: countDistinct(studentMessage.sessionId),
        avgRating: avg(sql<number>`CAST(${studentMessage.isHelpful} AS int)`),
        unansweredCount: count(
          sql`CASE WHEN ${studentMessage.hadKnowledgeBaseHit} = false AND ${studentMessage.role} = 'assistant' THEN 1 END`,
        ),
      })
      .from(studentMessage)
      .where(eq(studentMessage.chatbotId, chatbotId));

    const dailyStats = await db
      .select()
      .from(chatbotAnalyticsSummary)
      .where(eq(chatbotAnalyticsSummary.chatbotId, chatbotId))
      .orderBy(asc(chatbotAnalyticsSummary.date))
      .limit(30);

    return {
      totalMessages: totals?.totalMessages ?? 0,
      totalSessions: totals?.totalSessions ?? 0,
      avgRating: totals?.avgRating !== null ? Number(totals?.avgRating) : null,
      unansweredCount: totals?.unansweredCount ?? 0,
      dailyStats,
    };
  } catch (error) {
    console.error('Failed to get chatbot analytics', error);
    return {
      totalMessages: 0,
      totalSessions: 0,
      avgRating: null,
      unansweredCount: 0,
      dailyStats: [],
    };
  }
}

export async function upsertDailyAnalytics(
  chatbotId: string,
  dateStr: string,
  stats: {
    totalMessages: number;
    uniqueSessions: number;
    avgResponseRating?: number | null;
    topQuestions?: string[];
    unansweredCount: number;
  },
): Promise<void> {
  try {
    await db
      .insert(chatbotAnalyticsSummary)
      .values({
        chatbotId,
        date: dateStr,
        ...stats,
        topQuestions: stats.topQuestions ?? [],
      })
      .onConflictDoNothing();
  } catch (error) {
    console.error('Failed to upsert daily analytics', error);
  }
}

// ─── EduAI: Crawled Source Queries ────────────────────────────────────────────

export async function createCrawledSource(data: {
  chatbotId: string;
  userId: string;
  url: string;
  crawlDepth?: number;
}): Promise<DBCrawledSource | null> {
  try {
    const [result] = await db
      .insert(crawledSource)
      .values({
        ...data,
        crawlDepth: data.crawlDepth ?? 1,
        submittedAt: new Date(),
      })
      .returning();
    return result || null;
  } catch (error) {
    console.error('Failed to create crawled source', error);
    return null;
  }
}

export async function getCrawledSourcesByChatbotId(chatbotId: string): Promise<DBCrawledSource[]> {
  try {
    return await db
      .select()
      .from(crawledSource)
      .where(eq(crawledSource.chatbotId, chatbotId))
      .orderBy(desc(crawledSource.submittedAt));
  } catch (error) {
    console.error('Failed to get crawled sources', error);
    return [];
  }
}

export async function updateCrawledSourceStatus(
  id: string,
  status: 'crawling' | 'embedded' | 'error',
  extra?: { title?: string; pageCount?: number; errorMessage?: string },
): Promise<void> {
  try {
    await db
      .update(crawledSource)
      .set({
        status,
        ...extra,
        completedAt: status === 'embedded' || status === 'error' ? new Date() : undefined,
      })
      .where(eq(crawledSource.id, id));
  } catch (error) {
    console.error('Failed to update crawled source status', error);
  }
}

export async function deleteCrawledSource(id: string): Promise<boolean> {
  try {
    await db.delete(crawledSource).where(eq(crawledSource.id, id));
    return true;
  } catch (error) {
    console.error('Failed to delete crawled source', error);
    return false;
  }
}

// ─── CrawledPage Queries ──────────────────────────────────────────────────────

/**
 * Upsert a crawled page record.
 * On conflict (same crawledSourceId + url) update the hash and status.
 * Returns the existing contentHash so the caller can check if re-embedding is needed.
 */
export async function upsertCrawledPage(data: {
  crawledSourceId: string;
  chatbotId: string;
  url: string;
  title?: string;
  contentHash: string;
  status: 'embedded' | 'skipped' | 'error';
  errorMessage?: string;
}): Promise<DBCrawledPage | null> {
  try {
    const now = new Date();
    const [result] = await db
      .insert(crawledPage)
      .values({
        ...data,
        crawledAt: now,
        embeddedAt: data.status === 'embedded' ? now : undefined,
      })
      .onConflictDoUpdate({
        target: [crawledPage.crawledSourceId, crawledPage.url], // unique index
        set: {
          title: data.title,
          contentHash: data.contentHash,
          status: data.status,
          errorMessage: data.errorMessage ?? null,
          crawledAt: now,
          embeddedAt: data.status === 'embedded' ? now : undefined,
        },
      })
      .returning();
    return result ?? null;
  } catch (error) {
    console.error('Failed to upsert crawled page', error);
    return null;
  }
}

/** Fetch all page records for a crawl job (useful for UI display). */
export async function getCrawledPagesBySourceId(
  crawledSourceId: string,
): Promise<DBCrawledPage[]> {
  try {
    return await db
      .select()
      .from(crawledPage)
      .where(eq(crawledPage.crawledSourceId, crawledSourceId))
      .orderBy(asc(crawledPage.crawledAt));
  } catch (error) {
    console.error('Failed to get crawled pages', error);
    return [];
  }
}

/**
 * Returns a map of url → contentHash for all previously-crawled pages
 * associated with this chatbot. Used by the crawler to skip unchanged pages.
 */
export async function getCrawledPageHashesByChatbotId(
  chatbotId: string,
): Promise<Map<string, string>> {
  try {
    const rows = await db
      .select({ url: crawledPage.url, contentHash: crawledPage.contentHash })
      .from(crawledPage)
      .where(
        and(
          eq(crawledPage.chatbotId, chatbotId),
          eq(crawledPage.status, 'embedded'),
        ),
      );
    const map = new Map<string, string>();
    for (const row of rows) {
      if (row.contentHash) map.set(row.url, row.contentHash);
    }
    return map;
  } catch (error) {
    console.error('Failed to get crawled page hashes', error);
    return new Map();
  }
}

// ─── File Folder Queries ──────────────────────────────────────────────────────

export async function getFoldersByUserId(
  userId: string,
): Promise<DBFileFolder[]> {
  try {
    return await db
      .select()
      .from(fileFolder)
      .where(eq(fileFolder.userId, userId))
      .orderBy(asc(fileFolder.name));
  } catch (error) {
    console.error('Failed to get folders', error);
    return [];
  }
}

export async function createFolder(
  userId: string,
  name: string,
  color = '#6366f1',
): Promise<DBFileFolder | null> {
  try {
    const [result] = await db
      .insert(fileFolder)
      .values({ userId, name, color })
      .returning();
    return result ?? null;
  } catch (error) {
    console.error('Failed to create folder', error);
    return null;
  }
}

export async function renameFolder(
  id: string,
  userId: string,
  name: string,
): Promise<DBFileFolder | null> {
  try {
    const [result] = await db
      .update(fileFolder)
      .set({ name })
      .where(and(eq(fileFolder.id, id), eq(fileFolder.userId, userId)))
      .returning();
    return result ?? null;
  } catch (error) {
    console.error('Failed to rename folder', error);
    return null;
  }
}

export async function deleteFolder(
  id: string,
  userId: string,
): Promise<boolean> {
  try {
    // Files in this folder have their folderId set to NULL (ON DELETE SET NULL)
    await db
      .delete(fileFolder)
      .where(and(eq(fileFolder.id, id), eq(fileFolder.userId, userId)));
    return true;
  } catch (error) {
    console.error('Failed to delete folder', error);
    return false;
  }
}

export async function moveFileToFolder(
  fileId: string,
  userId: string,
  folderId: string | null,
): Promise<boolean> {
  try {
    await db
      .update(managedFile)
      .set({ folderId })
      .where(and(eq(managedFile.id, fileId), eq(managedFile.userId, userId)));
    return true;
  } catch (error) {
    console.error('Failed to move file to folder', error);
    return false;
  }
}

export async function getChatbotHealthScore(chatbotId: string): Promise<number> {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [stats] = await db
      .select({
        total: count(studentMessage.id),
        hits: count(
          sql`CASE WHEN ${studentMessage.hadKnowledgeBaseHit} = true THEN 1 END`,
        ),
      })
      .from(studentMessage)
      .where(
        and(
          eq(studentMessage.chatbotId, chatbotId),
          eq(studentMessage.role, 'assistant'),
          gte(studentMessage.createdAt, sevenDaysAgo),
        ),
      );
    if (!stats || stats.total === 0) return 100;
    return Math.round((stats.hits / stats.total) * 100);
  } catch (error) {
    console.error('Failed to get chatbot health score', error);
    return 100;
  }
}
