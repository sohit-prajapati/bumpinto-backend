# ðŸ“š Dating App Backend API & WebSocket Documentation

Here is a comprehensive documentation of all the APIs and WebSockets present in the dating app backend. It is broken down by categories, detailing their functions and why they are necessary for the app's ecosystem.

---

## 1. Authentication (REST)
*Base path: `/api/v1/auth`*

- **`POST /send-otp`**
  - **Function:** Sends a 6-digit One-Time Password to a user's phone or email.
  - **Why needed:** Essential for passwordless authentication and secure user verification, ensuring phone numbers and emails are valid.
- **`POST /verify-otp`**
  - **Function:** Verifies the OTP and returns a short-lived temporary token.
  - **Why needed:** Proves the user owns the contact method before allowing them to register or reset their password.
- **`POST /register`**
  - **Function:** Creates a new user profile using `multipart/form-data` (accepts strings, JSON objects for lifestyle/location, and file uploads for photos/voice intros).
  - **Why needed:** The core onboarding step. Collects the rich data (bio, interests, location, images) necessary for the matching engine to work.
- **`POST /login`**
  - **Function:** Authenticates returning users via identifier (phone/email) and password.
- **`POST /forgot-password`** & **`POST /reset-password`**
  - **Function:** Triggers an OTP and allows the user to set a new password.
  - **Why needed:** Account recovery mechanism.

## 2. User Profile Management (REST)
*Base path: `/api/v1/users`*

- **`GET /me`**
  - **Function:** Retrieves the authenticated user's full profile.
  - **Why needed:** Populates the "My Profile" tab in the app.
- **`PATCH /me/privacy`**
  - **Function:** Updates granular privacy toggles (e.g., `invisibleMode`, `hideDistance`, `pauseDiscovery`).
  - **Why needed:** Gives users control over their visibility and safetyâ€”vital for trust in modern dating apps.
- **`DELETE /me`**
  - **Function:** Deletes the user account and cascades deletions to all their swipes, matches, messages, and uploaded media.
  - **Why needed:** Required for GDPR/CCPA compliance and user autonomy.
- **`GET /me/viewers`**
  - **Function:** Returns a list of users who viewed the authenticated user's profile.
  - **Why needed:** A major driver for Premium subscriptions ("See who viewed you").
- **`GET /:targetId`**
  - **Function:** Fetches another user's public profile and secretly logs a "profile view" event.
- **`GET /:targetId/compatibility`**
  - **Function:** Calculates a weighted compatibility score (0-100) based on shared interests, lifestyle, and relationship goals.
  - **Why needed:** Helps users gauge how well they match with someone before swiping or messaging.

## 3. Discovery & Matching (REST)
*Base paths: `/api/v1/discovery`, `/api/v1/swipes`, `/api/v1/matches`, `/api/v1/likes`*

- **`GET /discovery`**
  - **Function:** Returns a paginated, scored candidate deck of nearby users, sorted by relevance/distance.
  - **Why needed:** The core engine of the appâ€”feeds the "Swipe" screen.
- **`GET /discovery/daily-picks`**
  - **Function:** Returns a small, live-computed subset of highly compatible profiles.
  - **Why needed:** Drives daily retention by offering curated, high-quality matches every 24 hours.
- **`POST /swipes`**
  - **Function:** Records a `like`, `pass`, or `superlike`. If a mutual like occurs, returns `matched: true` and a conversation ID.
  - **Why needed:** The fundamental interaction mechanic of the app.
- **`POST /swipes/rewind`**
  - **Function:** Undoes the user's most recent swipe.
  - **Why needed:** A premium feature that forgives accidental left-swipes.
- **`GET /matches`**
  - **Function:** Lists all active, mutual matches for the user.
  - **Why needed:** Populates the user's match queue to start conversations.
- **`DELETE /matches/:matchId`**
  - **Function:** Deactivates a match and locks the associated chat.
  - **Why needed:** Allows users to cut ties if the conversation goes sour.
- **`GET /likes/received`**
  - **Function:** Lists users who liked the current user (but haven't been swiped on yet).
  - **Why needed:** Another major premium monetization feature ("See who likes you").
- **`POST /matches/:matchId/icebreaker`**
  - **Function:** Generates personalized conversation openers based on shared interests.
  - **Why needed:** Reduces the friction of sending the first message (the "blank canvas" problem).

## 4. Proximity & Serendipity (REST)
*Base path: `/api/v1/crossed-paths`*

- **`GET /crossed-paths`**
  - **Function:** Returns a list of users you have physically crossed paths with recently (bucketed to the nearest 50m to protect exact locations).
  - **Why needed:** Creates a "missed connections" experience, bridging real-world proximity with digital matching.

## 5. Trusted Contacts & Safe-Date Toolkit (REST)
*Base paths: `/api/v1/trusted-contacts`, `/api/v1/dates`*

- **`POST`, `GET`, `DELETE /trusted-contacts`**
  - **Function:** Manages a list of friends/family (up to 5) with their names, emails, and phone numbers.
  - **Why needed:** The prerequisite for the Safe-Date system. Loops in people the user trusts in the real world.
- **`POST /dates`**
  - **Function:** Schedules a "Safe Date" by providing the venue, time, check-in deadline, and which trusted contacts to notify.
  - **Why needed:** Solves the core safety anxiety of meeting strangers from the internet by leaving a digital paper trail.
- **`GET /dates`**
  - **Function:** Lists upcoming and active dates.
- **`POST /dates/:dateId/checkin`**
  - **Function:** Allows the user to confirm they are safe during the date.
  - **Why needed:** If they fail to hit this endpoint before the deadline, the system automatically alerts their trusted contacts.
- **`POST /dates/:dateId/sos`**
  - **Function:** Panic button that immediately triggers an emergency alert to all attached trusted contacts.

## 6. Chat & Messaging (REST)
*Base path: `/api/v1/chats`*

- **`POST /chats`**
  - **Function:** Initiates or fetches the conversation wrapper for a specific match.
- **`GET /chats`**
  - **Function:** Lists all active conversations (the "Inbox").
- **`GET /chats/:conversationId/messages`**
  - **Function:** Fetches cursor-paginated chat history (loads older messages).
  - **Why needed:** Handles offline message retrieval and historical scrolling.
- **`DELETE /chats/:conversationId`**
  - **Function:** Deletes the conversation history entirely.
- **`DELETE /chats/:conversationId/messages/:messageId`**
  - **Function:** Unsends a specific message.

## 7. Safety, Blocking & Reporting (REST)
*Base paths: `/api/v1/blocks`, `/api/v1/reports`*

- **`POST /blocks` & `DELETE /blocks/:targetId`**
  - **Function:** Blocks or unblocks a user. Blocking immediately breaks any match, hides the users from each other's discovery, and locks chat.
  - **Why needed:** Fundamental tool for user safety and boundary setting.
- **`GET /blocks`**
  - **Function:** Lists whom you've blocked.
- **`POST /reports` & `GET /reports`**
  - **Function:** Submits and views moderation reports (spam, harassment, underage, fake profile).
  - **Why needed:** Allows admins to ban malicious actors and keep the community safe.

## 8. Billing & Boost (REST)
*Base paths: `/api/v1/billing`, `/api/v1/boost`*

- **`POST /billing/subscribe` & `POST /billing/cancel`**
  - **Function:** Upgrades the user to premium or cancels their subscription.
- **`GET /billing/status`**
  - **Function:** Returns current subscription tier.
- **`POST /boost/activate`**
  - **Function:** Starts a 30-minute spotlight window, prioritizing the user's profile in other users' discovery decks.
  - **Why needed:** High-value consumable premium feature designed for instant gratification (more matches quickly).
- **`GET /boost/status`**
  - **Function:** Checks the remaining time on an active boost.

## 9. Devices & Push Notifications (REST)
*Base path: `/api/v1/devices`*

- **`POST /devices` & `DELETE /devices/:deviceToken`**
  - **Function:** Registers or unregisters a device token (iOS/Android/Web).
  - **Why needed:** Connects the backend to Firebase (FCM) or APNs so the app can wake up the phone when the user receives a new match, message, or SOS alert.

---

## 10. WebSockets (Real-Time Events via Socket.IO)
*Socket connections are authenticated via JWT in the handshake. Every user automatically joins a private room (`user:<userId>`) to receive targeted events.*

### A. Location Events (`locationHandler.ts`)
- **`emit location:update` -> `{ lat, lng }`**
  - **Function:** The client sends GPS updates.
  - **Why needed:** Updates the backend on the user's movement. It's debounced and written to the database to track proximity.
- **`on nearby:users`**
  - **Function:** The server pushes a list of nearby users.
  - **Why needed:** Real-time discovery radar map functionality.
- **`on paths:crossed`**
  - **Function:** Server emits this to both users when they walk within 500 meters of each other.
  - **Why needed:** Triggers the serendipitous "Crossed Paths" feature live while users are out in the real world.

### B. Chat Events (`chatHandler.ts`)
*(All chat events are strictly gated to ensure users can only interact if an active match exists).*
- **`emit chat:send` & `on chat:message`**
  - **Function:** Client emits text/image/voice payloads. The server processes it, saves it to the DB, and emits `chat:message` to both the sender and recipient.
  - **Why needed:** Instant, live messaging without needing to pull-to-refresh.
- **`emit chat:typing` & `on chat:typing`** / **`emit chat:typing:stop` & `on chat:typing:stop`**
  - **Function:** Broadcasts typing indicators.
  - **Why needed:** Enhances UX by letting users know the other person is actively responding.
- **`emit chat:read` & `on chat:read`**
  - **Function:** Client emits this when they open the chat screen. The server marks unread messages in the DB and emits the read receipt to the sender.
  - **Why needed:** Gives users "Seen" confirmations.
- **`emit chat:delete` & `on chat:deleted`**
  - **Function:** Triggers real-time unsend functionality across both devices.
- **`on chat:error`**
  - **Function:** Receives instant feedback if a socket action fails (e.g., "You can only message your matches").

---

## âš ï¸  Not Completed / Stubbed APIs

The following APIs and features are currently "stubbed". This means their internal domain model and gating logic are fully built into the database/application layer, but the *external provider call* is currently just logged or mocked rather than making a live production integration.

1. **Billing APIs (`/api/v1/billing/subscribe`, `/api/v1/billing/cancel`)**
   - **Status:** **Stubbed**.
   - **Reason:** There is no real payment processor (like Stripe or Apple/Google in-app purchases) wired up yet. Calling the `/subscribe` endpoint simply updates the user's database record to the premium tier directly, instead of verifying a checkout session or webhook.

2. **Devices & Push Notifications (`/api/v1/devices`)**
   - **Status:** **Stubbed**.
   - **Reason:** The backend registers the device tokens, but no real call is made to Firebase Cloud Messaging (FCM) or Apple Push Notification service (APNs). Push "sends" are internally triggered automatically on new matches and chat messages, but they just silently log the intent rather than sending a live push.

3. **Generate Icebreaker (`/api/v1/matches/:matchId/icebreaker`)**
   - **Status:** **Template-based (Mocked AI)**.
   - **Reason:** While the shared attribute detection logic (finding common interests/lifestyle) is fully implemented, the final icebreaker text generation uses pre-written string templates instead of a live generative AI call (e.g., to the Claude/OpenAI API) to avoid external API key dependencies in this environment.