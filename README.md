# MediSlot Clinic Appointment Booking System

**ITUE301 Advanced Web Development Frameworks · Set B · Roll 24CE002 · Batch B**

MediSlot lets patients register, book available clinic slots, see and filter their own appointments, and cancel booked visits. Doctors can change availability and advance a visit through its permitted statuses. The doctor list is cached for 60 seconds, and booking triggers a simulated reminder without holding the HTTP response open.

## Technology stack

- Frontend: React 19, Vite 7, React Router 7, JavaScript, Fetch, Context API, `React.lazy`, Suspense, responsive CSS.
- Backend: Node.js 20, Express 5, Mongoose 8, MongoDB, bcrypt, jsonwebtoken, dotenv, cors, node-cache, Node.js EventEmitter.

## Project layout

```text
frontend/  React pages, reusable components, auth context, API helper
backend/   Express routes, controllers, middleware, Mongoose models, seed script, cache and events
```

## Setup and run

Prerequisites: Node.js 20+, npm, and a running local MongoDB server or MongoDB Atlas database. MongoDB Compass is optional for inspection.

```bash
cd backend
npm install
cp .env.example .env
# Edit .env: set MONGO_URI and a long random JWT_SECRET; select an available PORT.
# For a local database: MONGO_URI=mongodb://127.0.0.1:27017/medislot
npm start
```

The backend also starts with `node server.js`. On macOS, AirTunes may occupy port 5000; this development run used `PORT=5050`. In another terminal:

```bash
cd frontend
npm install
cp .env.example .env
# Set VITE_API_URL to the backend address, e.g. http://localhost:5050/api/v1
npm run dev
```

For a production check, run `npm run build` and `npm run preview` in `frontend/`. The example files have placeholders only. Actual `.env` files, `node_modules`, and `dist` are ignored.

### Seed safe test data

Set private test passwords in your shell and run the seed script. The script upserts three doctors, one unavailable, and two accounts with bcrypt hashes. It assigns the doctor role directly through the seed script; public registration always creates a patient. Passwords are never stored in source control.

```bash
cd backend
export SEED_PATIENT_PASSWORD='choose-a-private-test-password'
export SEED_DOCTOR_PASSWORD='choose-another-private-test-password'
npm run seed
```

Test account emails are `patient@medislot.example` and `doctor@medislot.example`; use the passwords you supplied. The seed is idempotent and updates these accounts if rerun. Use MongoDB Compass with the configured `MONGO_URI` to inspect the exact `User`, `Doctor`, and `Appointment` collections.

### Seed the admin account

Public registration always creates patients, so the admin account is created only by a local seed script. Supply the credentials through your shell; nothing is stored in source control. The password must be at least 12 characters, and the script refuses to convert an existing patient or doctor email.

```bash
cd backend
export SEED_ADMIN_EMAIL='admin@your-clinic.example'
export SEED_ADMIN_PASSWORD='choose-a-long-private-admin-password'
npm run seed:admin
```

Signing in as this account redirects to `/admin`. Patients and doctors who open `/admin` are sent back to their own home page. Further administrators and doctor accounts can then be created from the Admin Panel.

## API endpoints

All paths start with `/api/v1`. Protected requests require `Authorization: Bearer <token>`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Register patient |
| POST | `/auth/login` | Public | Get 1-hour JWT |
| GET | `/doctors` | Public | List doctors, `X-Cache` header |
| PATCH | `/doctors/:id` | Doctor | Update `isAvailable` |
| POST | `/appointments` | Patient | Book a slot |
| GET | `/appointments/my` | Patient | List own visits |
| PATCH | `/appointments/:id/cancel` | Owner patient | Cancel booked visit |
| PATCH | `/appointments/:id/status` | Doctor | Advance visit status |

### Admin endpoints (additional feature)

These extend the application; the eight endpoints above keep their contracts and access rules.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/dashboard` | Doctor, patient, admin and per-status counts, today's appointments, revenue from completed visits |
| GET | `/admin/doctors` | All doctors with linked account contact, availability and visit counts |
| POST | `/admin/doctors` | Create a Doctor profile and its linked doctor-role login account |
| PATCH | `/admin/doctors/:id` | Edit name, email, phone, specialization, fee and availability |
| PATCH | `/admin/doctors/:id/availability` | Set `isAvailable` |
| PATCH | `/admin/doctors/:id/deactivate` | Soft-delete a doctor: hidden from booking, login disabled, history kept |
| GET | `/admin/patients` | Patients with registration date and appointment totals (`?q=` search) |
| PATCH | `/admin/patients/:id` | Edit patient name, email and phone |
| GET | `/admin/appointments` | All appointments; filters `doctorId`, `patientId`, `date`, `status`, `visitType`, `q` (appointment number) |
| GET | `/admin/administrators` | Administrator list |
| POST | `/admin/administrators` | Create an administrator (role assigned on the server) |
| PATCH | `/admin/administrators/:id` | Edit administrator name, email and phone |
| PATCH | `/admin/administrators/:id/deactivate` | Deactivate an administrator |
| GET | `/admin/me` | Signed-in administrator's profile |

Security rules:

- Every `/admin` route runs `authGuard` and `authorize('admin')`: no token gives 401, patient or doctor tokens give 403.
- Writes copy only allowlisted fields from the body (`utils/adminValidation.js`), so `role`, `isActive`, `password` or `doctorProfileId` in a request are ignored. Inputs are validated: 10-digit phone, email format and uniqueness (409), fee ₹100–₹5000, password at least 8 characters with matching confirmation.
- Responses never select the password hash. Request logs record only method, path, status and time.
- `User` and `Doctor` gain an `isActive` flag (default `true`). Deactivated users get 403 at login, and `authGuard` re-checks the account on every request, so their unexpired tokens return 401 immediately. JWT expiry stays at one hour.
- An administrator cannot deactivate their own account, and the last active administrator cannot be deactivated.
- Creating a doctor hashes the password first, then inserts the Doctor and the linked User. The local MongoDB is a standalone server without transactions, so if the User insert fails (for example a duplicate email race) the new Doctor is deleted again.
- Doctor create, edit, availability and deactivation all delete the `doctors:all` cache key. `GET /doctors` hides deactivated doctors and booking rejects them. Fee changes affect new bookings only, because each appointment stores its own fee.
- Administrators can view appointments but cannot change status or cancel; those stay with the doctor-only and owner-only endpoints.

Expected failures use `{ "success": false, "message": "..." }`. Validation and invalid transitions return 400, missing or invalid tokens 401, role or owner violations 403, missing resources 404, and duplicate email or occupied slots 409. Unexpected errors return 500 without raw database details.

This API is **Richardson Maturity Model Level 2**: it has resource-oriented URLs, HTTP verbs and meaningful response status codes. It has no hypermedia controls, so it does not reach Level 3.

## REST maturity: Richardson Level 2

- **Level 1, resources:** the API exposes separate nouns under `/api/v1` (`/auth`, `/doctors`, `/appointments`) with sub-resources such as `/appointments/my` and `/appointments/:id/status`.
- **Level 2, HTTP verbs and status codes:** `GET` only reads (safe and cacheable, which the doctor cache relies on), `POST` creates, and `PATCH` partially updates availability, cancellation and status. Responses use `200`, `201 Created`, `400`, `401`, `403`, `404` and `409 Conflict` with a consistent `{ success, message }` JSON body.
- **Not Level 3:** responses carry no hypermedia links (HATEOAS); the React client knows the URLs.

## Appointment rules

- Slots: 09:00, 09:30, 10:00, 10:30, 11:00, 11:30, 12:00, 12:30. Dates are stored at UTC midnight and cannot be in the past.
- In-person fee is the doctor's consultation fee. Video fee is `Math.round(consultationFee * 0.8)`. The server ignores any client fee or patient ID and uses the JWT identity.
- The doctor must exist and be available. A non-cancelled appointment in the same doctor/date/slot returns 409. Cancelled slots can be booked again.
- Only the owner can cancel, and only while booked. Doctor transitions are `booked → checked-in → in-consultation → completed`; skipped, backward and terminal transitions return 400.
- `GET /appointments/my` filters by the JWT patient, sorts dates descending, and populates doctor name and specialization. The frontend combines status and visit-type filters locally.
- A `findOne` clash check implements the stated rule. A MongoDB partial unique index on active doctor/date/slot also protects concurrent inserts while allowing cancelled-slot rebooking; the index was inspected in the local database. Concurrent request stress testing has not been performed.

## Lazy-loading measurement

Both builds were produced on 8 December 2026 from the same source tree, Vite 7.3.8 configuration and API URL. The only difference was the DoctorPanel import in `App.jsx` (AdminPanel stayed lazy in both). Sizes are Vite's uncompressed output with gzip shown separately. The temporary static import was reverted and never committed.

| Build | Main JS | Main JS gzip | DoctorPanel chunk |
| --- | ---: | ---: | ---: |
| Before: static DoctorPanel import | 280.91 kB | 88.84 kB | None (bundled into main) |
| After: `React.lazy` DoctorPanel | 275.23 kB | 87.58 kB | 5.74 kB (2.02 kB gzip) |

Lazy loading reduced the main bundle by 5.68 kB (1.26 kB gzip, about 2.0%). The saving is modest because DoctorPanel is small next to React, React Router and the shared pages; patients and administrators no longer download doctor code at start-up, and the benefit grows as the doctor tools grow. The DoctorPanel code is requested only when a doctor opens `/doctor`, behind the `Loading doctor tools…` Suspense fallback; this was observed in the browser. The Chrome DevTools Slow 3G network capture of the on-demand download is performed manually and is not yet recorded here.

## Doctor cache measurements

`node-cache` uses key `doctors:all` and a TTL of exactly 60 seconds. `GET /doctors` sends `X-Cache: MISS` for MongoDB reads and `HIT` for cached reads. Each MISS below was measured in the Postman desktop app immediately after a doctor availability PATCH invalidated the key; the next GET returned a HIT. Times are Postman's reported response times against a local backend and local MongoDB.

| Trial | MISS (ms) | HIT (ms) |
| --- | ---: | ---: |
| 1 | 9 | 3 |
| 2 | 7 | 3 |
| 3 | 8 | 2 |
| Average | 8.00 | 2.67 |

Cached responses averaged 5.33 ms faster (about 67% lower) because a HIT skips the MongoDB query and serialisation. With a remote database or many doctors the saving would be larger; this three-trial local sample is not a production benchmark.

## EventEmitter verification

A shared `AppointmentEvents` instance emits `appointment-booked` after a successful save, and the controller returns `201` immediately. The listener logs `[REMINDER] start`, waits two seconds with a non-blocking timer, then logs `[REMINDER] done`. Observed backend logs on 8 December 2026:

```text
[REMINDER] start 2026-12-08T09:38:35.727Z MS1796722715724137804
POST /api/v1/appointments 201 8.4ms
[REMINDER] done 2026-12-08T09:38:37.728Z MS1796722715724137804
```

The POST response took 8.4 ms and was logged before `[REMINDER] done`, which followed about 2.0 s later. A second run during final verification logged `201 11.3ms` for MS1796723443580887022, with that reminder's done line 2.0 s after its start, so the HTTP response never waits for the reminder.

## Scaling analysis (three instances)

Three API instances would each hold an independent node-cache, so one instance could serve a stale doctor list for up to 60 seconds after another changes availability; a shared Redis cache with central invalidation fixes this. In-process EventEmitter events exist only in the instance that emitted them and are lost if it crashes, so reminders should move to a durable message queue (for example RabbitMQ or BullMQ) processed by a worker. The `findOne` clash check is not atomic, so two instances could both pass it for the same slot; the partial unique MongoDB index on active doctor/date/slot makes the database reject the second insert, which is returned as 409. JWT authentication keeps the API stateless, so identical instances can sit behind a load balancer without sticky sessions.

## Verified results and remaining evidence

A local end-to-end API check passed 28 assertions: patient and doctor login, forced patient role, duplicate email and invalid phone handling, JWT/role/owner restrictions, seeded doctors, booking and fee rules, unavailable doctor and invalid input, slot conflict, patient isolation, cancellation and rebooking, status transitions, structured 404, three cache MISS/HIT pairs, cache invalidation, and a persisted MongoDB appointment. Separate Postman collection runs through Newman passed 11 cache assertions and 4 booking assertions, including actual HTTP 201 and 409 responses. The duplicate email test returned mapped HTTP 409; no password hash appeared in API responses. The browser verified patient login, live video fee, successful booking, appointment card, combined filters, and the protected doctor route with lazy fallback and patient redirect. A real console trace verified reminder completion after the 201 response. An actual MongoDB Compass screenshot was captured locally for the PDF. Desktop Postman screenshots were captured for the report; the Slow 3G DevTools screenshot is captured manually.

### Final verification run (8 December 2026)

Before the final push, `npm run build` completed (separate `DoctorPanel` 5.74 kB chunk), `npm run dev` started the frontend, and the backend started with `npm start` and connected to MongoDB. A live API run against that backend passed 25 of 25 checks: patient and doctor login; doctor availability PATCH followed by `X-Cache: MISS` then `HIT`; booking `201` with in-person fee 650 and video fee 520 (80%); duplicate slot `409`; elapsed slot `400`; missing token `401`; doctor booking, patient doctor-update and patient admin access all `403`; own appointment list; owner cancellation `200` and repeat cancellation `400`; skipped and backward status transitions `400` and the full `booked → checked-in → in-consultation → completed` flow `200`; malformed ID `400`; duplicate email `409`; invalid phone `400`; unknown route `404`. Not yet recorded: the Slow 3G DevTools capture.

### Admin feature verification

Local API test runs against MongoDB on 8 December 2026 passed: doctor creation with linked login (including a concurrent duplicate-email race leaving no orphan profile), doctor login and dashboard, doctor edits, fee changes not altering booked fees, availability changes with `doctors:all` cache MISS after each admin write, doctor deactivation (hidden from booking, login 403, old token 401, history kept), administrator creation and login, duplicate emails (409), self and last-admin deactivation protection, patient edits, appointment filters and search, and 401/403 on every admin route without an admin token. The 12-step workflow (admin creates doctor → patient books → doctor completes visit → dashboard updates → availability blocks new bookings → second admin manages the clinic) passed end to end. The eight mandatory endpoints, lazy-loaded DoctorPanel and AdminPanel chunks, and the asynchronous reminder (201 logged before `[REMINDER] done`) were re-checked afterwards.
