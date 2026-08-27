<div align="center">

# ⚡ SlotLock

### Concurrency-Safe Sports Facility Booking Platform

**One Platform. Zero Clashes.**

A full-stack sports facility booking system engineered to handle  
**real-time availability, concurrent booking requests, atomic reservations, and zero double bookings.**

<br/>

[![GitHub](https://img.shields.io/badge/GitHub-Ankvsh-181717?style=for-the-badge&logo=github)](https://github.com/ankvsh/SlotLock)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)](https://nestjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io/)

</div>

---

## ✦ What is SlotLock?

**SlotLock** is a production-oriented sports facility booking platform designed around one deceptively difficult problem:

> **What happens when hundreds of users try to reserve the same facility at exactly the same time?**

Instead of relying on frontend availability checks, SlotLock treats the **database as the final authority** and uses transactional booking logic with database-enforced uniqueness to guarantee that a facility-time-slot combination cannot be double booked.

The result:

```text
100 Concurrent Requests
        │
        ▼
   Booking Engine
        │
        ▼
 PostgreSQL Transaction
        │
        ▼
 Unique Constraint
        │
   ┌────┴────┐
   ▼         ▼
1 SUCCESS   99 REJECTED

        ↓

   0 DOUBLE BOOKINGS
✦ Why I Built It

Most booking systems look simple from the outside.

Select → Book → Done

The interesting engineering begins when multiple users perform that operation simultaneously.

SlotLock was built to explore and solve:

Race conditions
Atomic reservations
Database consistency
Idempotent requests
Real-time state synchronization
Waitlist management
Resource utilization
Concurrent system testing

The goal isn't to build another CRUD application.

The goal is to build a correct booking system.

✦ Core Features
🎯 Facility Discovery

Browse available sports facilities with:

Sport categories
Facility information
Current availability
Upcoming slots
Search and filtering
⚡ Concurrency-Safe Booking

The core of SlotLock.

Multiple users can request the same slot concurrently while the database guarantees:

Confirmed bookings per facility + slot ≤ 1
🔄 Real-Time Availability

Booking events propagate through the system so connected clients can see availability changes without manually refreshing.

Booking
   ↓
Event
   ↓
Redis
   ↓
WebSocket
   ↓
Connected Clients
🕒 Waitlists

When a slot is full:

FULL
 ↓
JOIN WAITLIST
 ↓
Queue Position
 ↓
Cancellation
 ↓
Next Eligible User
🧠 Smart Alternatives

If the requested slot is unavailable, SlotLock can surface alternatives based on:

Same sport
Same facility
Nearby time
Availability
📊 Admin Analytics

Facility managers can monitor:

Utilization
Peak hours
Booking demand
Cancellation rates
Waitlist demand
🧪 Race Arena

A dedicated concurrency-testing interface capable of firing large numbers of simultaneous booking requests against the same booking engine used by the application.

Example:

Requests             100
Successful             1
Rejected              99
Double Bookings        0

Integrity          ✓ PASSED
✦ Architecture
                         ┌──────────────────────┐
                         │       USERS          │
                         │                      │
                         │ Student │ Admin      │
                         └──────────┬───────────┘
                                    │
                              HTTPS / REST
                                    │
                                    ▼
                    ┌──────────────────────────────┐
                    │       NEXT.JS FRONTEND       │
                    │                              │
                    │ Student Portal               │
                    │ Admin Dashboard              │
                    │ Race Arena                   │
                    └──────────────┬───────────────┘
                                   │
                                   ▼
                    ┌──────────────────────────────┐
                    │       NESTJS BACKEND         │
                    │                              │
                    │ Auth                         │
                    │ Facilities                   │
                    │ Availability                 │
                    │                              │
                    │       BOOKING ENGINE         │
                    │                              │
                    │ Waitlist                     │
                    │ Notifications                 │
                    │ Analytics                     │
                    └──────────────┬───────────────┘
                                   │
                         Database Transaction
                                   │
                                   ▼
                    ┌──────────────────────────────┐
                    │          POSTGRESQL          │
                    │                              │
                    │      SOURCE OF TRUTH         │
                    │                              │
                    │ Users                        │
                    │ Facilities                   │
                    │ Slots                        │
                    │ Bookings                     │
                    │ Waitlists                    │
                    │                              │
                    │ UNIQUE(facility, slot)       │
                    └──────────────┬───────────────┘
                                   │
                              Booking Event
                                   │
                                   ▼
                            ┌─────────────┐
                            │    REDIS    │
                            │             │
                            │ Cache       │
                            │ Events      │
                            │ Pub/Sub     │
                            └──────┬──────┘
                                   │
                              WebSocket
                                   │
                                   ▼
                         Real-Time Clients
✦ The Interesting Part: Concurrency

A naive booking implementation might do:

CHECK availability
        ↓
IF available
        ↓
CREATE booking

This is unsafe.

Two requests can execute the availability check before either booking is created.

User A ──► CHECK ──► AVAILABLE ──► BOOK

User B ──► CHECK ──► AVAILABLE ──► BOOK

Result:

💥 DOUBLE BOOKING

SlotLock instead relies on the database to enforce the invariant.

User A ───────┐
              │
User B ───────┼────► Booking Engine
              │
User C ───────┘
                       │
                       ▼
                DB Transaction
                       │
                       ▼
             UNIQUE(facility_id, slot_id)
                       │
                 ┌─────┴─────┐
                 ▼           ▼
              SUCCESS     CONFLICT
                 │           │
                 ▼           ▼
             CONFIRMED    REJECTED
The invariant
For every facility + time slot:

Confirmed Bookings ≤ 1

PostgreSQL is therefore the source of truth for booking correctness.

✦ Race Arena

SlotLock includes a dedicated environment for demonstrating the concurrency problem.

Scenario
Facility: Tennis Court 1
Slot:     18:00 – 19:00
Requests: 100

The system generates concurrent requests against the real booking API.

Expected result:

Metric	Result
Concurrent Requests	100
Successful Bookings	1
Rejected Requests	99
Double Bookings	0
Database Integrity	PASSED

The important part:

The result is verified from the database, not simulated in the UI.
