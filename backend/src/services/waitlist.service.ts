import { db } from '../db/pool';
import { AuditService } from './audit.service';

export class WaitlistService {
  /**
   * Add a user to the waitlist for a specific slot
   */
  static async joinWaitlist(
    userId: string,
    facilityId: string,
    bookingDate: string,
    slotTime: string
  ) {
    // Format the date to YYYY-MM-DD string
    const dateStr = new Date(bookingDate).toISOString().split('T')[0];

    return db.transaction(async (client) => {
      // 1. Verify if slot is actually full (i.e. has a confirmed booking)
      const bookingCheck = await client.query(
        `SELECT id FROM bookings 
         WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'CONFIRMED'`,
        [facilityId, dateStr, slotTime]
      );

      if (bookingCheck.rowCount === 0) {
        throw new Error('This slot is currently AVAILABLE. You should book it directly.');
      }

      // 2. Check if user is already waitlisted for this slot
      const existingCheck = await client.query(
        `SELECT id, position FROM waitlist_entries 
         WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND user_id = $4 AND status = 'WAITING'`,
        [facilityId, dateStr, slotTime, userId]
      );

      if (existingCheck.rowCount && existingCheck.rowCount > 0) {
        return {
          id: existingCheck.rows[0].id,
          position: existingCheck.rows[0].position,
          message: 'You are already on the waitlist for this slot.',
        };
      }

      // 3. Get next position in the queue
      const positionResult = await client.query(
        `SELECT COALESCE(MAX(position), 0) + 1 AS next_pos 
         FROM waitlist_entries 
         WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'WAITING'`,
        [facilityId, dateStr, slotTime]
      );

      const nextPosition = positionResult.rows[0].next_pos;

      // 4. Insert waitlist entry
      const insertResult = await client.query(
        `INSERT INTO waitlist_entries (user_id, facility_id, booking_date, slot_time, position, status)
         VALUES ($1, $2, $3, $4, $5, 'WAITING')
         RETURNING *`,
        [userId, facilityId, dateStr, slotTime, nextPosition]
      );

      const entry = insertResult.rows[0];

      // 5. Log audit trail
      await AuditService.log(
        userId,
        'Join Waitlist',
        `${facilityId} (${slotTime})`,
        `WAITLIST POSITION #${nextPosition}`,
        client
      );

      // Get count of total people ahead
      const aheadCount = nextPosition - 1;

      return {
        ...entry,
        peopleAhead: aheadCount,
      };
    });
  }

  /**
   * Remove a user from the waitlist
   */
  static async leaveWaitlist(
    userId: string,
    facilityId: string,
    bookingDate: string,
    slotTime: string
  ) {
    const dateStr = new Date(bookingDate).toISOString().split('T')[0];

    return db.transaction(async (client) => {
      // 1. Find the active waitlist entry
      const entryResult = await client.query(
        `SELECT id, position FROM waitlist_entries 
         WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND user_id = $4 AND status = 'WAITING'`,
        [facilityId, dateStr, slotTime, userId]
      );

      if (entryResult.rowCount === 0) {
        throw new Error('Waitlist entry not found.');
      }

      const { id, position } = entryResult.rows[0];

      // 2. Update status to CANCELLED
      await client.query(
        `UPDATE waitlist_entries 
         SET status = 'CANCELLED' 
         WHERE id = $1`,
        [id]
      );

      // 3. Shift queue positions of users who were behind this user
      await client.query(
        `UPDATE waitlist_entries 
         SET position = position - 1 
         WHERE facility_id = $1 AND booking_date = $2 AND slot_time = $3 AND status = 'WAITING' AND position > $4`,
        [facilityId, dateStr, slotTime, position]
      );

      // 4. Log audit log
      await AuditService.log(
        userId,
        'Leave Waitlist',
        `${facilityId} (${slotTime})`,
        'LEFT WAITLIST',
        client
      );

      return { success: true };
    });
  }

  /**
   * Get waitlist entries for a specific slot
   */
  static async getWaitlistForSlot(facilityId: string, bookingDate: string, slotTime: string) {
    const dateStr = new Date(bookingDate).toISOString().split('T')[0];
    const result = await db.query(
      `SELECT w.*, u.name, u.email 
       FROM waitlist_entries w
       JOIN users u ON w.user_id = u.id
       WHERE w.facility_id = $1 AND w.booking_date = $2 AND w.slot_time = $3 AND w.status = 'WAITING'
       ORDER BY w.position ASC`,
      [facilityId, dateStr, slotTime]
    );
    return result.rows;
  }

  /**
   * Get all active waitlist entries for a user
   */
  static async getUserWaitlists(userId: string) {
    const result = await db.query(
      `SELECT w.*, f.name as facility_name, f.sport, f.location 
       FROM waitlist_entries w
       JOIN facilities f ON w.facility_id = f.id
       WHERE w.user_id = $1 AND w.status = 'WAITING'
       ORDER BY w.booking_date ASC, w.slot_time ASC`,
      [userId]
    );
    return result.rows;
  }
}
