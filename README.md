# PlayArena

### "One Platform. Zero Clashes."

**PlayArena** is a production-quality, high-performance, and concurrency-safe sports facility booking and management platform designed specifically for IIT Guwahati. It ensures that athletic courts and fields are booked reliably, preventing double bookings even under extreme, sub-millisecond user concurrency.

---

## 1. Primary Product Architecture

The system is split into two modular services:
- **Backend Service**: An Express + TypeScript server powered by Socket.IO for real-time slot states and transactional SQL (PostgreSQL/PlayDb) handlers.
- **Frontend Service**: A Next.js (App Router) + TypeScript + Tailwind CSS application featuring student reservation tools, facility managers calendars, audit trails, and an interactive Concurrency Race Arena dashboard.

---

## 2. Core Engineering: Concurrency & Idempotency

### Concurrency Protection (Partial Unique Index)
We enforce slot uniqueness at the database layer rather than relying on application code. Since a court slot can be cancelled and re-booked, a simple unique constraint on `(facility_id, booking_date, slot_time)` would prevent re-booking. Instead, we use a **PostgreSQL Partial Unique Index**:
```sql
CREATE UNIQUE INDEX idx_unique_confirmed_booking 
ON bookings (facility_id, booking_date, slot_time) 
WHERE status = 'CONFIRMED';
```
This guarantees that at most **one** active (`status = 'CONFIRMED'`) booking can exist for any given facility + date + slot time combination. Under simultaneous requests:
1. One request succeeds, commits, and returns a booking confirmation.
2. The remaining concurrent inserts collide on the index, throwing a unique constraint violation error code (`23505`).
3. The booking engine catches this exception and returns a graceful `409 Conflict` (Slot Taken) response.

### Request Idempotency
Every booking operation carries a client-generated `idempotency_key` (saved on the `bookings` table with a unique constraint). 
If a client retries a request due to a network stutter or double-click, the backend catches the unique key violation on the key, executes a SELECT, and returns the original booking resource without creating duplicates.

### Fallback Transactional Engine (`PlayDb`)
To ensure the project runs out-of-the-box in restricted execution containers (e.g. if PostgreSQL is blocked from downloading/installing), the database connection pool (`backend/src/db/pool.ts`) incorporates a **resilient mock transactional engine (`PlayDb`)** that automatically spins up if PostgreSQL is unavailable.
- Matches SQL query patterns and modifies local JSON records.
- Simulates SQL transactions using a thread-safe mutex queue.
- Replicates the exact behavior of `idx_unique_confirmed_booking` and idempotency constraints, throwing standard database code `23505` on violations.
- Implements transaction `ROLLBACK` on errors by saving state snapshots.

---

## 3. Real-Time Synchronization & Waitlist Promotion

- **WebSockets**: Integrated Socket.IO sync triggers instant availability state broadcasts. When Student A books/cancels Court 1, Student B's grid immediately updates to `FULL` or `AVAILABLE` without page reloads.
- **Waitlist Promotion**: When a booking is cancelled, the cancellation transaction selects the first waiting student from the queue, creates a new booking, flags the waitlist entry as `PROMOTED`, and shifts the queue, all inside a single database transaction.

---

## 4. Setup & Running Instructions

### Prerequisites
- Node.js (v18+)
- npm (v9+)
- *(Optional)* PostgreSQL (v14+) running on `localhost:5432` with username `postgres`, password `postgres`, and database `playarena`.

### 1. Installation
In the root directory, run the installation script:
```powershell
npm run install:all
```
This installs dependencies for the monorepo root, backend Express service, and frontend Next.js project.

### 2. Environment Variables
Create `.env` inside `backend/` and `.env.local` inside `frontend/` (pre-created template scripts are set up). The default configurations point to port 5000:
- Backend `.env`:
  ```env
  PORT=5000
  DATABASE_URL=postgres://postgres:postgres@localhost:5432/playarena
  NODE_ENV=development
  ```
- Frontend `.env.local`:
  ```env
  NEXT_PUBLIC_API_URL=http://localhost:5000
  NEXT_PUBLIC_SOCKET_URL=http://localhost:5000
  ```

### 3. Database Seeding & Startup
Run the unified development command to boot both backend and frontend concurrently:
```powershell
npm run dev
```
On boot, if PostgreSQL connection fails, it will display a warning and automatically fallback to the transactional memory file database, initializing `backend/src/db/playarena_db.json`.

*To seed or reset seeded data manually:*
Click **"Reset Database"** in the sidebar's Demo Area in the browser, or execute:
```powershell
npm run seed
```

---

## 5. Running the Concurrency Tests

Automated integration tests validate the core booking invariants under stress:
1. **Normal booking**: Successful creation.
2. **Consecutive double booking**: Exactly one succeeds, second fails with `409 Conflict`.
3. **Idempotency keys**: Returns the original resource on replay.
4. **100 Concurrent Bookings**: Fires 100 requests in parallel; verifies exactly 1 wins, 99 fail, and database confirmed count equals 1.
5. **Waitlist auto-promotion**: Confirms cancellation triggers waitlist candidate confirmation.

To run the test suite, ensure the backend dev server is stopped (since they share database resource) and run:
```powershell
npm run test
```

---

## 6. How to Demo (Story Walkthrough)

Open your browser at `http://localhost:3000`.

1. **Student Dashboard**: Inspect bookings under the "Good evening, Ankush" banner.
2. **Book Court**: Go to **Explore**, click "Check Slots" on **Tennis Court 1**, select an available slot (e.g. `18:00-19:00`), and click **Confirm Booking**.
3. **Real-time Sync**: Open a second browser tab (or incognito window). Select the same slot on the same court. You will instantly see the slot mark itself as `FULL` without page refreshes.
4. **Admin Overview**: Switch to the **Admin Portal** using the toggle in the bottom left sidebar. View operations analytics, utilization percentages, cancellation counts, and peak time grids.
5. **Race Arena Showcase**:
   - Go to **Race Arena** in the Admin Sidebar.
   - Select **Tennis Court 1** and time slot `18:00-19:00`.
   - Click the prominent **FIRE 100 REQUESTS** button.
   - Observe the live console logging: 1 request confirmed, 99 conflicts rejected, 0 double bookings.
   - Inspect the **Database Verification** card to see the integrity check report `✓ PASSED`.
6. **Maintenance & Audit**: Block a slot in the **Maintenance** tab, audit the resulting cancellations, and check full audit history traces in the **Audit Logs** window.
