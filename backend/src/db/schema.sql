-- Database Schema for PlayArena

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'STUDENT', -- STUDENT, ADMIN, FACILITY_MANAGER
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 2. Facilities Table
CREATE TABLE IF NOT EXISTS facilities (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    sport VARCHAR(50) NOT NULL, -- Tennis, Badminton, Football, Cricket, Gymnasium
    location VARCHAR(100) NOT NULL,
    capacity INTEGER NOT NULL DEFAULT 4,
    status VARCHAR(50) NOT NULL DEFAULT 'OPEN', -- OPEN, CLOSED, MAINTENANCE
    rules TEXT NOT NULL,
    description TEXT NOT NULL,
    image_url VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 3. Bookings Table
CREATE TABLE IF NOT EXISTS bookings (
    id VARCHAR(50) PRIMARY KEY,
    user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
    facility_id VARCHAR(50) REFERENCES facilities(id) ON DELETE CASCADE,
    booking_date DATE NOT NULL,
    slot_time VARCHAR(20) NOT NULL, -- e.g., "18:00-19:00"
    status VARCHAR(50) NOT NULL DEFAULT 'CONFIRMED', -- CONFIRMED, CANCELLED
    idempotency_key VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    cancelled_at TIMESTAMP
);

-- Partial Unique Index to ensure only ONE CONFIRMED booking exists per facility + date + slot.
-- If status is 'CANCELLED', it doesn't violate this index, allowing the slot to be booked again.
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_confirmed_booking 
ON bookings (facility_id, booking_date, slot_time) 
WHERE status = 'CONFIRMED';

-- 4. Waitlist Table
CREATE TABLE IF NOT EXISTS waitlist_entries (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
    facility_id VARCHAR(50) REFERENCES facilities(id) ON DELETE CASCADE,
    booking_date DATE NOT NULL,
    slot_time VARCHAR(20) NOT NULL,
    position INTEGER NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'WAITING', -- WAITING, PROMOTED, EXPIRED, CANCELLED
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Prevent a user from signing up multiple times on the waitlist for the same slot
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_waitlist 
ON waitlist_entries (facility_id, booking_date, slot_time, user_id) 
WHERE status = 'WAITING';

-- 5. Notifications Table
CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(100) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(50) NOT NULL, -- BOOKING_CONFIRMED, WAITLIST_PROMOTION, MAINTENANCE_CLOSURE, BOOKING_CANCELLED
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 6. Facility Closures (Maintenance Blocks)
CREATE TABLE IF NOT EXISTS facility_closures (
    id SERIAL PRIMARY KEY,
    facility_id VARCHAR(50) REFERENCES facilities(id) ON DELETE CASCADE,
    closure_date DATE NOT NULL,
    slot_time VARCHAR(20) NOT NULL,
    reason TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 7. Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    timestamp TIMESTAMP NOT NULL DEFAULT NOW(),
    actor VARCHAR(100) NOT NULL, -- e.g., "student_1", "admin_1" or "SYSTEM"
    action VARCHAR(100) NOT NULL, -- e.g., "Create Booking", "Cancel Booking"
    entity VARCHAR(100) NOT NULL, -- e.g., "tennis_court_1", "booking_id"
    result VARCHAR(100) NOT NULL -- e.g., "CONFIRMED", "REJECTED - SLOT TAKEN", "SUCCESS"
);

-- Indexes for performance optimization on common queries
CREATE INDEX IF NOT EXISTS idx_bookings_facility_date ON bookings(facility_id, booking_date);
CREATE INDEX IF NOT EXISTS idx_waitlist_facility_date ON waitlist_entries(facility_id, booking_date);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp DESC);
