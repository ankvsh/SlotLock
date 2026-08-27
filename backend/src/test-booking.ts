import { BookingService } from './services/booking.service';
import { runSeeding } from './db/seed';

async function run() {
  console.log('Seeding...');
  await runSeeding();
  console.log('Seeding done.');
  
  console.log('Booking...');
  try {
    const res = await BookingService.createBooking(
      'student_1',
      'tennis_court_1',
      '2026-08-27',
      '18:00-19:00',
      'test-direct-key-1'
    );
    console.log('Booking succeeded:', res);
  } catch (e) {
    console.error('Booking failed:', e);
  }
  process.exit(0);
}

run();
