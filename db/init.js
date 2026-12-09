require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
if (!process.env.DATABASE_URL) {
  console.error('Missing DATABASE_URL in .env');
  process.exit(1);
}
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'))
  .then(() => { console.log('Users and reservations tables are ready.'); return pool.end(); })
  .catch(async (e) => { console.error('Database initialization failed:', e.message); await pool.end(); process.exitCode = 1; });
