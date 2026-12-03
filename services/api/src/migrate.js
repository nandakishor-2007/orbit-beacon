// Runs every .sql file in /migrations in order, skipping the ones already applied.
const fs = require('fs');
const path = require('path');
const pool = require('./db');

async function run() {
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  const dir = path.join(__dirname, '..', 'migrations');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const applied = await pool.query('SELECT name FROM schema_migrations');
  const done = new Set(applied.rows.map((r) => r.name));

  for (const f of files) {
    if (done.has(f)) {
      console.log('skipping', f);
      continue;
    }
    console.log('running', f);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(fs.readFileSync(path.join(dir, f), 'utf8'));
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }
  console.log('migrations done');
  await pool.end();
}

run().catch((e) => {
  console.error('migration failed:', e.message);
  process.exit(1);
});
