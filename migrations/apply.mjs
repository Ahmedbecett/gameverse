/* Applies one SQL migration file against DATABASE_URL (idempotent files only).
   usage: node migrations/apply.mjs migrations/005_support_news.sql */
import { readFileSync } from 'node:fs';
import pg from 'pg';

const file = process.argv[2];
if (!file) { console.error('usage: node migrations/apply.mjs <file.sql>'); process.exit(1); }
const sql = readFileSync(file, 'utf8');
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query(sql);
await client.end();
console.log(`applied ${file}`);
