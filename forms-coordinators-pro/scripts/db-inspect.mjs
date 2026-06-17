// Inspect the existing public schema BEFORE applying the migration, so we can
// reconcile rather than blindly overwrite. Read-only — makes no changes.
//
//   node --env-file=.env.local scripts/db-inspect.mjs
//
import pg from 'pg'

const url = process.env.SUPABASE_DB_URL
if (!url) {
  console.error('Missing SUPABASE_DB_URL. Run with: node --env-file=.env.local scripts/db-inspect.mjs')
  process.exit(1)
}

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } })

const { rows: tables } = await client.connect().then(() =>
  client.query(`
    select table_name
    from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
    order by table_name
  `)
)

if (tables.length === 0) {
  console.log('public schema is EMPTY — fresh project, nothing to reconcile.')
} else {
  console.log(`Existing public tables (${tables.length}):\n`)
  for (const { table_name } of tables) {
    const { rows: cols } = await client.query(
      `select column_name, data_type, is_nullable
         from information_schema.columns
        where table_schema = 'public' and table_name = $1
        order by ordinal_position`,
      [table_name]
    )
    console.log(`• ${table_name}`)
    for (const c of cols) {
      console.log(`    - ${c.column_name} ${c.data_type}${c.is_nullable === 'NO' ? ' NOT NULL' : ''}`)
    }
    const { rows: cnt } = await client.query(`select count(*)::int as n from public.${table_name}`)
    console.log(`    (${cnt[0].n} rows)\n`)
  }
}

await client.end()
