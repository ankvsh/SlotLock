import { BookingService } from './services/booking.service';
import { WaitlistService } from './services/waitlist.service';
import { runSeeding } from './db/seed';
import { db } from './db/pool';

async function run() {
  console.log('Seeding...');
  await runSeeding();
  
  const facilityId = 'tennis_court_2';
  const bookingDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const slotTime = '19:00-20:00';
  
  console.log('User 1 bookings slot...');
  const b = await BookingService.createBooking('student_1', facilityId, bookingDate, slotTime, 'key-u1');
  console.log('User 1 booking created:', b.id);
  
  console.log('User 2 joins waitlist...');
  const w = await WaitlistService.joinWaitlist('student_2', facilityId, bookingDate, slotTime);
  console.log('User 2 waitlist entry created, position:', w.position);
  
  // View waitlist entries in DB
  const beforeCancel = await db.query('SELECT * FROM waitlist_entries');
  console.log('Waitlist entries in DB:', beforeCancel.rows);
  
  console.log('User 1 cancels booking...');
  const res = await BookingService.cancelBooking(b.id, 'student_1', 'STUDENT');
  console.log('Cancellation result:', res);
  
  // View waitlist entries in DB post cancel
  const afterCancel = await db.query('SELECT * FROM waitlist_entries');
  console.log('Waitlist entries in DB post cancel:', afterCancel.rows);
  
  process.exit(0);
}

run().catch(console.error);
