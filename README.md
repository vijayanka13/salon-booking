# Luxe Salon: Online Booking (MERN + Tailwind)

A full-stack salon booking app built with React (Vite), Tailwind CSS v4, Node.js/Express and MongoDB Atlas (Mongoose).

```
salon-booking/
├── server/                     Express REST API
│   ├── .env.example            copy to .env (never commit .env)
│   └── src/
│       ├── config/             env loading, Mongo connection
│       ├── models/             User, Service, Availability, Appointment
│       ├── controllers/        request handlers (business logic)
│       ├── routes/             URL → middleware → controller wiring
│       ├── middleware/         auth (JWT + roles), validation, rate limits, sanitise, errors
│       ├── validators/         express-validator rule sets
│       ├── utils/              AppError, pagination, time helpers, JWT helpers
│       ├── scripts/            seed.js, raceTest.js
│       ├── app.js              Express app (helmet, CORS, routes, error handler)
│       └── server.js           boot: connect DB → sync indexes → listen
└── client/                     React + Vite + Tailwind
    └── src/
        ├── api/                axios instance (token interceptor) + endpoint wrappers
        ├── context/            AuthContext (login/register/logout, session restore)
        ├── components/         Navbar, ProtectedRoute, ui/ (shadcn-style primitives, toasts)
        ├── pages/              Login, Register, Services, Book, MyAppointments
        └── pages/admin/        AdminAppointments, AdminServices, AdminAvailability
```

---

## 1. Setup

**Requirements:** Node 18+ and a MongoDB Atlas cluster (the free M0 tier is fine).

### Server
```bash
cd server
cp .env.example .env        # then fill in MONGO_URI and a long random JWT_SECRET
npm install
npm run seed                # creates the admin user, 6 services and slots for the next 14 days
npm run dev                 # http://localhost:5000
```
Generate a JWT secret:
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

In Atlas, add your IP under **Network Access** and create a database user under **Database Access**.

### Client
```bash
cd client
cp .env.example .env        # VITE_API_URL=http://localhost:5000/api
npm install
npm run dev                 # http://localhost:5173
```

### Logins
* **Admin:** the `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `server/.env` (default `admin@salon.test` / `Admin@12345`)
* **Customer:** register a new account in the UI. Public sign-up always creates role `user`; the API ignores any `role` sent in the body.

---

## 2. How double-booking is prevented

There are two layers, in `controllers/appointmentController.js` and `models/Appointment.js`:

1. **Friendly pre-check.** The API checks that the slot is in the future, that it is offered that day (`Availability`), and that no active booking already exists. If one does, it returns `409`.
2. **Atomic guarantee.** This layer handles the race. Appointment has a **partial unique index**:
   ```js
   appointmentSchema.index(
     { date: 1, slot: 1 },
     { unique: true, partialFilterExpression: { status: 'booked' } }
   );
   ```
   Two requests can both pass step 1 at the same millisecond. MongoDB still lets only one insert succeed. The other fails with duplicate-key error `11000`, which is caught and returned as **409 Conflict** with a clear message. Because the index only covers `status: 'booked'`, **cancelling frees the slot** for someone else.

The indexes are built at startup (`syncIndexes()` in `config/db.js`) so the guard is in place before the first request.

On the client, a 409 on the Book page shows the message and **automatically refreshes the slot grid**, so the taken slot appears struck through.

**Try it:** with the API running, `node src/scripts/raceTest.js 2026-12-01 11:00 10` registers 10 users and fires 10 simultaneous bookings for one slot. You'll see `{ 201: 1, 409: 9 }`.

---

## 3. API reference

Base URL `/api`. Every response is JSON: `{ success, data | message, meta?, errors? }`.

| Method | Route | Access | Notes |
|---|---|---|---|
| POST | `/auth/register` | public, rate-limited | 201 + `{ token, user }`; 409 if email exists |
| POST | `/auth/login` | public, rate-limited | 200 + `{ token, user }`; 401 bad credentials |
| GET | `/auth/me` | user | current user |
| GET | `/services?page=&limit=&search=` | public | **paginated + search**; `includeInactive=true` for admin |
| GET | `/services/:id` | public | 404 if missing |
| POST | `/services` | admin | 201 |
| PUT | `/services/:id` | admin | partial updates allowed |
| DELETE | `/services/:id` | admin | 409 if it has upcoming bookings |
| GET | `/availability/:date` | public | `[{ time, state: available\|booked\|past, booked }]` |
| GET | `/availability?from=&to=` | admin | configured days in range |
| PUT | `/availability/:date` | admin | body `{ slots: ["10:00", …] }`; refuses to remove booked slots |
| POST | `/appointments` | user | body `{ serviceId, date, slot, notes? }`; 201, or 409 if the slot is taken |
| GET | `/appointments/me?scope=upcoming\|past\|all` | user | own appointments, populated |
| PATCH | `/appointments/:id/cancel` | owner/admin | only upcoming + booked; 403 if not owner |
| GET | `/appointments?page=&limit=&date=&status=&search=` | admin | **paginated**, filter by date/status, search customer/service |
| PATCH | `/appointments/:id/status` | admin | body `{ status: "completed" \| "no-show" }` |

**Status codes:** 200 OK · 201 Created · 400 validation/bad input · 401 not logged in or bad/expired token · 403 wrong role or not owner · 404 not found · 409 conflict (slot taken, duplicate email/service) · 429 rate limited · 500 generic message only.

Validation errors look like this:
```json
{ "success": false, "message": "Please enter a valid email",
  "errors": [{ "field": "email", "message": "Please enter a valid email" }] }
```

---

## 4. Data model

* **User**: name, email (unique), phone, password (bcrypt, `select:false`), role `enum[user, admin]`
* **Service**: name (unique), description, durationMinutes `min 5 / max 480`, price `min 0`, isActive
* **Availability**: date (unique, `YYYY-MM-DD`), slots `["HH:mm"]`, updatedBy → **ref User**
* **Appointment**: user → **ref User**, service → **ref Service**, date, slot, status `enum[booked, cancelled, completed, no-show]`, plus price/name/duration snapshots so history stays correct after a service changes

All schemas use `{ timestamps: true }`. Appointment responses use `.populate('user')` and `.populate('service')`.

Dates and times are stored as zero-padded strings in the salon's time zone (`SALON_TZ`). This avoids UTC drift, and plain string comparison orders them correctly for "upcoming vs past" queries.

---

## 5. Security checklist

| Requirement | Where |
|---|---|
| bcrypt hashing (12 rounds), password never returned | `models/User.js` pre-save hook, `select:false`, `toJSON` transform |
| JWT at login/register, verified on protected routes | `utils/token.js`, `middleware/auth.js` → `protect` |
| Role-based access, 403 for non-admins | `middleware/auth.js` → `authorize('admin')` |
| CORS allow-list (no `*`) with `credentials: true` | `app.js`, `CLIENT_ORIGINS` env |
| Rate limiting on `/auth/login` and `/auth/register` (10 failed / 15 min) + global API limit | `middleware/rateLimiters.js` |
| Central error handler, no stack traces to the client | `middleware/errorHandler.js` |
| NoSQL operator injection stripped (`$ne`, `$gt`, dotted keys) | `middleware/sanitize.js` |
| Helmet headers, 20 kb JSON body limit | `app.js` |
| Secrets only in `.env`, which is git-ignored; `.env.example` committed | `.gitignore` |
| Frontend: token in localStorage, attached by axios interceptor, auto-logout on 401, protected routes redirect to `/login` | `api/client.js`, `context/AuthContext.jsx`, `components/ProtectedRoute.jsx` |

---

## 6. Frontend notes

* **Role-aware UI.** Customers see *Services · Book · My Appointments*. Admins see *Appointments · Manage Services · Availability*. Each side's routes are blocked for the other role, not just hidden.
* **Every list** has loading spinners, error banners with *Retry*, and empty states. Forms show API error messages and per-field errors.
* **UI kit.** `components/ui` holds shadcn-style primitives (Button, Input, Select, Card, Badge, Modal, ConfirmDialog, Pagination, Toasts) built with Tailwind and lucide icons. There's no extra component library to install.
* **Responsive.** Mobile nav menu, grids collapse, and tables scroll horizontally.

## 7. Design decisions
* Each slot is one booking for the salon (one chair). For multiple stylists, add a `stylist` ref to Appointment and include it in the unique index: `{ stylist, date, slot }`.
* A service's duration is informational. Slots are fixed start times set by the admin.
* Deleting a service with upcoming bookings is blocked. Admins can untick *Active* to hide it instead.
