import { db } from './db/pool';

async function run() {
  console.log('Starting test query...');
  try {
    const res = await db.query('SELECT * FROM facilities');
    console.log('Query finished, result row count:', res.rowCount);
  } catch (e) {
    console.error('Query failed:', e);
  }
  process.exit(0);
}

run();
