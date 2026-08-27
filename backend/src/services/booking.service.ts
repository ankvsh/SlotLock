import { db } from '../db/pool';
import { AuditService } from './audit.service';
import { NotificationService } from './notification.service';
import { emitAvailabilityUpdate } from '../websocket/socket';

export class BookingService {
  /**
   * Create a booking with transactional concurrency checks and idempotency
   */
  static async createBooking(
    userId: string,
    facilityId: string,
    bookingDate: string,
    slotTime: string,
    idempotencyKey: string
  ) {
    const dateStr = new Date(bookingDate).toISOString().split('T')[0];

    // 1. Double check database for idempotency key outside transaction to avoid lock contention
    const idempotentResult = await db.query(
      'SELECT * FROM bookings WHERE idempotency_key = $1',
      [idempotencyKey]
    );
    if (idempotentResult.rowCount && idempotentResult.rowCount > 0) {
      return {
        ...idempotentResult.rows[0],
        idempotentHit: true,
      };
    }

    try {
      return await db.transaction(async (client) => {
        // 2. Re-verify idempotency key inside the transaction block
        const innerIdempotentCheck = await client.query(
          'SELECT * FROM bookings WHERE idempotency_key = $1',
          [idempotencyKey]
        );
        if (innerIdempotentCheck.rowCount && innerIdempotentCheck.rowCount > 0) {
          return {
            ...innerIdempotentCheck.rows[0],
            idempotentHit: true,
          };
        }

        // 3. Verify facility exists and is open
        const facilityResult = await client.query(
          'SELECT status, name FROM facilities WHERE id = $1',
          [facilityId]
        );
        if (facilityResult.rowCount === 0) {
          throw new Error('Facility not found');
        }
        const facility = facilityResult.rows[0];
        if (facility.status === 'CLOSED') {
          throw new Error('Facility is currently closed');
        }

        // 4. Verify facility is not blocked for maintenance at this slot
        const maintenanceCheck = await client.query(
          `SELECT id FROM facility_closures 
           WHERE facility_id = $1 AND closure_date = $2 AND slot_time = $3`,
          [facilityId, dateStr, slotTime]
        );
        if (maintenanceCheck.rowCount && maintenanceCheck.rowCount > 0) {
          throw new Error('This facility is currently unavailable due to scheduled maintenance.');
        }

        // 5. Query for any existing CONFIRMED booking in this slot
        const doubleBookingCheck = await client.query(
          `SELECT id FROM bookings 
           WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'CONFIRMED'`,
          [facilityId, dateStr, slotTime]
        );

        if (doubleBookingCheck.rowCount && doubleBookingCheck.rowCount > 0) {
          // Log booking conflict in audit log
          await AuditService.log(
            userId,
            'Create Booking',
            `${facilityId} (${slotTime})`,
            'REJECTED - SLOT TAKEN',
            client
          );
          const error: any = new Error('Sorry, this slot was just booked by another student.');
          error.statusCode = 409;
          throw error;
        }

        // 6. Slot is clear, prepare insertion
        const bookingId = `PB-${Math.floor(10000 + Math.random() * 90000)}`;

        const insertResult = await client.query(
          `INSERT INTO bookings (id, user_id, facility_id, booking_date, slot_time, status, idempotency_key)
           VALUES ($1, $2, $3, $4, $5, 'CONFIRMED', $6)
           RETURNING *`,
          [bookingId, userId, facilityId, dateStr, slotTime, idempotencyKey]
        );

        const booking = insertResult.rows[0];

        // 7. Log successful booking
        await AuditService.log(userId, 'Create Booking', bookingId, 'CONFIRMED', client);

        // 8. Log user notification (runs asynchronously post-transaction)
        await NotificationService.createNotification(
          userId,
          'Booking Confirmed',
          `Your reservation for ${facility.name} on ${dateStr} at ${slotTime} is confirmed. Booking ID: ${bookingId}`,
          'BOOKING_CONFIRMED',
          client
        );

        // 9. Emit real-time WebSocket update
        emitAvailabilityUpdate(facilityId, dateStr, slotTime, 'FULL');

        return booking;
      });
    } catch (err: any) {
      // Handle postgres unique constraint violations (e.g. index race condition)
      if (err.code === '23505') {
        // Unique index collision on idx_unique_confirmed_booking or idempotency key
        if (err.constraint === 'bookings_idempotency_key_key') {
          // Idempotency conflict: return the existing booking
          const existingResult = await db.query(
            'SELECT * FROM bookings WHERE idempotency_key = $1',
            [idempotencyKey]
          );
          return {
            ...existingResult.rows[0],
            idempotentHit: true,
          };
        } else {
          // Double booking slot constraint violation
          await AuditService.log(
            userId,
            'Create Booking',
            `${facilityId} (${slotTime})`,
            'REJECTED - CONCURRENCY CONSTRAINT VIOLATION'
          );
          const conflictError: any = new Error('Sorry, this slot was just booked by another student.');
          conflictError.statusCode = 409;
          throw conflictError;
        }
      }
      throw err;
    }
  }

  /**
   * Cancel an existing booking and auto-promote waitlisted users in the same transaction
   */
  static async cancelBooking(bookingId: string, userId: string, userRole: string = 'STUDENT') {
    return db.transaction(async (client) => {
      // 1. Retrieve booking details
      const bookingResult = await client.query(
        `SELECT b.*, f.name as facility_name 
         FROM bookings b
         JOIN facilities f ON b.facility_id = f.id
         WHERE b.id = $1`,
        [bookingId]
      );

      if (bookingResult.rowCount === 0) {
        throw new Error('Booking not found');
      }

      const booking = bookingResult.rows[0];

      // 2. Validate ownership or permissions
      if (userRole !== 'ADMIN' && userRole !== 'FACILITY_MANAGER' && booking.user_id !== userId) {
        throw new Error('Unauthorized to cancel this booking');
      }

      // If already cancelled, do nothing
      if (booking.status === 'CANCELLED') {
        return { success: true, message: 'Booking already cancelled.' };
      }

      // 3. Mark current booking as cancelled
      await client.query(
        `UPDATE bookings 
         SET status = 'CANCELLED', cancelled_at = NOW() 
         WHERE id = $1`,
        [bookingId]
      );

      // Audit cancel activity
      await AuditService.log(
        userId,
        'Cancel Booking',
        bookingId,
        userRole === 'ADMIN' ? 'SUCCESS (ADMIN CANCEL)' : 'SUCCESS',
        client
      );

      // Notify the cancelled user
      await NotificationService.createNotification(
        booking.user_id,
        'Booking Cancelled',
        `Your booking for ${booking.facility_name} (${booking.slot_time}) has been cancelled.`,
        'BOOKING_CANCELLED',
        client
      );

      // 4. Check for active waitlist queue for this slot
      const dateStr = new Date(booking.booking_date).toISOString().split('T')[0];
      const waitlistResult = await client.query(
        `SELECT id, user_id FROM waitlist_entries 
         WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'WAITING'
         ORDER BY position ASC 
         LIMIT 1`,
        [booking.facility_id, dateStr, booking.slot_time]
      );

      if (waitlistResult.rowCount && waitlistResult.rowCount > 0) {
        const nextInLine = waitlistResult.rows[0];
        const newBookingId = `PB-${Math.floor(10000 + Math.random() * 90000)}`;
        const promoIdempotency = `waitlist-promo-${nextInLine.user_id}-${booking.facility_id}-${dateStr}-${booking.slot_time}`;

        // 5. Automatically create a confirmed booking for the promoted user
        await client.query(
          `INSERT INTO bookings (id, user_id, facility_id, booking_date, slot_time, status, idempotency_key)
           VALUES ($1, $2, $3, $4, $5, 'CONFIRMED', $6)`,
          [newBookingId, nextInLine.user_id, booking.facility_id, dateStr, booking.slot_time, promoIdempotency]
        );

        // 6. Update waitlist entry status
        await client.query(
          `UPDATE waitlist_entries 
           SET status = 'PROMOTED' 
           WHERE id = $1`,
          [nextInLine.id]
        );

        // 7. Shift remaining waitlist positions
        await client.query(
          `UPDATE waitlist_entries 
           SET position = position - 1 
           WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'WAITING'`,
          [booking.facility_id, dateStr, booking.slot_time]
        );

        // 8. Log waitlist promotion
        await AuditService.log(
          'SYSTEM',
          'Promote Waitlist',
          newBookingId,
          `PROMOTED USER ${nextInLine.user_id} FROM WAITLIST`,
          client
        );

        // 9. Notify promoted user
        await NotificationService.createNotification(
          nextInLine.user_id,
          'Waitlist Promotion Confirmed',
          `You've been promoted from the waitlist! Slot for ${booking.facility_name} on ${dateStr} at ${booking.slot_time} is now booked. Booking ID: ${newBookingId}`,
          'WAITLIST_PROMOTION',
          client
        );

        // The slot is instantly filled by the waitlist candidate
        emitAvailabilityUpdate(booking.facility_id, dateStr, booking.slot_time, 'FULL');
        
        return {
          success: true,
          promotedUser: nextInLine.user_id,
          promotedBookingId: newBookingId,
        };
      } else {
        // Slot is open and empty
        emitAvailabilityUpdate(booking.facility_id, dateStr, booking.slot_time, 'AVAILABLE');
        return { success: true };
      }
    });
  }

  /**
   * Get student's booking history
   */
  static async getUserBookings(userId: string) {
    const result = await db.query(
      `SELECT b.*, f.name as facility_name, f.sport, f.location 
       FROM bookings b
       JOIN facilities f ON b.facility_id = f.id
       WHERE b.user_id = $1
       ORDER BY b.booking_date DESC, b.slot_time DESC`,
      [userId]
    );
    return result.rows;
  }

  /**
   * Admin: Get all bookings
   */
  static async getAllBookings(limit: number = 200) {
    const result = await db.query(
      `SELECT b.*, f.name as facility_name, f.sport, u.name as user_name, u.email as user_email
       FROM bookings b
       JOIN facilities f ON b.facility_id = f.id
       JOIN users u ON b.user_id = u.id
       ORDER BY b.created_at DESC
       LIMIT $1`,
      [limit]
    );
    return result.rows;
  }
}
