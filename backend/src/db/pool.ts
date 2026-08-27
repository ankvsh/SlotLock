import { Pool, PoolClient } from 'pg';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

dotenv.config();

const connectionString = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/playarena';

let usePostgres = false;
export const pool = new Pool({
  connectionString,
  max: 10,
  connectionTimeoutMillis: 1000,
});

// Seed data storage for fallback memory engine
interface DbSchema {
  users: any[];
  facilities: any[];
  bookings: any[];
  waitlist_entries: any[];
  notifications: any[];
  facility_closures: any[];
  audit_logs: any[];
}

const dbFile = path.join(__dirname, 'playarena_db.json');

const loadMemoryDb = (): DbSchema => {
  if (fs.existsSync(dbFile)) {
    try {
      return JSON.parse(fs.readFileSync(dbFile, 'utf8'));
    } catch (e) {
      // ignore
    }
  }
  return {
    users: [],
    facilities: [],
    bookings: [],
    waitlist_entries: [],
    notifications: [],
    facility_closures: [],
    audit_logs: [],
  };
};

const saveMemoryDb = (data: DbSchema) => {
  fs.writeFileSync(dbFile, JSON.stringify(data, null, 2), 'utf8');
};

// Global in-memory state and transaction lock
let memoryDb: DbSchema = loadMemoryDb();
let memoryMutex = Promise.resolve();

// Quick connection test to Postgres
export const initDbConnection = async () => {
  if (process.env.NODE_ENV === 'test' && !process.env.TEST_USE_POSTGRES) {
    usePostgres = false;
    return;
  }
  try {
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    usePostgres = true;
    console.log('✓ Connected to PostgreSQL database successfully.');
  } catch (error) {
    usePostgres = false;
    console.warn('⚠️  PostgreSQL connection failed. Falling back to PlayDb Transactional Memory Engine.');
    // Initialize memory db if empty
    if (memoryDb.facilities.length === 0) {
      memoryDb = {
        users: [],
        facilities: [],
        bookings: [],
        waitlist_entries: [],
        notifications: [],
        facility_closures: [],
        audit_logs: [],
      };
      saveMemoryDb(memoryDb);
    }
  }
};

// Run the check on startup
initDbConnection();

// Query executor for our memory DB to simulate SQL queries
const executeMemoryQuery = (text: string, params: any[] = []): { rows: any[]; rowCount: number } => {
  const query = text.trim().replace(/\s+/g, ' ');
  const normalizedParams = params.map(p => p instanceof Date ? p.toISOString().split('T')[0] : p);

  // 1. Users Queries
  if (query.startsWith('INSERT INTO users')) {
    // INSERT INTO users (id, name, email, role) VALUES ($1, $2, $3, $4) ON CONFLICT...
    const [id, name, email, role] = normalizedParams;
    const existingIdx = memoryDb.users.findIndex(u => u.id === id);
    const newUser = { id, name, email, role: role || 'STUDENT', created_at: new Date().toISOString() };
    if (existingIdx > -1) {
      memoryDb.users[existingIdx] = { ...memoryDb.users[existingIdx], name, email, role };
    } else {
      memoryDb.users.push(newUser);
    }
    saveMemoryDb(memoryDb);
    return { rows: [newUser], rowCount: 1 };
  }

  // 2. Facilities Queries
  if (query.startsWith('SELECT * FROM facilities ORDER BY name ASC')) {
    return { rows: [...memoryDb.facilities].sort((a, b) => a.name.localeCompare(b.name)), rowCount: memoryDb.facilities.length };
  }
  if (query.startsWith('SELECT * FROM facilities WHERE id = $1')) {
    const id = normalizedParams[0];
    const row = memoryDb.facilities.find(f => f.id === id);
    return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
  }
  if (query.startsWith('SELECT status, name FROM facilities WHERE id = $1')) {
    const id = normalizedParams[0];
    const row = memoryDb.facilities.find(f => f.id === id);
    return { rows: row ? [{ status: row.status, name: row.name }] : [], rowCount: row ? 1 : 0 };
  }
  if (query.startsWith('INSERT INTO facilities')) {
    const [id, name, sport, location, capacity, status, rules, description, image_url] = normalizedParams;
    const existingIdx = memoryDb.facilities.findIndex(f => f.id === id);
    const newFacility = { id, name, sport, location, capacity, status: status || 'OPEN', rules, description, image_url, created_at: new Date().toISOString() };
    if (existingIdx > -1) {
      memoryDb.facilities[existingIdx] = newFacility;
    } else {
      memoryDb.facilities.push(newFacility);
    }
    saveMemoryDb(memoryDb);
    return { rows: [newFacility], rowCount: 1 };
  }
  if (query.startsWith('UPDATE facilities SET')) {
    // Quick parse update
    const id = normalizedParams[normalizedParams.length - 1];
    const idx = memoryDb.facilities.findIndex(f => f.id === id);
    if (idx > -1) {
      // Simplistic update simulator
      if (text.includes('status =')) {
        const statusVal = normalizedParams[0];
        memoryDb.facilities[idx].status = statusVal;
      }
      saveMemoryDb(memoryDb);
      return { rows: [memoryDb.facilities[idx]], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  }

  // 3. Bookings Queries
  if (query.startsWith('SELECT * FROM bookings WHERE idempotency_key = $1')) {
    const key = normalizedParams[0];
    const row = memoryDb.bookings.find(b => b.idempotency_key === key);
    return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
  }
  if (query.startsWith('SELECT id FROM bookings WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = \'CONFIRMED\'') ||
      query.startsWith('SELECT id, user_id, status FROM bookings WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = \'CONFIRMED\'')) {
    const [facilityId, bookingDate, slotTime] = normalizedParams;
    const rows = memoryDb.bookings.filter(b => b.facility_id === facilityId && b.booking_date === bookingDate && b.slot_time === slotTime && b.status === 'CONFIRMED');
    return { rows, rowCount: rows.length };
  }
  if (query.startsWith('SELECT id, user_id, slot_time FROM bookings WHERE facility_id = $1 AND booking_date = $2 AND status = \'CONFIRMED\'')) {
    const [facilityId, bookingDate] = normalizedParams;
    const rows = memoryDb.bookings.filter(b => b.facility_id === facilityId && b.booking_date === bookingDate && b.status === 'CONFIRMED');
    return { rows, rowCount: rows.length };
  }
  if (query.startsWith('INSERT INTO bookings')) {
    const id = normalizedParams[0];
    const userId = normalizedParams[1];
    const facilityId = normalizedParams[2];
    const bookingDate = normalizedParams[3];
    const slotTime = normalizedParams[4];
    
    let statusVal = 'CONFIRMED';
    let idempotencyKey = '';
    
    if (normalizedParams.length >= 7) {
      statusVal = normalizedParams[5];
      idempotencyKey = normalizedParams[6];
    } else {
      idempotencyKey = normalizedParams[5];
    }

    // CONCURRENCY & UNIQUE INDEX ENFORCEMENT:
    // Constraint 1: Idempotency Key
    if (memoryDb.bookings.some(b => b.idempotency_key === idempotencyKey)) {
      const error: any = new Error('duplicate key value violates unique constraint "bookings_idempotency_key_key"');
      error.code = '23505';
      error.constraint = 'bookings_idempotency_key_key';
      throw error;
    }

    // Constraint 2: Partial unique index (confirmed booking per facility + slot)
    if (statusVal === 'CONFIRMED') {
      const alreadyBooked = memoryDb.bookings.some(
        b => b.facility_id === facilityId && 
             b.booking_date === bookingDate && 
             b.slot_time === slotTime && 
             b.status === 'CONFIRMED'
      );
      if (alreadyBooked) {
        const error: any = new Error('duplicate key value violates unique constraint "idx_unique_confirmed_booking"');
        error.code = '23505';
        error.constraint = 'idx_unique_confirmed_booking';
        throw error;
      }
    }

    const newBooking = {
      id,
      user_id: userId,
      facility_id: facilityId,
      booking_date: bookingDate,
      slot_time: slotTime,
      status: statusVal,
      idempotency_key: idempotencyKey,
      created_at: new Date().toISOString(),
      cancelled_at: statusVal === 'CANCELLED' ? new Date().toISOString() : null,
    };

    memoryDb.bookings.push(newBooking);
    saveMemoryDb(memoryDb);
    return { rows: [newBooking], rowCount: 1 };
  }
  if (query.startsWith('UPDATE bookings SET status = \'CANCELLED\'')) {
    // UPDATE bookings SET status = 'CANCELLED' ... WHERE id = $1
    const id = normalizedParams[normalizedParams.length - 1];
    const idx = memoryDb.bookings.findIndex(b => b.id === id);
    if (idx > -1) {
      memoryDb.bookings[idx].status = 'CANCELLED';
      memoryDb.bookings[idx].cancelled_at = new Date().toISOString();
      saveMemoryDb(memoryDb);
      return { rows: [memoryDb.bookings[idx]], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  }
  if (query.startsWith('SELECT b.*, f.name as facility_name FROM bookings b JOIN facilities f')) {
    const bookingId = normalizedParams[0];
    const b = memoryDb.bookings.find(book => book.id === bookingId);
    if (b) {
      const f = memoryDb.facilities.find(fac => fac.id === b.facility_id) || {};
      return { rows: [{ ...b, facility_name: f.name || b.facility_id }], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  }
  if (query.startsWith('SELECT COUNT(*)::int as count FROM bookings WHERE')) {
    const [facilityId, bookingDate, slotTime] = normalizedParams;
    const count = memoryDb.bookings.filter(bk => bk.facility_id === facilityId && bk.booking_date === bookingDate && bk.slot_time === slotTime && bk.status === 'CONFIRMED').length;
    return { rows: [{ count }], rowCount: 1 };
  }
  if (query.startsWith('SELECT b.*, f.name as facility_name, f.sport, f.location FROM bookings b')) {
    const userId = normalizedParams[0];
    const rows = memoryDb.bookings
      .filter(b => b.user_id === userId)
      .map(b => {
        const f = memoryDb.facilities.find(fac => fac.id === b.facility_id) || {};
        return {
          ...b,
          facility_name: f.name || b.facility_id,
          sport: f.sport,
          location: f.location,
        };
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { rows, rowCount: rows.length };
  }
  if (query.startsWith('SELECT b.*, f.name as facility_name, f.sport, u.name as user_name, u.email as user_email FROM bookings b')) {
    const limit = normalizedParams[0] || 200;
    const rows = memoryDb.bookings
      .map(b => {
        const f = memoryDb.facilities.find(fac => fac.id === b.facility_id) || {};
        const u = memoryDb.users.find(usr => usr.id === b.user_id) || {};
        return {
          ...b,
          facility_name: f.name || b.facility_id,
          sport: f.sport,
          user_name: u.name,
          user_email: u.email,
        };
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
    return { rows, rowCount: rows.length };
  }
  if (query.startsWith('SELECT COUNT(*)::int as total')) {
    const total = memoryDb.bookings.length;
    const confirmed = memoryDb.bookings.filter(b => b.status === 'CONFIRMED').length;
    const cancelled = memoryDb.bookings.filter(b => b.status === 'CANCELLED').length;
    return { rows: [{ total, confirmed, cancelled }], rowCount: 1 };
  }

  if (query.startsWith('SELECT status FROM waitlist_entries WHERE')) {
    const [facilityId, bookingDate, slotTime, paramUserId] = normalizedParams;
    const userId = paramUserId || 'student_2';
    const row = memoryDb.waitlist_entries.find(w => w.facility_id === facilityId && w.booking_date === bookingDate && w.slot_time === slotTime && w.user_id === userId);
    return { rows: row ? [{ status: row.status }] : [], rowCount: row ? 1 : 0 };
  }
  if (query.startsWith('SELECT id, position FROM waitlist_entries WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND user_id = $4 AND status = \'WAITING\'')) {
    const [facilityId, bookingDate, slotTime, userId] = normalizedParams;
    const row = memoryDb.waitlist_entries.find(w => w.facility_id === facilityId && w.booking_date === bookingDate && w.slot_time === slotTime && w.user_id === userId && w.status === 'WAITING');
    return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
  }
  if (query.startsWith('SELECT COALESCE(MAX(position), 0) + 1 AS next_pos FROM waitlist_entries')) {
    const [facilityId, bookingDate, slotTime] = normalizedParams;
    const matching = memoryDb.waitlist_entries.filter(w => w.facility_id === facilityId && w.booking_date === bookingDate && w.slot_time === slotTime && w.status === 'WAITING');
    const max = matching.length > 0 ? Math.max(...matching.map(w => w.position)) : 0;
    return { rows: [{ next_pos: max + 1 }], rowCount: 1 };
  }
  if (query.startsWith('INSERT INTO waitlist_entries')) {
    // INSERT INTO waitlist_entries (user_id, facility_id, booking_date, slot_time, position, status)
    const [userId, facilityId, bookingDate, slotTime, position] = normalizedParams;
    
    // Check waitlist constraint
    const alreadyListed = memoryDb.waitlist_entries.some(w => w.facility_id === facilityId && w.booking_date === bookingDate && w.slot_time === slotTime && w.user_id === userId && w.status === 'WAITING');
    if (alreadyListed) {
      const error: any = new Error('duplicate key value violates unique constraint "idx_unique_waitlist"');
      error.code = '23505';
      error.constraint = 'idx_unique_waitlist';
      throw error;
    }

    const newEntry = {
      id: memoryDb.waitlist_entries.length + 1,
      user_id: userId,
      facility_id: facilityId,
      booking_date: bookingDate,
      slot_time: slotTime,
      position,
      status: 'WAITING',
      created_at: new Date().toISOString(),
    };
    memoryDb.waitlist_entries.push(newEntry);
    saveMemoryDb(memoryDb);
    return { rows: [newEntry], rowCount: 1 };
  }
  if (query.startsWith('SELECT id, user_id FROM waitlist_entries WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = \'WAITING\' ORDER BY position ASC LIMIT 1')) {
    const [facilityId, bookingDate, slotTime] = normalizedParams;
    const matching = memoryDb.waitlist_entries
      .filter(w => w.facility_id === facilityId && w.booking_date === bookingDate && w.slot_time === slotTime && w.status === 'WAITING')
      .sort((a, b) => a.position - b.position);
    return { rows: matching.length > 0 ? [matching[0]] : [], rowCount: matching.length > 0 ? 1 : 0 };
  }
  if (query.startsWith('UPDATE waitlist_entries SET status = \'PROMOTED\' WHERE id = $1')) {
    const id = normalizedParams[0];
    const idx = memoryDb.waitlist_entries.findIndex(w => w.id === id);
    if (idx > -1) {
      memoryDb.waitlist_entries[idx].status = 'PROMOTED';
      saveMemoryDb(memoryDb);
      return { rows: [memoryDb.waitlist_entries[idx]], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  }
  if (query.startsWith('UPDATE waitlist_entries SET status = \'CANCELLED\' WHERE id = $1')) {
    const id = normalizedParams[0];
    const idx = memoryDb.waitlist_entries.findIndex(w => w.id === id);
    if (idx > -1) {
      memoryDb.waitlist_entries[idx].status = 'CANCELLED';
      saveMemoryDb(memoryDb);
      return { rows: [memoryDb.waitlist_entries[idx]], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  }
  if (query.startsWith('UPDATE waitlist_entries SET position = position - 1 WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = \'WAITING\'')) {
    const [facilityId, bookingDate, slotTime, startPos] = normalizedParams;
    // If startPos is supplied, it's: AND position > $4
    const filterFunc = (w: any) => {
      const match = w.facility_id === facilityId && w.booking_date === bookingDate && w.slot_time === slotTime && w.status === 'WAITING';
      if (startPos !== undefined) {
        return match && w.position > startPos;
      }
      return match;
    };
    memoryDb.waitlist_entries.forEach(w => {
      if (filterFunc(w)) {
        w.position = w.position - 1;
      }
    });
    saveMemoryDb(memoryDb);
    return { rows: [], rowCount: 0 };
  }
  if (query.startsWith('SELECT w.*, f.name as facility_name, f.sport, f.location FROM waitlist_entries w')) {
    const userId = normalizedParams[0];
    const rows = memoryDb.waitlist_entries
      .filter(w => w.user_id === userId && w.status === 'WAITING')
      .map(w => {
        const f = memoryDb.facilities.find(fac => fac.id === w.facility_id) || {};
        return {
          ...w,
          facility_name: f.name || w.facility_id,
          sport: f.sport,
          location: f.location,
        };
      });
    return { rows, rowCount: rows.length };
  }
  if (query.startsWith('SELECT w.*, u.name, u.email FROM waitlist_entries w JOIN users u')) {
    const [facilityId, bookingDate, slotTime] = normalizedParams;
    const rows = memoryDb.waitlist_entries
      .filter(w => w.facility_id === facilityId && w.booking_date === bookingDate && w.slot_time === slotTime && w.status === 'WAITING')
      .map(w => {
        const u = memoryDb.users.find(usr => usr.id === w.user_id) || {};
        return {
          ...w,
          name: u.name,
          email: u.email,
        };
      })
      .sort((a, b) => a.position - b.position);
    return { rows, rowCount: rows.length };
  }
  if (query.startsWith('SELECT slot_time, COUNT(*)::int as wait_count FROM waitlist_entries WHERE facility_id = $1 AND booking_date = $2 AND status = \'WAITING\' GROUP BY slot_time')) {
    const [facilityId, bookingDate] = normalizedParams;
    const active = memoryDb.waitlist_entries.filter(w => w.facility_id === facilityId && w.booking_date === bookingDate && w.status === 'WAITING');
    const counts = new Map<string, number>();
    active.forEach(w => {
      counts.set(w.slot_time, (counts.get(w.slot_time) || 0) + 1);
    });
    const rows = Array.from(counts.entries()).map(([slot_time, wait_count]) => ({ slot_time, wait_count }));
    return { rows, rowCount: rows.length };
  }
  if (query.startsWith('SELECT COUNT(*)::int as active_waitlist FROM waitlist_entries WHERE status = \'WAITING\'')) {
    const count = memoryDb.waitlist_entries.filter(w => w.status === 'WAITING').length;
    return { rows: [{ active_waitlist: count }], rowCount: 1 };
  }

  // 5. Maintenance Closures
  if (query.startsWith('SELECT slot_time, reason FROM facility_closures')) {
    const [facilityId, date] = normalizedParams;
    const rows = memoryDb.facility_closures.filter(c => c.facility_id === facilityId && c.closure_date === date);
    return { rows, rowCount: rows.length };
  }
  if (query.startsWith('INSERT INTO facility_closures')) {
    const [facilityId, date, slotTime, reason] = normalizedParams;
    const newClosure = {
      id: memoryDb.facility_closures.length + 1,
      facility_id: facilityId,
      closure_date: date,
      slot_time: slotTime,
      reason,
      created_at: new Date().toISOString(),
    };
    memoryDb.facility_closures.push(newClosure);
    saveMemoryDb(memoryDb);
    return { rows: [newClosure], rowCount: 1 };
  }

  // 6. Notifications Queries
  if (query.startsWith('INSERT INTO notifications')) {
    const [userId, title, message, type] = normalizedParams;
    const newNotif = {
      id: memoryDb.notifications.length + 1,
      user_id: userId,
      title,
      message,
      type,
      is_read: false,
      created_at: new Date().toISOString(),
    };
    memoryDb.notifications.push(newNotif);
    saveMemoryDb(memoryDb);
    return { rows: [newNotif], rowCount: 1 };
  }
  if (query.startsWith('SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50')) {
    const userId = normalizedParams[0];
    const rows = memoryDb.notifications
      .filter(n => n.user_id === userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 50);
    return { rows, rowCount: rows.length };
  }
  if (query.startsWith('UPDATE notifications SET is_read = TRUE WHERE user_id = $1')) {
    const userId = normalizedParams[0];
    memoryDb.notifications.forEach(n => {
      if (n.user_id === userId) n.is_read = true;
    });
    saveMemoryDb(memoryDb);
    return { rows: [], rowCount: 0 };
  }

  // 7. Audit Logs Queries
  if (query.startsWith('INSERT INTO audit_logs')) {
    const [actor, action, entity, result] = normalizedParams;
    const newLog = {
      id: memoryDb.audit_logs.length + 1,
      timestamp: new Date().toISOString(),
      actor,
      action,
      entity,
      result,
    };
    memoryDb.audit_logs.push(newLog);
    saveMemoryDb(memoryDb);
    return { rows: [newLog], rowCount: 1 };
  }
  if (query.startsWith('SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT')) {
    const limit = normalizedParams[0] || 100;
    const rows = [...memoryDb.audit_logs]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, limit);
    return { rows, rowCount: rows.length };
  }

  // 8. Delete / Truncate (for seeding/resets)
  if (query.startsWith('DELETE FROM bookings')) {
    memoryDb.bookings = [];
    saveMemoryDb(memoryDb);
    return { rows: [], rowCount: 0 };
  }
  if (query.startsWith('DELETE FROM waitlist_entries')) {
    memoryDb.waitlist_entries = [];
    saveMemoryDb(memoryDb);
    return { rows: [], rowCount: 0 };
  }
  if (query.startsWith('DELETE FROM notifications')) {
    memoryDb.notifications = [];
    saveMemoryDb(memoryDb);
    return { rows: [], rowCount: 0 };
  }
  if (query.startsWith('DELETE FROM audit_logs')) {
    memoryDb.audit_logs = [];
    saveMemoryDb(memoryDb);
    return { rows: [], rowCount: 0 };
  }
  if (query.startsWith('DELETE FROM waitlist_entries WHERE')) {
    const [facilityId, bookingDate, slotTime] = normalizedParams;
    memoryDb.waitlist_entries = memoryDb.waitlist_entries.filter(w => !(w.facility_id === facilityId && w.booking_date === bookingDate && w.slot_time === slotTime));
    saveMemoryDb(memoryDb);
    return { rows: [], rowCount: 0 };
  }

  // Fallback for unhandled queries
  return { rows: [], rowCount: 0 };
};

export const db = {
  /**
   * Run a single query, either Postgres or thread-safe fallbacks
   */
  query: async (text: string, params?: any[]) => {
    if (usePostgres) {
      return pool.query(text, params);
    }
    // Queue queries through the mutex to serialize execution
    return new Promise<{ rows: any[]; rowCount: number }>((resolve, reject) => {
      memoryMutex = memoryMutex.then(() => {
        try {
          const res = executeMemoryQuery(text, params);
          resolve(res);
        } catch (e) {
          reject(e);
        }
      }).catch(() => {});
    });
  },

  /**
   * Get a client (simulated for fallback)
   */
  getClient: async (): Promise<PoolClient> => {
    if (usePostgres) {
      return pool.connect();
    }
    // Simulated Client
    const dummyClient: any = {
      query: async (text: string, params?: any[]) => {
        // Run sequentially
        return new Promise((resolve, reject) => {
          memoryMutex = memoryMutex.then(() => {
            try {
              const res = executeMemoryQuery(text, params);
              resolve(res);
            } catch (e) {
              reject(e);
            }
          }).catch(() => {});
        });
      },
      release: () => {},
    };
    return dummyClient as PoolClient;
  },

  /**
   * Run transaction. Uses pg client transaction or memoryMutex serialization lock.
   */
  transaction: async <T>(callback: (client: PoolClient) => Promise<T>): Promise<T> => {
    if (usePostgres) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    }

    // Memory DB Transaction simulation:
    // We lock the memory database mutex to serialize all concurrent transactions.
    // This provides exact SERIALIZABLE transaction safety and prevents race conditions!
    return new Promise<T>((resolve, reject) => {
      memoryMutex = memoryMutex.then(async () => {
        // Backup the database to simulate ROLLBACK on failure!
        const dbBackup = JSON.stringify(memoryDb);
        const transactionClient: any = {
          query: async (text: string, params?: any[]) => {
            return executeMemoryQuery(text, params);
          },
          release: () => {},
        };

        try {
          // BEGIN
          const result = await callback(transactionClient);
          // COMMIT is successful, persistence already saved.
          resolve(result);
        } catch (error) {
          // ROLLBACK: Restore the database state from backup
          memoryDb = JSON.parse(dbBackup);
          saveMemoryDb(memoryDb);
          reject(error);
        }
      }).catch(() => {});
    });
  }
};
