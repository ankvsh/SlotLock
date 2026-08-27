import { db } from '../db/pool';

export class AuditService {
  /**
   * Log an audit event
   */
  static async log(
    actor: string,
    action: string,
    entity: string,
    result: string,
    client?: any // Optional PoolClient for transactional logging
  ) {
    try {
      const queryText = `
        INSERT INTO audit_logs (actor, action, entity, result)
        VALUES ($1, $2, $3, $4)
        RETURNING *
      `;
      const params = [actor, action, entity, result];
      
      if (client) {
        await client.query(queryText, params);
      } else {
        await db.query(queryText, params);
      }
    } catch (error) {
      console.error('Audit logging failed:', error);
    }
  }

  /**
   * Fetch all audit logs
   */
  static async getLogs(limit: number = 100) {
    const result = await db.query(
      `SELECT * FROM audit_logs 
       ORDER BY timestamp DESC 
       LIMIT $1`,
      [limit]
    );
    return result.rows;
  }

  /**
   * Clear audit logs (useful for resetting demo environment)
   */
  static async clearLogs() {
    await db.query('DELETE FROM audit_logs');
    return { success: true };
  }
}
