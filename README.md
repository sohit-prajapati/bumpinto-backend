# App Backend

Node.js + TypeScript REST API and WebSocket server for a privacy-first proximity dating app. Built with Express 5, Socket.io, Prisma ORM, and PostgreSQL.

Feature set is built tier-by-tier against `API_ROADMAP.md`:
- **Tier 0 — Matching**: swipe / match / discovery, match-gated chat
- **Tier 1 — Safety & Privacy**: block/report, privacy toggles, GDPR delete
- **Tier 2 — Unique & Powerful**: compatibility scoring, crossed-paths, trusted contacts + Safe-Date toolkit, template-based icebreakers
- **Tier 3 — Engagement & Monetization**: stub subscription tiers, boost/spotlight, stub push notifications, who-viewed-me, daily curated picks

"Stub" means the domain model and gating logic are fully built, but the external provider call is a logged/mocked placeholder (see [Stubbed Integrations](#stubbed-integrations)) rather than a live Stripe/Firebase integration.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js |
| Language | TypeScript |
| HTTP Framework | Express 5 |
| WebSockets | Socket.io 4 |
| ORM | Prisma 5 |
| Database | PostgreSQL |
| Auth | JWT (jsonwebtoken) |
| File Uploads | Multer (disk storage) |
| Observability | Pydantic Logfire (OpenTelemetry) + Morgan |
| Password Hashing | bcryptjs |

---

## Project Structure

```
src/
├── app.ts                        # Express app setup (middleware, routes)
├── server.ts                     # HTTP server + Socket.io bootstrap + background watchers
├── config/
│   ├── constants.ts              # App-wide constants and enums
│   ├── database.ts               # Prisma client singleton
│   ├── env.ts                    # Environment variable exports
│   ├── logger.ts                 # Logfire-backed logger (info/warn/error/debug + span/reportError)
│   ├── mailer.ts                 # Nodemailer transport (Gmail)
│   └── upload.ts                 # Multer configuration
├── controllers/
│   ├── authController.ts
│   ├── billingController.ts      # Tier 3 — stub subscriptions
│   ├── boostController.ts        # Tier 3 — boost/spotlight
│   ├── chatController.ts
│   ├── deviceController.ts       # Tier 3 — push device registration (stub)
│   ├── matchController.ts        # Tier 0 — discovery/swipe/match + Tier 2/3 icebreaker/daily picks
│   ├── proximityController.ts    # Tier 2 — crossed-paths read side
│   ├── safeDateController.ts     # Tier 2 — Safe-Date toolkit
│   ├── safetyController.ts       # Tier 1 — block/report
│   ├── trustedContactController.ts
│   └── userController.ts         # Tier 1 privacy/GDPR + Tier 2 compatibility + Tier 3 who-viewed-me
├── middlewares/
│   ├── auth.ts                   # HTTP JWT auth (requireAuth)
│   ├── errorHandler.ts           # Global error handler (reports via Logfire)
│   ├── notFound.ts               # 404 handler
│   ├── parseFormData.ts          # Multipart JSON field parser
│   └── validate.ts               # Request body validator
├── models/                       # *Store classes — the only layer that imports Prisma
│   ├── Block.ts
│   ├── Chat.ts                   # Conversation + Message DB ops
│   ├── CrossedPath.ts
│   ├── Device.ts
│   ├── Match.ts                  # Swipe + Match DB ops
│   ├── OTP.ts
│   ├── ProfileView.ts
│   ├── Report.ts
│   ├── SafeDate.ts
│   ├── TrustedContact.ts
│   └── User.ts
├── routes/
│   ├── index.ts                  # Root router — mounts every *Routes file
│   ├── authRoutes.ts
│   ├── billingRoutes.ts          # /billing/*
│   ├── boostRoutes.ts            # /boost/*
│   ├── chatRoutes.ts
│   ├── deviceRoutes.ts           # /devices
│   ├── matchRoutes.ts            # /discovery, /swipes, /matches, /likes
│   ├── proximityRoutes.ts        # /crossed-paths
│   ├── safeDateRoutes.ts         # /dates
│   ├── safetyRoutes.ts           # /blocks, /reports
│   ├── trustedContactRoutes.ts   # /trusted-contacts
│   └── userRoutes.ts             # /users/*
├── services/                     # Business logic — throws AppError, called by controllers
│   ├── authService.ts
│   ├── billingService.ts         # Stub subscriptions + isPremium() helper
│   ├── boostService.ts           # Boost activation + expiry watcher
│   ├── chatService.ts
│   ├── compatibilityService.ts   # Weighted compatibility scoring
│   ├── emailService.ts
│   ├── icebreakerService.ts      # Template-based opener generation
│   ├── matchService.ts           # Discovery/swipe/match + daily picks
│   ├── notificationService.ts    # Stub push notifications
│   ├── otpService.ts
│   ├── profileViewService.ts     # Who-viewed-me
│   ├── proximityService.ts       # Crossed-paths read side
│   ├── safeDateService.ts        # Safe-Date toolkit + overdue watcher
│   ├── safetyService.ts
│   ├── trustedContactService.ts
│   └── userService.ts
├── sockets/
│   ├── index.ts                  # Socket.io setup, personal room join
│   ├── locationStore.ts          # In-memory location map
│   ├── handlers/
│   │   ├── chatHandler.ts        # Real-time chat events (+ push notification trigger)
│   │   └── locationHandler.ts    # Real-time location + nearby + crossed paths
│   └── middleware/
│       └── authMiddleware.ts     # Socket JWT auth
├── types/
│   └── index.ts                  # All shared TypeScript interfaces
├── utils/
│   ├── ApiResponse.ts            # Standardised JSON response helpers
│   ├── distance.ts               # Haversine distance calculation
│   ├── jwt.ts                    # sign / verify helpers
│   └── zodiac.ts                 # Age + zodiac calculation
prisma/
└── schema.prisma                 # Database schema
tests/                            # Integration tests — one per tier, run against a real DB
├── matching.test.ts               # Tier 0 — npm run test:matching
├── safety.test.ts                 # Tier 1 — npm run test:safety
├── tier2.test.ts                  # Tier 2 — npm run test:tier2
└── tier3.test.ts                  # Tier 3 — npm run test:tier3
uploads/
├── photos/                       # Profile photos
└── voice/                        # Voice intro files
test-socket.html                  # Browser-based socket tester (open directly)
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL database

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Create a `.env` file in the project root (see `.env.example`):

```env
DATABASE_URL="postgresql://user:password@localhost:5432/app_db"
PORT=3000
CORS_ORIGIN=*
JWT_SECRET=your_super_secret_key
JWT_EXPIRES_IN=7d
JWT_TEMP_EXPIRES_IN=15m
NODE_ENV=development

# Email (Gmail SMTP) — OTPs, welcome emails, Safe-Date safety alerts
GMAIL_USER=you@gmail.com
GMAIL_APP_PASSWORD=your_gmail_app_password

# Observability — https://logfire.pydantic.dev
LOGFIRE_TOKEN=your_logfire_write_token
```

### 3. Set up the database

```bash
npm run db:push        # apply schema to database (this project uses db push, not migrations — see note below)
npm run db:generate    # generate Prisma client types
```

> This project applies schema changes with `prisma db push` rather than `prisma migrate dev` — there's a single baseline migration in `prisma/migrations/`, and every table added since has gone through `db push`. Do the same when adding new models.

### 4. Start the server

```bash
npm run dev     # development with auto-reload
npm run build   # compile TypeScript
npm start       # run compiled output
```

The server starts at `http://localhost:3000`.

### 5. Run the test suites

Each tier has its own integration test that seeds real throwaway users, exercises every flow against your actual database, asserts the outcomes, and cleans up after itself:

```bash
npm run test:matching   # Tier 0 — 27 assertions
npm run test:safety     # Tier 1 — 26 assertions
npm run test:tier2      # Tier 2 — 26 assertions
npm run test:tier3      # Tier 3 — 23 assertions
```

---

## Database Schema

### `users`
Full user profile. `location` is a JSON field storing `{ city, coordinates: { lat, lng } }` — coordinates are updated in real-time via the location socket and persisted with a 30-second debounce, then flushed immediately on disconnect. Also carries `subscriptionTier` (`free`/`premium`), `premiumUntil`, and `boostedUntil` for the Tier 3 monetization features.

### `otps`
Temporary OTP codes for phone verification and password reset. TTL: 10 minutes, max 5 attempts.

### `conversations`
One row per user pair. `userAId < userBId` always (canonical ordering) to guarantee uniqueness. Supports per-user soft delete — deleting a conversation only hides it for that user and re-surfaces it when a new message arrives.

### `messages`
Chat messages linked to a conversation. Soft-deleted via `deletedAt` (unsend). `readAt` is set when the recipient emits `chat:read`.

### `swipes` / `matches`
One `Swipe` row per `(swiperId, targetId)` pair (`like` / `pass` / `superlike`). A `Match` is created once both sides have liked each other, carrying the `conversationId` opened for that pair. `active: false` after an unmatch — this is also what gates `chatHandler.ts`'s `chat:send`.

### `blocks` / `reports`
`Block` excludes both users from each other's discovery, matches, and chat (checked in both directions). `Report` feeds a moderation queue (`status`: pending/reviewing/resolved/dismissed).

### `crossed_paths`
Logged whenever two users come within 500 m of each other (written by the location socket handler). Both directions are recorded. Debounced per pair to a 5-minute cooldown. Read via `GET /crossed-paths`, which dedupes per user and buckets distance to the nearest 50m for privacy.

### `trusted_contacts` / `safe_dates`
Backing for the Safe-Date toolkit. A `SafeDate` references 1+ `TrustedContact` ids, a scheduled time, and a check-in deadline. If the user doesn't check in by then, a background watcher marks it `overdue` and emails every trusted contact — the same alert fires immediately (as `sos`) if the user hits the panic button.

### `devices` / `profile_views`
`Device` stores push tokens (`ios`/`android`/`web`) for the (stub) push notification service. `ProfileView` records who viewed whom, powering the who-viewed-me feature.

---

## Stubbed Integrations

Two Tier 3 features are intentionally stubbed rather than wired to a real third-party provider, so the full domain model and gating logic can ship without requiring external credentials:

| Feature | Stub behavior | Swap point for the real thing |
|---|---|---|
| Push notifications | `notificationService.ts`'s `send()` logs the intended push (title/body/token count) instead of calling FCM | Replace `send()`'s body with a `firebase-admin` call — `registerDevice`/`notifyMatch`/`notifyMessage` and every call site stay the same |
| Billing / subscriptions | `billingService.ts`'s `subscribe()` sets `subscriptionTier`/`premiumUntil` directly via `POST /billing/subscribe` | Replace `subscribe()`'s body with Stripe checkout-session creation, and add a webhook route that calls the same `UserStore.update()` on payment success |

The Tier 2 icebreaker (`icebreakerService.ts`) is similarly template-based rather than a live Claude API call, for the same reason (no API key dependency) — the shared-attribute detection logic is real, only the final text-generation step is a template fill-in.

---

## Authentication Flow

All protected endpoints require `Authorization: Bearer <token>`.

```
1. POST /api/v1/auth/send-otp       → sends 6-digit OTP to phone
2. POST /api/v1/auth/verify-otp     → validates OTP, returns tempToken (15 min)
3. POST /api/v1/auth/register       → creates account, returns authToken + user
4. POST /api/v1/auth/login          → returns authToken + user
```

For password reset:
```
1. POST /api/v1/auth/forgot-password  → sends reset OTP to phone
2. POST /api/v1/auth/reset-password   → validates OTP, updates password
```

---

## REST API

Base URL: `http://localhost:3000/api/v1`

All responses follow this shape:
```json
{ "success": true, "message": "OK", "data": {} }
{ "success": false, "message": "Error description", "errors": [] }
```

---

### Auth

#### `POST /auth/send-otp`
```json
{ "phone": "+959123456789" }
```
Response (dev only includes otp):
```json
{ "data": { "otp": "123456" } }
```

---

#### `POST /auth/verify-otp`
```json
{ "phone": "+959123456789", "otp": "123456" }
```
Response:
```json
{ "data": { "tempToken": "<jwt>" } }
```

---

#### `POST /auth/register`
`multipart/form-data` — required because photos are uploaded.

| Field | Type | Required | Notes |
|---|---|---|---|
| `tempToken` | string | yes | from verify-otp |
| `firstName` | string | yes | |
| `dateOfBirth` | string | yes | `YYYY-MM-DD`, must be 18+ |
| `gender` | string | yes | `Male` `Female` `Non-binary` `Transgender` `Other` |
| `interestedIn` | string | yes | `Men` `Women` `Everyone` |
| `city` | string | yes | |
| `bio` | string | yes | 50–500 characters |
| `interests` | JSON array | yes | 5–15 items |
| `relationshipGoal` | string | yes | see constants |
| `password` | string | yes | min 8 characters |
| `photos` | file(s) | yes | 1–9 JPEG/PNG/WebP, max 10 MB each |
| `email` | string | no | |
| `occupation` | string | no | |
| `company` | string | no | |
| `education` | string | no | |
| `height` | number | no | cm |
| `languagesSpoken` | JSON array | no | |
| `religion` | string | no | |
| `relationshipStatus` | string | no | |
| `lifestyle` | JSON object | no | `{ smoking, drinking, workout, diet, sleepSchedule }` |
| `personality` | JSON array | no | from personality traits list |
| `prompts` | JSON array | no | max 3: `[{ question, answer }]` |
| `voiceIntro` | file | no | audio file, max 10 MB |
| `location` | JSON object | no | `{ city, coordinates: { lat, lng } }` |
| `socialLinks` | JSON object | no | `{ instagram, spotify, linkedin, website }` |
| `datePreferences` | JSON object | no | `{ preferredAgeRange, preferredDistance, interestedIn, lookingFor }` |
| `privacy` | JSON object | no | see Privacy object below |

**Privacy object defaults:**
```json
{
  "hideAge": false,
  "hideDistance": false,
  "hideOnlineStatus": false,
  "hideLastSeen": false,
  "pauseDiscovery": false,
  "disableCrossedPaths": false,
  "invisibleMode": false
}
```

Response:
```json
{ "data": { "user": { ...safeUser }, "token": "<jwt>" } }
```
`safeUser` omits `password` and `location.coordinates`.

---

#### `POST /auth/login`
```json
{ "identifier": "+959123456789", "password": "secret123" }
```
`identifier` accepts phone number or email.

Response:
```json
{ "data": { "user": { ...safeUser }, "token": "<jwt>" } }
```

---

#### `POST /auth/forgot-password`
```json
{ "phone": "+959123456789" }
```

---

#### `POST /auth/reset-password`
```json
{
  "phone": "+959123456789",
  "otp": "123456",
  "newPassword": "newSecret123",
  "confirmPassword": "newSecret123"
}
```

---

### Users

#### `GET /users/me`
Returns the authenticated user's full profile.

---

#### `PATCH /users/me/privacy`
Partial update of the 7 privacy flags: `hideAge`, `hideDistance`, `hideOnlineStatus`, `hideLastSeen`, `pauseDiscovery`, `disableCrossedPaths`, `invisibleMode`.
```json
{ "invisibleMode": true, "hideDistance": false }
```

---

#### `DELETE /users/me`
**GDPR right-to-be-forgotten.** Irreversible — wipes the user and every row referencing them (swipes, matches, blocks, reports, crossed paths, conversations, trusted contacts, safe dates, devices, profile views).

---

#### `GET /users/me/viewers`
Who viewed your profile. Must be registered before the generic `/:id` routes below to avoid a route-order collision.

Free tier response:
```json
{ "data": { "premiumRequired": true, "count": 3 } }
```
Premium tier response:
```json
{ "data": { "premiumRequired": false, "count": 3, "viewers": [ { "user": { ...safeUser }, "viewedAt": "2026-06-30T10:00:00.000Z" } ] } }
```

---

#### `GET /users/:id/compatibility`
Weighted compatibility score (0–100) against another user, across interests, personality, lifestyle, relationship goal, and favorite things. 403 if either has blocked the other.
```json
{
  "data": {
    "score": 62,
    "breakdown": { "interests": 24, "personality": 10, "lifestyle": 20, "relationshipGoal": 15, "favoriteThings": 0 },
    "sharedInterests": ["Music", "Movies"],
    "sharedPersonality": ["Calm"]
  }
}
```

---

#### `GET /users/:id`
View another user's public profile. Records a `ProfileView` (unless you're viewing your own profile), which is what powers `GET /users/me/viewers` above. 403 if either side has blocked the other. **Must stay registered last** among the `/users/*` routes since it's a generic single-segment match.

---

### Discovery & Matching

All endpoints below require `Authorization: Bearer <token>`.

#### `GET /discovery`
Scored, filtered candidate deck. Excludes yourself, anyone already swiped, and blocked pairs. Sorted nearest-first (coordinates stripped from the response).

Query params: `limit` (default 20, max 50), `offset` (default 0).

---

#### `GET /discovery/daily-picks`
A small (5), compatibility-ranked subset of the discovery pool — same exclusion rules as `/discovery`, but scored via the compatibility engine and computed live (no caching, so it reflects your latest swipes/blocks immediately).
```json
{ "data": { "picks": [ { ...safeUser, "distance": 120, "compatibilityScore": 62 } ], "count": 5 } }
```

---

#### `POST /swipes`
```json
{ "targetId": "<userId>", "action": "like" }
```
`action` ∈ `like` | `pass` | `superlike`. On a mutual like: `{ matched: true, conversationId, user }` — a push notification is also fired (stub) to both sides.

---

#### `POST /swipes/rewind`
Undoes your most recent swipe. If it had created a match, the match is deactivated too.

---

#### `GET /matches`
Mutual matches with the other person's public profile.

---

#### `DELETE /matches/:matchId`
Unmatch — deactivates the match and locks the conversation (further messaging is blocked).

---

#### `POST /matches/:matchId/icebreaker`
Template-based (not live-AI) opener suggestions from shared interests/prompts/personality/lifestyle between you and your match. 403 if the match isn't active or you're not a member of it.
```json
{ "data": { "openers": ["I saw we're both into Music — what got you started with it?", "..."], "basedOn": ["interest:Music"] } }
```

---

#### `GET /likes/received`
People who liked you but whom you haven't swiped on yet.

---

### Compatibility & Proximity

#### `GET /crossed-paths`
Recent crossed-paths, deduped to one entry per person (latest crossing), blocked users excluded, distance bucketed to the nearest 50m for privacy. Requires location-socket usage to populate (see WebSocket API below).

Query params: `limit` (default 20, max 50).
```json
{ "data": { "paths": [ { "user": { ...safeUser }, "distance": 100, "crossedAt": "..." } ], "count": 1 } }
```

---

### Trusted Contacts

Backing for the Safe-Date toolkit's safety alerts.

#### `POST /trusted-contacts`
```json
{ "name": "Mom", "phone": "+959...", "email": "mom@example.com", "relationship": "Parent" }
```
`name` and at least one of `phone`/`email` are required. Max 5 per user.

#### `GET /trusted-contacts`
List your trusted contacts.

#### `DELETE /trusted-contacts/:id`

---

### Safe-Date Toolkit

Share a date plan with your trusted contacts, check in when you're safe, or trigger an emergency alert.

#### `POST /dates`
```json
{
  "location": { "label": "Cafe Downtown", "lat": 16.8, "lng": 96.1 },
  "scheduledAt": "2026-07-01T18:00:00.000Z",
  "checkinDueAt": "2026-07-01T21:00:00.000Z",
  "trustedContactIds": ["<contactId>"],
  "withUserId": "<optional matched userId>",
  "matchId": "<optional matchId>"
}
```
Requires at least one trusted contact; `checkinDueAt` must be after `scheduledAt` and in the future.

#### `GET /dates`
List your safe dates.

#### `POST /dates/:id/checkin`
Marks the date `checked_in` — call this once you're safely done. Only the owner can check in.

#### `POST /dates/:id/sos`
Panic button — marks the date `sos` and immediately emails every trusted contact on it with your location and scheduled time.

> A background watcher (`safeDateService.startOverdueWatcher()`) sweeps every 60s and auto-triggers the same alert (as `overdue`) if you never check in by `checkinDueAt`.

---

### Chat

All chat endpoints require `Authorization: Bearer <token>`.

---

#### `POST /chats`
Start or retrieve an existing conversation with another user.
```json
{ "recipientId": "<userId>" }
```
Response:
```json
{ "data": { "conversation": { "id": "...", "userAId": "...", "userBId": "...", "lastMessage": null, "lastMessageAt": null, ... } } }
```

---

#### `GET /chats`
List all conversations for the authenticated user, sorted by most recent message.

Response:
```json
{ "data": { "conversations": [ { ...conversation }, ... ] } }
```

---

#### `GET /chats/:conversationId/messages`
Paginated message history, newest-first cursor pagination.

Query params:
- `limit` — number of messages (default: `30`, max: `100`)
- `cursor` — message `id` to paginate from (exclusive)

Response:
```json
{
  "data": {
    "messages": [ { ...message }, ... ],
    "nextCursor": "<messageId or null>"
  }
}
```
Pass `nextCursor` as `cursor` on the next request to load older messages.

---

#### `DELETE /chats/:conversationId`
Soft-delete the conversation for the authenticated user only. The other user still sees it. Re-appears for both users if a new message is sent.

---

#### `DELETE /chats/:conversationId/messages/:messageId`
Unsend a message. Only the original sender can delete. Sets `deletedAt` and `deletedBySender = true` — the message is hidden from both users.

---

### Safety

#### `POST /blocks`
```json
{ "userId": "<userId>" }
```
Blocks a user: removes both from each other's discovery, deactivates any match, and locks the conversation.

#### `GET /blocks`
List users you've blocked.

#### `DELETE /blocks/:userId`
Unblock.

---

#### `POST /reports`
```json
{ "userId": "<userId>", "reason": "harassment", "details": "Sending inappropriate messages" }
```
`reason` ∈ `spam` | `harassment` | `inappropriate_photos` | `fake_profile` | `underage` | `offline_behavior` | `scam_or_fraud` | `other`. Optional: `details`, `messageId`.

#### `GET /reports`
List reports you've filed.

---

### Billing (stub subscriptions)

No real payment processor is wired up — see [Stubbed Integrations](#stubbed-integrations).

#### `POST /billing/subscribe`
```json
{ "tier": "premium", "days": 30 }
```
`days` defaults to 30. `tier: "free"` is equivalent to cancelling.

#### `POST /billing/cancel`
Reverts to the free tier immediately.

#### `GET /billing/status`
```json
{ "data": { "tier": "premium", "premiumUntil": "2026-07-30T00:00:00.000Z", "isPremium": true } }
```

---

### Boost / Spotlight

Premium-only. Elevates you to the top of other users' discovery decks for a limited window.

#### `POST /boost/activate`
403 if you're not premium. Sets a 30-minute boost window.

#### `GET /boost/status`
```json
{ "data": { "active": true, "boostedUntil": "2026-06-30T10:30:00.000Z" } }
```

---

### Devices (stub push notifications)

No real FCM/APNs call is made yet — see [Stubbed Integrations](#stubbed-integrations). Push "sends" are triggered automatically on a new match and on a new chat message.

#### `POST /devices`
```json
{ "token": "<fcm-or-apns-token>", "platform": "android" }
```
`platform` ∈ `ios` | `android` | `web`. Re-registering the same token is idempotent (upsert).

#### `DELETE /devices/:token`

---

## WebSocket API

Connect using Socket.io with a JWT token:

```js
const socket = io('http://localhost:3000', {
  auth: { token: '<jwt>' },
  transports: ['websocket'],
});
```

On connect, the socket is automatically added to a personal room `user:<userId>` — this is how chat messages are delivered without requiring explicit room joins.

Use `test-socket.html` (open in any browser) to test all socket events interactively.

---

### Location Events

#### `location:update` (client → server)
Send the user's current GPS coordinates. Call this whenever the device location changes.

```json
{ "lat": 16.8661, "lng": 96.1951 }
```

**What the server does:**
- Updates the in-memory location store immediately
- Runs nearby-user detection (500 m radius)
- Debounces DB write to `users.location` (fires at most once every 30 s)
- On disconnect: flushes last known position to DB immediately
- On next connect: restores last saved position from DB automatically

---

#### `nearby:users` (server → client)
Emitted after every `location:update` with a list of users within 500 m.

```json
{
  "users": [
    { "id": "...", "firstName": "Aye", "age": 24, "city": "Yangon", "photos": [...], "distance": 120 }
  ],
  "count": 1,
  "updatedAt": "2026-06-30T10:00:00.000Z"
}
```
Users with `invisibleMode` or `pauseDiscovery` are excluded.

---

#### `paths:crossed` (server → client)
Emitted to both users when they come within 500 m of each other. Debounced per pair to once every 5 minutes.

```json
{
  "user": { "id": "...", "firstName": "Aye", "age": 24, "city": "Yangon", "photos": [...] },
  "distance": 87,
  "crossedAt": "2026-06-30T10:00:00.000Z"
}
```
Both users receive this event simultaneously. The crossing is also written to the `crossed_paths` table (readable via `GET /crossed-paths`).

---

### Chat Events

#### `chat:send` (client → server)
Send a message.

```json
{ "conversationId": "<id>", "content": "Hey!", "type": "text" }
```
`type` is optional, defaults to `"text"`. Other values: `"image"`, `"voice"` (include `mediaUrl` for these). A push notification is also fired (stub) to the recipient.

---

#### `chat:message` (server → client)
Delivered to **both** the recipient and the sender (for multi-device sync).

```json
{
  "message": {
    "id": "...",
    "conversationId": "...",
    "senderId": "...",
    "content": "Hey!",
    "type": "text",
    "mediaUrl": null,
    "readAt": null,
    "deletedBySender": false,
    "deletedAt": null,
    "createdAt": "2026-06-30T10:00:00.000Z"
  }
}
```

---

#### `chat:typing` (client → server)
Notify the other user that you are typing.

```json
{ "conversationId": "<id>" }
```

#### `chat:typing` (server → client)
Received by the other user.

```json
{ "conversationId": "<id>", "userId": "<id>", "firstName": "Aye" }
```

---

#### `chat:typing:stop` (client → server)
```json
{ "conversationId": "<id>" }
```

#### `chat:typing:stop` (server → client)
```json
{ "conversationId": "<id>", "userId": "<id>" }
```

---

#### `chat:read` (client → server)
Mark all unread messages in a conversation as read.

```json
{ "conversationId": "<id>" }
```

#### `chat:read` (server → client)
Delivered to the **other** user (the original message sender) as a read receipt.

```json
{ "conversationId": "<id>", "readAt": "2026-06-30T10:00:05.000Z" }
```

---

#### `chat:delete` (client → server)
Unsend a message you sent.

```json
{ "conversationId": "<id>", "messageId": "<id>" }
```

#### `chat:deleted` (server → client)
Delivered to **both** users.

```json
{ "conversationId": "<id>", "messageId": "<id>" }
```

---

#### `chat:error` (server → client)
Emitted when a socket chat operation fails.

```json
{ "event": "chat:send", "message": "Conversation not found" }
```

---

## File Uploads

Photos and voice intros are served statically from `/uploads`:

```
GET http://localhost:3000/uploads/photos/<filename>
GET http://localhost:3000/uploads/voice/<filename>
```

Supported formats:
- **Photos**: JPEG, PNG, WebP — max 10 MB each, up to 9 per user
- **Voice intro**: MP3, WAV, OGG, AAC, WebM, MP4 audio — max 10 MB

---

## NPM Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start with nodemon (auto-reload on change) |
| `npm run build` | Compile TypeScript + regenerate Prisma client |
| `npm start` | Run compiled `dist/server.js` |
| `npm run db:push` | Apply schema changes to the database (the convention used in this project) |
| `npm run db:generate` | Regenerate Prisma client types |
| `npm run db:migrate` | Create and apply a new named migration (`migrate dev` — interactive, not used day-to-day here) |
| `npm run db:studio` | Open Prisma Studio (database GUI) |
| `npm run test:matching` | Tier 0 integration test |
| `npm run test:safety` | Tier 1 integration test |
| `npm run test:tier2` | Tier 2 integration test |
| `npm run test:tier3` | Tier 3 integration test |

---

## Constants Reference

| Constant | Value | Description |
|---|---|---|
| `MIN_AGE` | 18 | Minimum registration age |
| `MIN_PHOTOS` | 1 | Required photos at registration |
| `MAX_PHOTOS` | 9 | Maximum profile photos |
| `BIO_MIN` | 50 | Minimum bio length |
| `BIO_MAX` | 500 | Maximum bio length |
| `MIN_INTERESTS` | 5 | Minimum interests required |
| `MAX_INTERESTS` | 15 | Maximum interests allowed |
| `MAX_PROMPTS` | 3 | Maximum profile prompts |
| `OTP_TTL_MS` | 600000 | OTP validity: 10 minutes |
| `OTP_MAX_ATTEMPTS` | 5 | Max OTP verification attempts |
| `NEARBY_RADIUS_M` | 500 | Nearby detection radius in metres |
| `CROSSING_COOLDOWN_MS` | 300000 | Min time between crossed-paths notifications per pair (5 min) |
| `LOCATION_PERSIST_MS` | 30000 | Location DB write debounce (30 s) |
| `CROSSED_PATH_DISTANCE_BUCKET_M` | 50 | Crossed-path distances are rounded to this, for privacy |
| `COMPATIBILITY_WEIGHTS` | interests 30 / personality 20 / lifestyle 20 / relationshipGoal 15 / favoriteThings 15 | Compatibility scoring weights (sum to 100) |
| `MAX_TRUSTED_CONTACTS` | 5 | Max trusted contacts per user |
| `SAFE_DATE_OVERDUE_SWEEP_MS` | 60000 | How often the Safe-Date overdue watcher runs |
| `DEFAULT_PREMIUM_DURATION_DAYS` | 30 | Default length of a stub `POST /billing/subscribe` call |
| `BOOST_DURATION_MS` | 1800000 | Boost window length (30 min) |
| `BOOST_SWEEP_MS` | 60000 | How often the boost-expiry watcher runs |
| `DAILY_PICKS_COUNT` | 5 | Number of daily curated picks returned |
| `DAILY_PICKS_POOL_SIZE` | 50 | Candidate pool size scored before taking the top N |



docker build -t us-central1-docker.pkg.dev/phyoai/application-backend/backend:latest .

docker push us-central1-docker.pkg.dev/phyoai/application-backend/backend:latest