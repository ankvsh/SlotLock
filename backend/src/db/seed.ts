import { db, pool } from './pool';
import * as fs from 'fs';
import * as path from 'path';

const schemaPath = path.join(__dirname, 'schema.sql');

export async function runSeeding() {
  console.log('Starting database seeding...');

  // 1. Run Schema
  try {
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await db.query(schemaSql);
    console.log('✓ Database schema created/verified successfully.');
  } catch (error) {
    console.error('Failed to run schema.sql:', error);
    throw error;
  }

  // 2. Insert Users
  const users = [
    { id: 'student_1', name: 'Ankush', email: 'ankush@iitg.ac.in', role: 'STUDENT' },
    { id: 'student_2', name: 'Priya Sharma', email: 'priya@iitg.ac.in', role: 'STUDENT' },
    { id: 'student_3', name: 'Rahul Verma', email: 'rahul@iitg.ac.in', role: 'STUDENT' },
    { id: 'student_4', name: 'Aditi Das', email: 'aditi@iitg.ac.in', role: 'STUDENT' },
    { id: 'admin_1', name: 'Dr. S. K. Bose', email: 'admin@iitg.ac.in', role: 'ADMIN' },
    { id: 'manager_1', name: 'Coach Rajesh', email: 'manager@iitg.ac.in', role: 'FACILITY_MANAGER' },
  ];

  for (const u of users) {
    await db.query(
      `INSERT INTO users (id, name, email, role) 
       VALUES ($1, $2, $3, $4) 
       ON CONFLICT (id) DO UPDATE SET name = $2, email = $3, role = $4`,
      [u.id, u.name, u.email, u.role]
    );
  }
  console.log(`✓ Seeded ${users.length} users.`);

  // 3. Insert Facilities
  const facilities = [
    {
      id: 'tennis_court_1',
      name: 'Tennis Court 1',
      sport: 'Tennis',
      location: 'Sports Complex',
      capacity: 4,
      status: 'OPEN',
      rules: '1. Clean non-marking sports shoes only.\n2. Limit play to 1 hour if others are waiting.\n3. Bring your own racket and balls.\n4. Maximum 4 players on court.',
      description: 'Outdoor synthetic hardcourt with floodlights for evening play.',
      image_url: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?q=80&w=600&auto=format&fit=crop',
    },
    {
      id: 'tennis_court_2',
      name: 'Tennis Court 2',
      sport: 'Tennis',
      location: 'Sports Complex',
      capacity: 4,
      status: 'OPEN',
      rules: '1. Clean non-marking sports shoes only.\n2. Limit play to 1 hour if others are waiting.\n3. Bring your own racket and balls.\n4. Maximum 4 players on court.',
      description: 'Outdoor synthetic hardcourt with high quality floodlighting system.',
      image_url: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?q=80&w=600&auto=format&fit=crop',
    },
    {
      id: 'badminton_court_1',
      name: 'Badminton Court 1',
      sport: 'Badminton',
      location: 'Sports Complex Indoor Hall',
      capacity: 4,
      status: 'OPEN',
      rules: '1. Non-marking indoor badminton shoes are mandatory.\n2. Court booking is for singles or doubles only.\n3. Respect the slot timings.',
      description: 'Indoor wooden flooring court with professional lighting.',
      image_url: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?q=80&w=600&auto=format&fit=crop',
    },
    {
      id: 'badminton_court_2',
      name: 'Badminton Court 2',
      sport: 'Badminton',
      location: 'Sports Complex Indoor Hall',
      capacity: 4,
      status: 'OPEN',
      rules: '1. Non-marking indoor badminton shoes are mandatory.\n2. Court booking is for singles or doubles only.\n3. Respect the slot timings.',
      description: 'Premium synthetic rubber court with excellent grip.',
      image_url: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?q=80&w=600&auto=format&fit=crop',
    },
    {
      id: 'football_ground',
      name: 'Football Ground',
      sport: 'Football',
      location: 'Main Athletics Stadium',
      capacity: 22,
      status: 'OPEN',
      rules: '1. Studded shoes allowed.\n2. Do not litter around the ground.\n3. Team matches require advance approval during peak hours.',
      description: 'Full-size natural grass football ground with athletic running track.',
      image_url: 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?q=80&w=600&auto=format&fit=crop',
    },
    {
      id: 'cricket_ground',
      name: 'Cricket Ground',
      sport: 'Cricket',
      location: 'Subansiri Ground',
      capacity: 22,
      status: 'OPEN',
      rules: '1. Proper sports kit recommended.\n2. Practice nets must be booked separately.\n3. Respect campus timing guidelines.',
      description: 'Natural turf cricket pitch with spacious boundary lengths.',
      image_url: 'https://images.unsplash.com/photo-1531415080290-bc98545ab2ef?q=80&w=600&auto=format&fit=crop',
    },
    {
      id: 'gymnasium',
      name: 'Central Gymnasium',
      sport: 'Gym',
      location: 'New Student Activity Center',
      capacity: 30,
      status: 'OPEN',
      rules: '1. Keep weights back on the rack after use.\n2. Clean towel mandatory.\n3. Spotters recommended for heavy lifts.',
      description: 'Fully air-conditioned gym with modern cardio and weight training equipment.',
      image_url: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=600&auto=format&fit=crop',
    },
  ];

  for (const f of facilities) {
    await db.query(
      `INSERT INTO facilities (id, name, sport, location, capacity, status, rules, description, image_url) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) 
       ON CONFLICT (id) DO UPDATE SET name = $2, sport = $3, location = $4, capacity = $5, status = $6, rules = $7, description = $8, image_url = $9`,
      [f.id, f.name, f.sport, f.location, f.capacity, f.status, f.rules, f.description, f.image_url]
    );
  }
  console.log(`✓ Seeded ${facilities.length} facilities.`);

  // 4. Clear old bookings & seed realistic booking history
  await db.query('DELETE FROM bookings');
  await db.query('DELETE FROM waitlist_entries');
  await db.query('DELETE FROM notifications');
  await db.query('DELETE FROM audit_logs');

  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const dayBefore = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString().split('T')[0];

  const bookings = [
    // Yesterday bookings
    { id: 'PB-10021', user_id: 'student_1', facility_id: 'tennis_court_1', booking_date: yesterday, slot_time: '17:00-18:00', status: 'CONFIRMED', key: 'seed-k1' },
    { id: 'PB-10022', user_id: 'student_2', facility_id: 'tennis_court_1', booking_date: yesterday, slot_time: '18:00-19:00', status: 'CONFIRMED', key: 'seed-k2' },
    { id: 'PB-10023', user_id: 'student_3', facility_id: 'badminton_court_1', booking_date: yesterday, slot_time: '19:00-20:00', status: 'CONFIRMED', key: 'seed-k3' },
    { id: 'PB-10024', user_id: 'student_4', facility_id: 'gymnasium', booking_date: yesterday, slot_time: '07:00-08:00', status: 'CONFIRMED', key: 'seed-k4' },
    { id: 'PB-10025', user_id: 'student_2', facility_id: 'football_ground', booking_date: yesterday, slot_time: '16:00-17:00', status: 'CONFIRMED', key: 'seed-k5' },
    { id: 'PB-10026', user_id: 'student_1', facility_id: 'tennis_court_2', booking_date: yesterday, slot_time: '18:00-19:00', status: 'CANCELLED', key: 'seed-k6' },

    // Day before bookings
    { id: 'PB-10011', user_id: 'student_2', facility_id: 'badminton_court_2', booking_date: dayBefore, slot_time: '18:00-19:00', status: 'CONFIRMED', key: 'seed-k7' },
    { id: 'PB-10012', user_id: 'student_3', facility_id: 'tennis_court_1', booking_date: dayBefore, slot_time: '18:00-19:00', status: 'CONFIRMED', key: 'seed-k8' },

    // Today bookings
    { id: 'PB-28491', user_id: 'student_1', facility_id: 'tennis_court_1', booking_date: today, slot_time: '18:00-19:00', status: 'CONFIRMED', key: 'seed-k9' },
    { id: 'PB-20002', user_id: 'student_3', facility_id: 'badminton_court_1', booking_date: today, slot_time: '17:00-18:00', status: 'CONFIRMED', key: 'seed-k10' },
  ];

  for (const b of bookings) {
    await db.query(
      `INSERT INTO bookings (id, user_id, facility_id, booking_date, slot_time, status, idempotency_key, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW() - INTERVAL '12 hours')`,
      [b.id, b.user_id, b.facility_id, b.booking_date, b.slot_time, b.status, b.key]
    );
  }
  console.log(`✓ Seeded ${bookings.length} historical bookings.`);

  // 5. Seed waitlist entries
  const waitlists = [
    { user_id: 'student_2', facility_id: 'tennis_court_1', booking_date: today, slot_time: '18:00-19:00', position: 1 },
    { user_id: 'student_4', facility_id: 'tennis_court_1', booking_date: today, slot_time: '18:00-19:00', position: 2 },
  ];

  for (const w of waitlists) {
    await db.query(
      `INSERT INTO waitlist_entries (user_id, facility_id, booking_date, slot_time, position, status)
       VALUES ($1, $2, $3, $4, $5, 'WAITING')`,
      [w.user_id, w.facility_id, w.booking_date, w.slot_time, w.position]
    );
  }
  console.log(`✓ Seeded ${waitlists.length} waitlist entries.`);

  // 6. Seed mock audit logs
  const auditLogs = [
    { actor: 'student_1', action: 'Create Booking', entity: 'PB-28491', result: 'CONFIRMED' },
    { actor: 'student_2', action: 'Create Booking', entity: 'tennis_court_1 (18:00-19:00)', result: 'REJECTED - SLOT TAKEN' },
    { actor: 'student_2', action: 'Join Waitlist', entity: 'tennis_court_1 (18:00-19:00)', result: 'WAITLIST POSITION #1' },
    { actor: 'student_4', action: 'Join Waitlist', entity: 'tennis_court_1 (18:00-19:00)', result: 'WAITLIST POSITION #2' },
  ];

  for (const log of auditLogs) {
    await db.query(
      `INSERT INTO audit_logs (actor, action, entity, result)
       VALUES ($1, $2, $3, $4)`,
      [log.actor, log.action, log.entity, log.result]
    );
  }
  console.log(`✓ Seeded audit logs.`);

  // 7. Seed mock notifications
  const notifications = [
    { user_id: 'student_1', title: 'Booking Confirmed', message: `Your reservation for Tennis Court 1 on ${today} at 18:00-19:00 has been secured.`, type: 'BOOKING_CONFIRMED' },
    { user_id: 'student_2', title: 'Waitlist Registered', message: 'You have joined the waitlist for Tennis Court 1 at 18:00-19:00. Position: #1.', type: 'BOOKING_CONFIRMED' },
  ];

  for (const n of notifications) {
    await db.query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES ($1, $2, $3, $4)`,
      [n.user_id, n.title, n.message, n.type]
    );
  }
  console.log(`✓ Seeded user notifications.`);

  console.log('✓ Seeding complete.');
}

// Enable direct run
if (require.main === module) {
  runSeeding()
    .then(() => {
      pool.end();
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seeding failed:', err);
      pool.end();
      process.exit(1);
    });
}
