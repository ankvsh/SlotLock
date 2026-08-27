import { db } from '../db/pool';
import { emitNotification } from '../websocket/socket';

export class NotificationService {
  /**
   * Create a notification in the DB and push it via WebSockets
   */
  static async createNotification(
    userId: string,
    title: string,
    message: string,
    type: 'BOOKING_CONFIRMED' | 'WAITLIST_PROMOTION' | 'MAINTENANCE_CLOSURE' | 'BOOKING_CANCELLED',
    client?: any
  ) {
    try {
      const queryText = `
        INSERT INTO notifications (user_id, title, message, type) 
        VALUES ($1, $2, $3, $4) 
        RETURNING *
      `;
      const params = [userId, title, message, type];
      
      const result = client
        ? await client.query(queryText, params)
        : await db.query(queryText, params);
      
      const notification = result.rows[0];
      
      // Emit websocket event
      emitNotification(userId, notification);
      
      return notification;
    } catch (error) {
      console.error('Error creating notification:', error);
      // Don't fail the main transaction if notifications fail
    }
  }

  /**
   * Get all notifications for a specific user
   */
  static async getUserNotifications(userId: string) {
    const result = await db.query(
      `SELECT * FROM notifications 
       WHERE user_id = $1 
       ORDER BY created_at DESC 
       LIMIT 50`,
      [userId]
    );
    return result.rows;
  }

  /**
   * Mark all notifications as read for a user
   */
  static async markAllAsRead(userId: string) {
    await db.query(
      `UPDATE notifications 
       SET is_read = TRUE 
       WHERE user_id = $1`,
      [userId]
    );
    return { success: true };
  }
}
