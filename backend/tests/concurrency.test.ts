import request from 'supertest';
import { createServer } from 'http';
import express from 'express';
import { db, pool } from '../src/db/pool';
import { runSeeding } from '../src/db/seed';
import { BookingService } from '../src/services/booking.service';
import { WaitlistService } from '../src/services/waitlist.service';

// Mock server for testing
let app: express.Express;
let server: any;

beforeAll(async () => {
  // Read config
  process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/playarena';
  
  // Set up mock Express server to test API endpoints
  app = express();
  app.use(express.json());
  
  app.post('/api/bookings', async (req, res) => {
    try {
      const { userId, facilityId, bookingDate, slotTime, idempotencyKey } = req.body;
      const booking = await BookingService.createBooking(userId, facilityId, bookingDate, slotTime, idempotencyKey);
      res.status(booking.idempotentHit ? 200 : 201).json(booking);
    } catch (error: any) {
      res.status(error.statusCode || 500).json({ error: error.message });
    }
  });

  app.post('/api/bookings/:id/cancel', async (req, res) => {
    try {
      const { id } = req.params;
      const { userId } = req.body;
      const result = await BookingService.cancelBooking(id, userId, 'STUDENT');
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post('/api/waitlists', async (req, res) => {
    try {
      const { userId, facilityId, bookingDate, slotTime } = req.body;
      const entry = await WaitlistService.joinWaitlist(userId, facilityId, bookingDate, slotTime);
      res.status(201).json(entry);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  server = createServer(app);
  
  // Seed the database
  try {
    await runSeeding();
  } catch (error) {
    console.error('Test setup: database seeding failed. Ensure PostgreSQL is running on port 5432 with password "postgres" and database "playarena" exists.', error);
  }
});

afterAll(async () => {
  await pool.end();
  if (server) {
    server.close();
  }
});

describe('PlayArena Booking Concurrency and Idempotency Suite', () => {
  const facilityId = 'tennis_court_2';
  const bookingDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; // 5 days from now
  const slotTime = '19:00-20:00';

  beforeEach(async () => {
    // Clean up bookings and waitlists for this test slot before each test
    await db.query(
      `DELETE FROM bookings WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3`,
      [facilityId, bookingDate, slotTime]
    );
    await db.query(
      `DELETE FROM waitlist_entries WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3`,
      [facilityId, bookingDate, slotTime]
    );
  });

  test('1. Normal Single Booking - Should succeed', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .send({
        userId: 'student_1',
        facilityId,
        bookingDate,
        slotTime,
        idempotencyKey: 'test-key-normal',
      });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.status).toBe('CONFIRMED');

    // DB Verification
    const dbCount = await db.query(
      `SELECT COUNT(*)::int as count FROM bookings WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'CONFIRMED'`,
      [facilityId, bookingDate, slotTime]
    );
    expect(dbCount.rows[0].count).toBe(1);
  });

  test('2. Double Booking Conflict (Sequential) - Exactly one should succeed', async () => {
    // Book first time
    const res1 = await request(app)
      .post('/api/bookings')
      .send({
        userId: 'student_1',
        facilityId,
        bookingDate,
        slotTime,
        idempotencyKey: 'test-key-conflict-1',
      });
    expect(res1.status).toBe(201);

    // Book second time (different user, same slot)
    const res2 = await request(app)
      .post('/api/bookings')
      .send({
        userId: 'student_2',
        facilityId,
        bookingDate,
        slotTime,
        idempotencyKey: 'test-key-conflict-2',
      });
    expect(res2.status).toBe(409); // Conflict status code
    expect(res2.body.error).toContain('booked by another student');

    // DB Verification
    const dbCount = await db.query(
      `SELECT COUNT(*)::int as count FROM bookings WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'CONFIRMED'`,
      [facilityId, bookingDate, slotTime]
    );
    expect(dbCount.rows[0].count).toBe(1);
  });

  test('3. Idempotency Key - Replaying the same request should return the original booking', async () => {
    const payload = {
      userId: 'student_1',
      facilityId,
      bookingDate,
      slotTime,
      idempotencyKey: 'test-key-idempotency',
    };

    // First attempt
    const res1 = await request(app).post('/api/bookings').send(payload);
    expect(res1.status).toBe(201);
    const bookingId1 = res1.body.id;

    // Second attempt (identical payload and key)
    const res2 = await request(app).post('/api/bookings').send(payload);
    expect(res2.status).toBe(200); // 200 OK on idempotency hit
    expect(res2.body.id).toBe(bookingId1);

    // DB Verification (only 1 booking in database)
    const dbCount = await db.query(
      `SELECT COUNT(*)::int as count FROM bookings WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3`,
      [facilityId, bookingDate, slotTime]
    );
    expect(dbCount.rows[0].count).toBe(1);
  });

  test('4. 100 Concurrent Booking Requests - Exactly one succeeds, 99 fail, database has 1 entry', async () => {
    const concurrencyCount = 100;
    
    // Pre-insert users for the test to prevent key foreign violation issues
    const userQueries = Array.from({ length: concurrencyCount }).map((_, index) => {
      const uId = `test_runner_${index}`;
      return db.query(
        `INSERT INTO users (id, name, email, role) 
         VALUES ($1, $2, $3, 'STUDENT') 
         ON CONFLICT (id) DO NOTHING`,
        [uId, `Runner ${index}`, `runner_${index}@iitg.ac.in`]
      );
    });
    await Promise.all(userQueries);

    // Prepare 100 simultaneous requests
    const promises = Array.from({ length: concurrencyCount }).map((_, index) => {
      return request(app)
        .post('/api/bookings')
        .send({
          userId: `test_runner_${index}`,
          facilityId,
          bookingDate,
          slotTime,
          idempotencyKey: `concurrent-key-${index}`,
        });
    });

    console.log(`Sending ${concurrencyCount} concurrent requests in test...`);
    const responses = await Promise.all(promises);

    const successList = responses.filter((r: any) => r.status === 201);
    const conflictList = responses.filter((r: any) => r.status === 409);
    
    console.log(`Concurrency Test Results: Success: ${successList.length}, Conflicts: ${conflictList.length}`);

    // EXACTLY 1 request must have succeeded!
    expect(successList.length).toBe(1);
    // The other 99 must have failed with 409 Conflict
    expect(conflictList.length).toBe(concurrencyCount - 1);

    // DB Verification - EXACTLY 1 confirmed booking can exist in database
    const dbCount = await db.query(
      `SELECT COUNT(*)::int as count FROM bookings WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'CONFIRMED'`,
      [facilityId, bookingDate, slotTime]
    );
    expect(dbCount.rows[0].count).toBe(1);
  });

  test('5. Cancellation + Waitlist Promotion - Cancel booking should automatically promote first waitlist user', async () => {
    // 1. Create a confirmed booking for User 1
    const resBooking = await request(app)
      .post('/api/bookings')
      .send({
        userId: 'student_1',
        facilityId,
        bookingDate,
        slotTime,
        idempotencyKey: 'promo-key-booking',
      });
    expect(resBooking.status).toBe(201);
    const bookingId = resBooking.body.id;

    // 2. Add User 2 to waitlist (should succeed since slot is FULL)
    const resWaitlist = await request(app)
      .post('/api/waitlists')
      .send({
        userId: 'student_2',
        facilityId,
        bookingDate,
        slotTime,
      });
    expect(resWaitlist.status).toBe(201);
    expect(resWaitlist.body.position).toBe(1);

    // 3. Cancel User 1's booking
    const resCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .send({ userId: 'student_1' });
    
    expect(resCancel.status).toBe(200);
    expect(resCancel.body.promotedUser).toBe('student_2');

    // 4. Verify User 2 now has a confirmed booking for the slot
    const dbBooking = await db.query(
      `SELECT id, user_id, status FROM bookings 
       WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'CONFIRMED'`,
      [facilityId, bookingDate, slotTime]
    );
    expect(dbBooking.rowCount).toBe(1);
    expect(dbBooking.rows[0].user_id).toBe('student_2');

    // 5. Verify waitlist entry is marked as PROMOTED
    const dbWaitlist = await db.query(
      `SELECT status FROM waitlist_entries 
       WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND user_id = 'student_2'`,
      [facilityId, bookingDate, slotTime]
    );
    expect(dbWaitlist.rows[0].status).toBe('PROMOTED');
  });
});
