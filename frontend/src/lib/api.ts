const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

async function request(endpoint: string, options: RequestInit = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    const error: any = new Error(data.error || 'Something went wrong');
    error.status = response.status;
    throw error;
  }

  return data;
}

export const api = {
  // Facilities
  getFacilities: () => request('/api/facilities'),
  getFacility: (id: string) => request(`/api/facilities/${id}`),
  getAvailability: (id: string, date: string, userId?: string) => 
    request(`/api/facilities/${id}/availability?date=${date}${userId ? `&userId=${userId}` : ''}`),

  // Bookings
  createBooking: (userId: string, facilityId: string, bookingDate: string, slotTime: string, idempotencyKey: string) =>
    request('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({ userId, facilityId, bookingDate, slotTime, idempotencyKey }),
    }),
  cancelBooking: (bookingId: string, userId: string, role: 'STUDENT' | 'ADMIN' = 'STUDENT') =>
    request(`/api/bookings/${bookingId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ userId, role }),
    }),
  getUserBookings: (userId: string) => request(`/api/bookings/my/${userId}`),
  getAllBookings: () => request('/api/bookings/all'),

  // Waitlist
  joinWaitlist: (userId: string, facilityId: string, bookingDate: string, slotTime: string) =>
    request('/api/waitlists', {
      method: 'POST',
      body: JSON.stringify({ userId, facilityId, bookingDate, slotTime }),
    }),
  leaveWaitlist: (userId: string, facilityId: string, bookingDate: string, slotTime: string) =>
    request('/api/waitlists/leave', {
      method: 'POST',
      body: JSON.stringify({ userId, facilityId, bookingDate, slotTime }),
    }),
  getUserWaitlists: (userId: string) => request(`/api/waitlists/my/${userId}`),

  // Notifications
  getNotifications: (userId: string) => request(`/api/notifications/my/${userId}`),
  markNotificationsRead: (userId: string) =>
    request(`/api/notifications/my/${userId}/read`, { method: 'POST' }),

  // Admin Operations
  blockMaintenance: (facilityId: string, date: string, slotTime: string, reason: string) =>
    request('/api/admin/maintenance', {
      method: 'POST',
      body: JSON.stringify({ facilityId, date, slotTime, reason }),
    }),
  getAnalytics: () => request('/api/admin/analytics'),
  getAuditLogs: () => request('/api/admin/audit-logs'),
  resetDemo: () => request('/api/admin/reset-demo', { method: 'POST' }),

  // Signature Race Test
  runRaceTest: (facilityId: string, date: string, slotTime: string, requestCount: number) =>
    request('/api/demo/race-test', {
      method: 'POST',
      body: JSON.stringify({ facilityId, date, slotTime, requestCount }),
    }),
};
