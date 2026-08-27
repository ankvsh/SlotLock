import { db } from '../db/pool';
import { AuditService } from './audit.service';
import { NotificationService } from './notification.service';
import { emitAvailabilityUpdate } from '../websocket/socket';

export const CAMPUS_SLOTS = [
  '06:00-07:00',
  '07:00-08:00',
  '08:00-09:00',
  '15:00-16:00',
  '16:00-17:00',
  '17:00-18:00',
  '18:00-19:00',
  '19:00-20:00',
  '20:00-21:00',
  '21:00-22:00',
];

export class FacilityService {
  /**
   * Get all facilities with their current status and metadata
   */
  static async getAllFacilities() {
    const result = await db.query('SELECT * FROM facilities ORDER BY name ASC');
    return result.rows;
  }

  /**
   * Get details of a facility
   */
  static async getFacilityById(id: string) {
    const result = await db.query('SELECT * FROM facilities WHERE id = $1', [id]);
    if (result.rowCount === 0) return null;
    return result.rows[0];
  }

  /**
   * Get availability grid for a facility on a specific date
   */
  static async getFacilityAvailability(facilityId: string, bookingDate: string, requestingUserId?: string) {
    const dateStr = new Date(bookingDate).toISOString().split('T')[0];

    // 1. Get facility details
    const facilityResult = await db.query('SELECT * FROM facilities WHERE id = $1', [facilityId]);
    if (facilityResult.rowCount === 0) {
      throw new Error('Facility not found');
    }
    const facility = facilityResult.rows[0];

    // 2. Fetch confirmed bookings
    const bookingsResult = await db.query(
      `SELECT id, user_id, slot_time 
       FROM bookings 
       WHERE facility_id = $1 AND booking_date = $2 AND status = 'CONFIRMED'`,
      [facilityId, dateStr]
    );

    const bookingsMap = new Map<string, { bookingId: string; userId: string }>();
    bookingsResult.rows.forEach((row) => {
      bookingsMap.set(row.slot_time, { bookingId: row.id, userId: row.user_id });
    });

    // 3. Fetch maintenance closures
    const closuresResult = await db.query(
      `SELECT slot_time, reason 
       FROM facility_closures 
       WHERE facility_id = $1 AND closure_date = $2`,
      [facilityId, dateStr]
    );

    const closuresMap = new Map<string, string>();
    closuresResult.rows.forEach((row) => {
      closuresMap.set(row.slot_time, row.reason);
    });

    // 4. Fetch waitlist counts
    const waitlistCountResult = await db.query(
      `SELECT slot_time, COUNT(*)::int as wait_count 
       FROM waitlist_entries 
       WHERE facility_id = $1 AND booking_date = $2 AND status = 'WAITING'
       GROUP BY slot_time`,
      [facilityId, dateStr]
    );

    const waitlistCountsMap = new Map<string, number>();
    waitlistCountResult.rows.forEach((row) => {
      waitlistCountsMap.set(row.slot_time, row.wait_count);
    });

    // 5. Build grid
    const grid = CAMPUS_SLOTS.map((slot) => {
      let status: 'AVAILABLE' | 'FULL' | 'BOOKED' | 'MAINTENANCE' = 'AVAILABLE';
      let bookingId: string | null = null;
      let waitlistCount = waitlistCountsMap.get(slot) || 0;
      let note = '';

      if (closuresMap.has(slot)) {
        status = 'MAINTENANCE';
        note = closuresMap.get(slot) || 'Surface maintenance';
      } else if (bookingsMap.has(slot)) {
        const booking = bookingsMap.get(slot)!;
        bookingId = booking.bookingId;
        if (requestingUserId && booking.userId === requestingUserId) {
          status = 'BOOKED'; // Current requesting user booked it
        } else {
          status = 'FULL'; // Booked by another user
        }
      }

      return {
        slot,
        status,
        bookingId,
        waitlistCount,
        note,
      };
    });

    return {
      facility,
      date: dateStr,
      grid,
    };
  }

  /**
   * Add a new facility (Admin only)
   */
  static async createFacility(data: {
    id: string;
    name: string;
    sport: string;
    location: string;
    capacity: number;
    rules: string;
    description: string;
    image_url: string;
  }) {
    const result = await db.query(
      `INSERT INTO facilities (id, name, sport, location, capacity, rules, description, image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [data.id, data.name, data.sport, data.location, data.capacity, data.rules, data.description, data.image_url]
    );
    await AuditService.log('ADMIN', 'Create Facility', data.id, 'SUCCESS');
    return result.rows[0];
  }

  /**
   * Update facility (Admin only)
   */
  static async updateFacility(id: string, data: Partial<{
    name: string;
    sport: string;
    location: string;
    capacity: number;
    status: string;
    rules: string;
    description: string;
    image_url: string;
  }>) {
    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    Object.entries(data).forEach(([key, val]) => {
      fields.push(`${key} = $${paramIndex++}`);
      values.push(val);
    });

    values.push(id);
    const query = `
      UPDATE facilities 
      SET ${fields.join(', ')} 
      WHERE id = $${paramIndex} 
      RETURNING *
    `;

    const result = await db.query(query, values);
    await AuditService.log('ADMIN', 'Update Facility', id, 'SUCCESS');
    return result.rows[0];
  }

  /**
   * Block slot for maintenance (Admin only)
   */
  static async blockMaintenance(facilityId: string, dateStr: string, slotTime: string, reason: string) {
    const formattedDate = new Date(dateStr).toISOString().split('T')[0];

    return db.transaction(async (client) => {
      // 1. Insert closure record
      await client.query(
        `INSERT INTO facility_closures (facility_id, closure_date, slot_time, reason)
         VALUES ($1, $2, $3, $4)`,
        [facilityId, formattedDate, slotTime, reason]
      );

      // 2. Query any existing confirmed bookings affected
      const affectedBookings = await client.query(
        `SELECT id, user_id FROM bookings 
         WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'CONFIRMED'`,
        [facilityId, formattedDate, slotTime]
      );

      // 3. Cancel affected bookings and notify users
      for (const booking of affectedBookings.rows) {
        // Update booking status to CANCELLED
        await client.query(
          `UPDATE bookings 
           SET status = 'CANCELLED', cancelled_at = NOW() 
           WHERE id = $1`,
          [booking.id]
        );

        // Notify user
        await NotificationService.createNotification(
          booking.user_id,
          'Booking Cancelled - Maintenance',
          `Your booking for ${facilityId} on ${formattedDate} (${slotTime}) has been cancelled due to maintenance: ${reason}.`,
          'MAINTENANCE_CLOSURE',
          client
        );

        // Log audit trail
        await AuditService.log(
          'ADMIN',
          'Cancel Booking (Maintenance)',
          booking.id,
          `CANCELLED AFFECTED USER ${booking.user_id}`,
          client
        );
      }

      // 4. Cancel active waitlist entries for this slot and notify
      const affectedWaitlist = await client.query(
        `SELECT user_id FROM waitlist_entries 
         WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'WAITING'`,
        [facilityId, formattedDate, slotTime]
      );

      await client.query(
        `UPDATE waitlist_entries 
         SET status = 'CANCELLED' 
         WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'WAITING'`,
        [facilityId, formattedDate, slotTime]
      );

      for (const entry of affectedWaitlist.rows) {
        await NotificationService.createNotification(
          entry.user_id,
          'Waitlist Cancelled - Maintenance',
          `The waitlist for ${facilityId} on ${formattedDate} (${slotTime}) has been cancelled due to facility maintenance.`,
          'MAINTENANCE_CLOSURE',
          client
        );
      }

      // 5. Emit availability update
      emitAvailabilityUpdate(facilityId, formattedDate, slotTime, 'MAINTENANCE');

      // 6. Log maintenance activity
      await AuditService.log(
        'ADMIN',
        'Block Maintenance',
        `${facilityId} (${slotTime})`,
        `BLOCKED: ${reason}`,
        client
      );

      return { success: true, cancelledBookingsCount: affectedBookings.rowCount };
    });
  }

  /**
   * Get operational analytics and facility utilization
   */
  static async getAnalytics() {
    // 1. Total bookings count
    const bookingsCountResult = await db.query(
      `SELECT COUNT(*)::int as total,
              COUNT(CASE WHEN status = 'CONFIRMED' THEN 1 END)::int as confirmed,
              COUNT(CASE WHEN status = 'CANCELLED' THEN 1 END)::int as cancelled
       FROM bookings`
    );
    const bookingsCount = bookingsCountResult.rows[0];

    // 2. Active waitlists
    const waitlistCountResult = await db.query(
      `SELECT COUNT(*)::int as active_waitlist 
       FROM waitlist_entries 
       WHERE status = 'WAITING'`
    );
    const activeWaitlist = waitlistCountResult.rows[0].active_waitlist;

    // 3. Peak usage slot
    const peakSlotResult = await db.query(
      `SELECT slot_time, COUNT(*)::int as count 
       FROM bookings 
       WHERE status = 'CONFIRMED' 
       GROUP BY slot_time 
       ORDER BY count DESC 
       LIMIT 1`
    );
    const peakSlot = peakSlotResult.rows[0] ? peakSlotResult.rows[0].slot_time : 'N/A';

    // 4. Facility utilization chart data
    const utilizationResult = await db.query(
      `SELECT f.id, f.name, f.sport,
              COUNT(b.id)::int as total_bookings,
              -- Calculate utilization based on dynamic bookings (assuming a baseline of 10 slots per day for past 7 days)
              ROUND((COUNT(b.id)::float / (10 * 7)) * 100) as utilization_rate
       FROM facilities f
       LEFT JOIN bookings b ON f.id = b.facility_id AND b.status = 'CONFIRMED' AND b.booking_date >= CURRENT_DATE - INTERVAL '7 days'
       GROUP BY f.id, f.name, f.sport
       ORDER BY utilization_rate DESC`
    );

    // 5. Booking volume by day (last 7 days)
    const bookingTrendsResult = await db.query(
      `SELECT TO_CHAR(d, 'YYYY-MM-DD') as date,
              COALESCE(COUNT(b.id)::int, 0) as count
       FROM GENERATE_SERIES(CURRENT_DATE - INTERVAL '6 days', CURRENT_DATE, '1 day') d
       LEFT JOIN bookings b ON DATE(b.created_at) = d AND b.status = 'CONFIRMED'
       GROUP BY d
       ORDER BY d ASC`
    );

    // 6. Booking volume by sport type
    const sportDemandsResult = await db.query(
      `SELECT f.sport, COUNT(b.id)::int as bookings_count
       FROM bookings b
       JOIN facilities f ON b.facility_id = f.id
       WHERE b.status = 'CONFIRMED'
       GROUP BY f.sport
       ORDER BY bookings_count DESC`
    );

    // 7. Booking contention rate (failed booking attempts / race audit entries per facility)
    const contentionResult = await db.query(
      `SELECT entity as slot, COUNT(*)::int as contention_attempts
       FROM audit_logs
       WHERE result LIKE 'REJECTED%'
       GROUP BY entity
       ORDER BY contention_attempts DESC
       LIMIT 5`
    );

    return {
      overview: {
        totalBookings: bookingsCount.total || 0,
        confirmedBookings: bookingsCount.confirmed || 0,
        cancelledBookings: bookingsCount.cancelled || 0,
        cancellationRate: bookingsCount.total > 0 ? Math.round((bookingsCount.cancelled / bookingsCount.total) * 100) : 0,
        activeWaitlists: activeWaitlist,
        peakUsageSlot: peakSlot,
        averageUtilization: utilizationResult.rows.length > 0 
          ? Math.round(utilizationResult.rows.reduce((sum, row) => sum + Number(row.utilization_rate), 0) / utilizationResult.rows.length) 
          : 0
      },
      facilityUtilization: utilizationResult.rows,
      bookingTrends: bookingTrendsResult.rows,
      sportDemands: sportDemandsResult.rows,
      bookingContention: contentionResult.rows,
    };
  }
}
