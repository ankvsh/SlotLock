import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import dotenv from 'dotenv';
import { initSocket } from './websocket/socket';
import { BookingService } from './services/booking.service';
import { FacilityService } from './services/facility.service';
import { WaitlistService } from './services/waitlist.service';
import { NotificationService } from './services/notification.service';
import { AuditService } from './services/audit.service';
import { runSeeding } from './db/seed';
import { db } from './db/pool';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const PORT = process.env.PORT || 5000;

// Initialize WebSocket Server
initSocket(httpServer);

// Middleware
app.use(cors());
app.use(express.json());

// --- ROUTES ---

// Health Check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date() });
});

// 1. Booking Routes
app.post('/api/bookings', async (req, res, next) => {
  try {
    const { userId, facilityId, bookingDate, slotTime, idempotencyKey } = req.body;
    
    if (!userId || !facilityId || !bookingDate || !slotTime || !idempotencyKey) {
      return res.status(400).json({ error: 'Missing required parameters.' });
    }

    const booking = await BookingService.createBooking(
      userId,
      facilityId,
      bookingDate,
      slotTime,
      idempotencyKey
    );

    const status = booking.idempotentHit ? 200 : 210; // Use 210 for new bookings, 200 for idempotency hit
    res.status(status).json(booking);
  } catch (error: any) {
    if (error.statusCode === 409) {
      return res.status(409).json({ error: error.message });
    }
    next(error);
  }
});

app.post('/api/bookings/:id/cancel', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { userId, role } = req.body; // In real production this would come from Auth token

    if (!userId) {
      return res.status(400).json({ error: 'Missing userId.' });
    }

    const result = await BookingService.cancelBooking(id, userId, role || 'STUDENT');
    res.json(result);
  } catch (error: any) {
    next(error);
  }
});

app.get('/api/bookings/my/:userId', async (req, res, next) => {
  try {
    const { userId } = req.params;
    const bookings = await BookingService.getUserBookings(userId);
    res.json(bookings);
  } catch (error) {
    next(error);
  }
});

app.get('/api/bookings/all', async (req, res, next) => {
  try {
    const bookings = await BookingService.getAllBookings();
    res.json(bookings);
  } catch (error) {
    next(error);
  }
});

// 2. Facility Routes
app.get('/api/facilities', async (req, res, next) => {
  try {
    const facilities = await FacilityService.getAllFacilities();
    res.json(facilities);
  } catch (error) {
    next(error);
  }
});

app.get('/api/facilities/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const facility = await FacilityService.getFacilityById(id);
    if (!facility) {
      return res.status(404).json({ error: 'Facility not found.' });
    }
    res.json(facility);
  } catch (error) {
    next(error);
  }
});

app.get('/api/facilities/:id/availability', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { date, userId } = req.query;

    if (!date) {
      return res.status(400).json({ error: 'Missing date parameter.' });
    }

    const availability = await FacilityService.getFacilityAvailability(
      id,
      date as string,
      userId as string
    );
    res.json(availability);
  } catch (error) {
    next(error);
  }
});

// 3. Waitlist Routes
app.post('/api/waitlists', async (req, res, next) => {
  try {
    const { userId, facilityId, bookingDate, slotTime } = req.body;

    if (!userId || !facilityId || !bookingDate || !slotTime) {
      return res.status(400).json({ error: 'Missing parameters.' });
    }

    const entry = await WaitlistService.joinWaitlist(userId, facilityId, bookingDate, slotTime);
    res.status(201).json(entry);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/waitlists/leave', async (req, res, next) => {
  try {
    const { userId, facilityId, bookingDate, slotTime } = req.body;

    if (!userId || !facilityId || !bookingDate || !slotTime) {
      return res.status(400).json({ error: 'Missing parameters.' });
    }

    const result = await WaitlistService.leaveWaitlist(userId, facilityId, bookingDate, slotTime);
    res.json(result);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/waitlists/my/:userId', async (req, res, next) => {
  try {
    const { userId } = req.params;
    const entries = await WaitlistService.getUserWaitlists(userId);
    res.json(entries);
  } catch (error) {
    next(error);
  }
});

// 4. Notification Routes
app.get('/api/notifications/my/:userId', async (req, res, next) => {
  try {
    const { userId } = req.params;
    const notifications = await NotificationService.getUserNotifications(userId);
    res.json(notifications);
  } catch (error) {
    next(error);
  }
});

app.post('/api/notifications/my/:userId/read', async (req, res, next) => {
  try {
    const { userId } = req.params;
    const result = await NotificationService.markAllAsRead(userId);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// 5. Admin / Operations Routes
app.post('/api/admin/maintenance', async (req, res, next) => {
  try {
    const { facilityId, date, slotTime, reason } = req.body;

    if (!facilityId || !date || !slotTime || !reason) {
      return res.status(400).json({ error: 'Missing required parameters.' });
    }

    const result = await FacilityService.blockMaintenance(facilityId, date, slotTime, reason);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/admin/analytics', async (req, res, next) => {
  try {
    const analytics = await FacilityService.getAnalytics();
    res.json(analytics);
  } catch (error) {
    next(error);
  }
});

app.get('/api/admin/audit-logs', async (req, res, next) => {
  try {
    const logs = await AuditService.getLogs();
    res.json(logs);
  } catch (error) {
    next(error);
  }
});

// Reset Demo Data
app.post('/api/admin/reset-demo', async (req, res, next) => {
  try {
    await runSeeding();
    res.json({ success: true, message: 'Database reset to initial seeded state.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- SIGNATURE CONCURRENCY RACE ARENA ENDPOINT ---
app.post('/api/demo/race-test', async (req, res, next) => {
  try {
    const { facilityId = 'tennis_court_1', date = new Date().toISOString().split('T')[0], slotTime = '18:00-19:00', requestCount = 100 } = req.body;

    const formattedDate = new Date(date).toISOString().split('T')[0];

    // 1. Reset slot: cancel existing bookings for this specific slot
    await db.query(
      `UPDATE bookings 
       SET status = 'CANCELLED', cancelled_at = NOW() 
       WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'CONFIRMED'`,
      [facilityId, formattedDate, slotTime]
    );

    // Cancel waitlist for this slot as well
    await db.query(
      `UPDATE waitlist_entries 
       SET status = 'CANCELLED' 
       WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'WAITING'`,
      [facilityId, formattedDate, slotTime]
    );

    // 2. Generate 100 mock requests
    const requests = Array.from({ length: requestCount }).map((_, index) => {
      const paddedId = String(index + 1).padStart(3, '0');
      const userId = `student_race_${paddedId}`;
      const name = `Race Runner ${paddedId}`;
      const email = `race_${paddedId}@iitg.ac.in`;
      const idempotencyKey = `race-key-${facilityId}-${formattedDate}-${slotTime}-${paddedId}`;

      return {
        userId,
        name,
        email,
        idempotencyKey,
        paddedId,
      };
    });

    // 3. Make sure these users exist in the database (upsert them)
    for (const r of requests) {
      await db.query(
        `INSERT INTO users (id, name, email, role) 
         VALUES ($1, $2, $3, 'STUDENT') 
         ON CONFLICT (id) DO NOTHING`,
        [r.userId, r.name, r.email]
      );
    }

    console.log(`Firing ${requestCount} parallel requests...`);

    // 4. Fire concurrent bookings!
    const results = await Promise.all(
      requests.map(async (r) => {
        try {
          const booking = await BookingService.createBooking(
            r.userId,
            facilityId,
            formattedDate,
            slotTime,
            r.idempotencyKey
          );
          return {
            requestId: r.paddedId,
            userId: r.userId,
            status: 'CONFIRMED',
            bookingId: booking.id,
          };
        } catch (error: any) {
          return {
            requestId: r.paddedId,
            userId: r.userId,
            status: error.statusCode === 409 ? 'SLOT_TAKEN' : 'FAILED',
            error: error.message,
          };
        }
      })
    );

    // 5. Query the database to verify the absolute final truth!
    const dbVerification = await db.query(
      `SELECT COUNT(*)::int as count 
       FROM bookings 
       WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'CONFIRMED'`,
      [facilityId, formattedDate, slotTime]
    );

    const confirmedCount = dbVerification.rows[0].count;

    // Compile statistics
    const successfulCount = results.filter((r) => r.status === 'CONFIRMED').length;
    const slotTakenCount = results.filter((r) => r.status === 'SLOT_TAKEN').length;
    const failedCount = results.filter((r) => r.status === 'FAILED').length;

    res.json({
      facilityId,
      date: formattedDate,
      slotTime,
      statistics: {
        totalRequests: requestCount,
        successful: successfulCount,
        rejected: slotTakenCount + failedCount,
        doubleBookings: confirmedCount > 1 ? confirmedCount - 1 : 0,
      },
      databaseVerification: {
        confirmedBookings: confirmedCount,
        integrity: confirmedCount === 1 ? 'PASSED' : 'FAILED',
      },
      requestStream: results.sort((a, b) => a.requestId.localeCompare(b.requestId)),
    });
  } catch (error: any) {
    next(error);
  }
});

// Global Error Handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled Server Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'An unexpected server error occurred.',
  });
});

// Start Server
httpServer.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(` PlayArena Backend Server Running on Port ${PORT}`);
  console.log(`===============================================`);
});
