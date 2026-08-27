import request from 'supertest';
import express from 'express';
import { BookingService } from './services/booking.service';
import { runSeeding } from './db/seed';

async function run() {
  console.log('Seeding...');
  await runSeeding();
  console.log('Seeding done.');

  const app = express();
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

  const bookingDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  console.log('Firing Supertest request...');
  try {
    const res = await request(app)
      .post('/api/bookings')
      .send({
        userId: 'student_1',
        facilityId: 'tennis_court_2',
        bookingDate,
        slotTime: '19:00-20:00',
        idempotencyKey: 'test-supertest-key-1'
      });
    
    console.log('Supertest response status:', res.status);
    console.log('Supertest response body:', res.body);
  } catch (e) {
    console.error('Supertest request failed:', e);
  }

  process.exit(0);
}

run();
