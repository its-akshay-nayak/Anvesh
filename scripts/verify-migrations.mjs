#!/usr/bin/env node
/**
 * Verifies migration folder integrity and that schema.ts columns
 * added after 0010 are covered by SQL migrations.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const migrationsDir = path.join(root, 'lib/db/migrations');
const journalPath = path.join(migrationsDir, 'meta/_journal.json');
const schemaPath = path.join(root, 'lib/db/schema.ts');

const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8'));
const tags = journal.entries.map((e) => e.tag);
const sqlFiles = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith('.sql'))
  .map((f) => f.replace(/\.sql$/, ''))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

const errors = [];

if (tags.length !== sqlFiles.length) {
  errors.push(`Journal count (${tags.length}) != SQL file count (${sqlFiles.length})`);
}

for (const tag of tags) {
  if (!sqlFiles.includes(tag)) errors.push(`Journal entry missing SQL file: ${tag}`);
}
for (const file of sqlFiles) {
  if (!tags.includes(file)) errors.push(`SQL file missing from journal: ${file}`);
}

for (let i = 0; i < journal.entries.length; i++) {
  if (journal.entries[i].idx !== i) {
    errors.push(`Journal idx mismatch at position ${i}: expected ${i}, got ${journal.entries[i].idx}`);
  }
}

const allSql = sqlFiles
  .map((tag) => fs.readFileSync(path.join(migrationsDir, `${tag}.sql`), 'utf8'))
  .join('\n');

/** Columns/tables the app expects — must appear in at least one migration SQL file. */
const requiredInMigrations = [
  { label: 'Chatbot.maxContextTokens', patterns: [/maxContextTokens/i] },
  { label: 'Chatbot.temperature', patterns: [/temperature/i] },
  { label: 'Chatbot.maxTokens', patterns: [/maxTokens/i] },
  { label: 'User.isApproved', patterns: [/isApproved/i] },
  { label: 'User.isAdmin', patterns: [/isAdmin/i] },
  { label: 'ManagedFile.embeddingStatus', patterns: [/embeddingStatus/i] },
  { label: 'ManagedFile.folderId', patterns: [/folderId/i] },
  { label: 'StudentMessage.responseTimeMs', patterns: [/responseTimeMs/i] },
  { label: 'ChatbotAnalyticsSummary.avgResponseTimeMs', patterns: [/avgResponseTimeMs/i] },
  { label: 'CrawledPage table', patterns: [/CREATE TABLE IF NOT EXISTS "CrawledPage"/i] },
  { label: 'CrawledSource table', patterns: [/CREATE TABLE IF NOT EXISTS "CrawledSource"/i] },
  { label: 'FileFolder table', patterns: [/CREATE TABLE IF NOT EXISTS "FileFolder"/i] },
  { label: 'Chatbot platform tables', patterns: [/CREATE TABLE IF NOT EXISTS "Chatbot"/i] },
];

for (const { label, patterns } of requiredInMigrations) {
  if (!patterns.some((p) => p.test(allSql))) {
    errors.push(`Missing migration coverage for ${label}`);
  }
}

// Schema mentions columns that must exist in migrations
const schema = fs.readFileSync(schemaPath, 'utf8');
const schemaOnlyColumns = [
  'maxContextTokens',
  'isApproved',
  'isAdmin',
  'embeddingStatus',
  'embeddingError',
  'folderId',
  'responseTimeMs',
  'avgResponseTimeMs',
  'temperature',
  'maxTokens',
];

for (const col of schemaOnlyColumns) {
  if (schema.includes(col) && !allSql.includes(`"${col}"`) && !allSql.includes(col)) {
    errors.push(`schema.ts uses "${col}" but no migration SQL references it`);
  }
}

if (errors.length > 0) {
  console.error('❌ Migration verification failed:\n');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`✅ Migrations OK: ${tags.length} files, journal in sync, schema columns covered.`);
