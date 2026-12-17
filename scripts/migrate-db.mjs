#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import postgres from "postgres";

const __dirname = dirname(fileURLToPath(import.meta.url));
const schemaPath = join(__dirname, "../lib/db/schema.sql");

const connectionString =
  process.env.POSTGRES_URL ??
  process.env.DATABASE_URL ??
  process.env.POSTGRES_URL_NON_POOLING;

if (!connectionString) {
  console.error("POSTGRES_URL (or DATABASE_URL) is required");
  process.exit(1);
}

const isRemote =
  !connectionString.includes("localhost") && !connectionString.includes("127.0.0.1");

const sql = postgres(connectionString, {
  prepare: false,
  ssl: isRemote ? "require" : undefined,
});

function quoteIdent(name) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
    throw new Error(`Refusing to quote unexpected identifier: ${name}`);
  }
  return `"${name}"`;
}

async function columnSet(table) {
  const rows = await sql`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = ${table}
  `;
  return new Set(rows.map((row) => row.column_name));
}

async function renameConstraints(table) {
  const rows = await sql`
    SELECT con.conname AS name
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public' AND rel.relname = ${table}
  `;
  for (const row of rows) {
    const next = `legacy_${row.name}`.slice(0, 63);
    await sql.unsafe(
      `ALTER TABLE ${quoteIdent(table)} RENAME CONSTRAINT ${quoteIdent(row.name)} TO ${quoteIdent(next)}`,
    );
  }
}

async function renameIndexes(table) {
  const rows = await sql`
    SELECT indexname
    FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = ${table}
  `;
  for (const row of rows) {
    if (row.indexname.startsWith("legacy_")) {
      continue;
    }
    const next = `legacy_${row.indexname}`.slice(0, 63);
    await sql.unsafe(`ALTER INDEX ${quoteIdent(row.indexname)} RENAME TO ${quoteIdent(next)}`);
  }
}

async function preserveLegacyTable(table, legacyName, isLegacy) {
  const columns = await columnSet(table);
  if (!isLegacy(columns)) {
    return;
  }
  await renameConstraints(table);
  await renameIndexes(table);
  await sql.unsafe(`ALTER TABLE ${quoteIdent(table)} RENAME TO ${quoteIdent(legacyName)}`);
  console.log(`Preserved legacy ${table} as ${legacyName} (no rows dropped).`);
}

function statementsFromSchema(schema) {
  return schema
    .split(";")
    .map((statement) => statement.trim())
    .filter((statement) => statement.replace(/--[^\n]*/g, "").trim().length > 0);
}

async function main() {
  await preserveLegacyTable(
    "subscriptions",
    "subscriptions_paddle_legacy",
    (columns) => columns.has("price_id") && !columns.has("plan_key"),
  );
  await preserveLegacyTable(
    "customers",
    "customers_paddle_legacy",
    (columns) => columns.has("customer_id") && !columns.has("email_normalized"),
  );

  const schema = readFileSync(schemaPath, "utf8");
  for (const statement of statementsFromSchema(schema)) {
    await sql.unsafe(`${statement};`);
    console.log(`Applied: ${statement.split("\n").find((line) => line.trim())}…`);
  }

  await sql.end();
  console.log("Database migration complete.");
}

main().catch(async (error) => {
  console.error("Migration failed:", error);
  await sql.end().catch(() => undefined);
  process.exit(1);
});
