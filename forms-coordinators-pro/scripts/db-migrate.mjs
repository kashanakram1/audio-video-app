// Apply supabase/migrations/0001_init.sql over the direct Supabase URI.
// The migration is idempotent and NON-destructive (CREATE TABLE IF NOT EXISTS,
// policy drop+recreate, seed upsert) — it never drops a table or column.
//
//   node --env-file=.env.local scripts/db-migrate.mjs
//
import pg from 'pg'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const url = process.env.SUPABASE_DB_URL
if (!url) {
  console.error('Missing SUPABASE_DB_URL. Run with: node --env-file=.env.local scripts/db-migrate.mjs')
  process.exit(1)
}

const __dirname = dirname(fileURLToPath(import.meta.url))
const sql = readFileSync(join(__dirname, '..', 'supabase', 'migrations', '0001_init.sql'), 'utf8')

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } })
await client.connect()

try {
  await client.query('begin')
  await client.query(sql)
  await client.query('commit')
  console.log('✓ Migration applied successfully.')

  const { rows } = await client.query(
    `select slug, name, is_active from public.form_types order by created_at`
  )
  console.log('\nform_types:')
  for (const r of rows) console.log(`  • ${r.slug} — ${r.name} (active: ${r.is_active})`)

  const { rows: pol } = await client.query(
    `select tablename, policyname from pg_policies where schemaname = 'public' order by tablename, policyname`
  )
  console.log(`\nRLS policies (${pol.length}):`)
  for (const p of pol) console.log(`  • ${p.tablename}: ${p.policyname}`)
} catch (err) {
  await client.query('rollback')
  console.error('✗ Migration failed, rolled back:\n', err.message)
  process.exitCode = 1
} finally {
  await client.end()
}
