# 💘 Client App Plan — Premium Dating App (React Native + Expo)

Working title: **BumpInto** (placeholder — swap the name, keep the system).
Targets: **iOS + Android**, single Expo codebase, TypeScript.
This plan maps 1:1 to the completed backend (`API_DOCUMENTATION.md`). Every screen lists the endpoints/sockets it consumes.

---

## 1. Product Vision & Design Principles

**Positioning:** A premium, safety-first dating app. The three differentiators the backend gives us — and the UI must make heroes of — are:

1. **Safety as a feature, not a settings page** — Safe-Date toolkit, trusted contacts, SOS.
2. **Serendipity** — Crossed Paths (real-world proximity) and Daily Picks.
3. **Depth over volume** — compatibility scores, prompts, voice intros, icebreakers.

**Design principles (apply to every screen):**

| Principle | What it means in practice |
|---|---|
| Warm, not loud | Rich rose/ember tones on calm neutrals. No neon, no hot-pink noise. |
| Editorial romance | Serif type for emotional moments (names, "It's a Match"), clean sans for utility UI. |
| One hero per screen | Single primary CTA per screen; everything else is visually subordinate. |
| Motion = meaning | Springs and shared-element transitions that explain where things came from. Never decorative-only. |
| Safety is always one tap away | During an active date, SOS is persistently reachable. |
| Premium is felt, not begged | Paywalls are elegant previews (blurred likes grid), never nagging modals. |

---

## 2. Design Language

### 2.1 Color System

All colors are **semantic tokens** — components never use raw hex. Light and dark are designed together (dark is a plum-black, *not* inverted gray).

#### Brand

| Token | Hex | Usage |
|---|---|---|
| `brand.500` "Ember Rose" | `#E0355F` | Primary fills, active states, like button (white bold text on it) |
| `brand.600` | `#C22050` | Pressed state; brand-colored *text/icons on light bg* (meets 4.5:1) |
| `brand.400` | `#F0577B` | Brand-colored text/icons on dark bg |
| `brand.100` | `#FBE4EA` | Tonal chips, selected-state backgrounds (light) |
| `brand.gradient` "Sunset Ember" | `#FF7A59 → #E0355F` (135°) | Primary CTAs, match moments, brand hero surfaces, boost |
| `accent.500` "Dusk Violet" | `#7C5CFF` (light) / `#9D85FF` (dark) | Compatibility, icebreaker/AI moments, superlike |
| `gold.500` "Champagne" | `#C9963C`; gradient `#E8C878 → #B47E24` | Premium badges, paywall accents, "viewed you" |

#### Neutrals — Light theme ("Porcelain")

| Token | Hex |
|---|---|
| `bg` | `#FAF7F4` (warm porcelain — never pure white page bg) |
| `surface` (cards) | `#FFFFFF` |
| `surfaceAlt` | `#F3EEE9` |
| `border` | `#EBE4DD` |
| `text.primary` | `#1D1826` |
| `text.secondary` | `#6F6779` |
| `text.tertiary` | `#9C94A6` (placeholders, timestamps only — never body) |

#### Neutrals — Dark theme ("Midnight Plum")

| Token | Hex |
|---|---|
| `bg` | `#131018` |
| `surface` | `#1C1824` |
| `surfaceElevated` (sheets, modals) | `#262130` |
| `border` | `#322C3E` |
| `text.primary` | `#F4F1F7` |
| `text.secondary` | `#ABA3B8` |
| `text.tertiary` | `#7A7288` |

#### Semantic

| Token | Light | Dark | Usage |
|---|---|---|---|
| `success` | `#2E9E6B` | `#4CC38A` | Check-in confirmed, verified badge, online dot |
| `warning` | `#B97D10` | `#F2B33D` | Check-in deadline approaching |
| `danger` | `#D93036` | `#F26669` | Destructive actions, pass/nope, errors |
| `sos` | `#E5484D` | `#E5484D` | SOS button only — reserved, always paired with label + icon |
| `info` | `#3A76D2` | `#6FA8FF` | Informational banners |

**Rules:** theme follows system by default (dating apps live at night — dark must be first-class). Every fg/bg pair ships verified ≥4.5:1 (body) / ≥3:1 (large text, icons). Never convey state by color alone (pair with icon/label). Scrims behind modals: 50% black.

### 2.2 Typography

Two families, both on Google Fonts via `@expo-google-fonts/*`:

- **Fraunces** (soft editorial serif) — *emotional* type only: person names on cards, "It's a Match", screen heroes, compatibility headline, paywall headline. This is the "premium" signature.
- **Plus Jakarta Sans** (geometric humanist sans) — everything else: UI, body, buttons, labels.

| Style | Font / Weight | Size / Line | Usage |
|---|---|---|---|
| `display` | Fraunces SemiBold | 36 / 42 | "It's a Match", onboarding heroes |
| `title-serif` | Fraunces SemiBold | 26 / 32 | Name + age on profile cards |
| `heading` | Jakarta Bold | 22 / 28 | Screen titles |
| `title` | Jakarta SemiBold | 18 / 24 | Card titles, section headers |
| `body-lg` | Jakarta Regular | 17 / 26 | Bios, prompts, chat |
| `body` | Jakarta Regular | 15 / 22 | Default UI text |
| `label` | Jakarta SemiBold | 14 / 20 | Buttons, chips, tabs |
| `caption` | Jakarta Regular | 13 / 18 | Timestamps, helper text |
| `overline` | Jakarta Medium | 11 / 14, +0.6 tracking, uppercase | "DAILY PICKS", "2.1 KM AWAY" |

**Rules:** support Dynamic Type / font scaling without truncating bios (wrap, don't ellipsize). Tabular figures (`fontVariant: ['tabular-nums']`) for OTP timers, countdowns, compatibility %.

### 2.3 Spacing, Radius, Elevation

- **Spacing:** 4pt scale — `4, 8, 12, 16, 20, 24, 32, 40, 48, 64`. Screen gutter: 20 (phones), 32+ (tablets/landscape).
- **Radius:** `sm 10` (chips/inputs) · `md 16` (list cards) · `lg 24` (sheets, profile sections) · `xl 28` (swipe cards) · `pill 999` (buttons, badges).
- **Elevation:** light mode = soft ambient shadows (y2 blur12 @6%, y8 blur24 @10%); dark mode = **surface tint + 1px border**, not shadows. One consistent scale — no ad-hoc shadow values.
- **Buttons:** primary = 52pt pill, Sunset Ember gradient, white label; secondary = tonal (`brand.100` / dark `brand` @12%); tertiary = text button. Press feedback: scale 0.97 + opacity within 100ms.

### 2.4 Iconography & Imagery

- **One icon family: Lucide** (`lucide-react-native`), 24pt grid, 1.8 stroke. Filled heart/star variants for active states from the same set. **No emoji as icons, ever.**
- Photos are the product: full-bleed on cards with a bottom gradient scrim (`transparent → rgba(0,0,0,0.55)`) so overlaid text always passes contrast.
- `expo-image` everywhere with **blurhash placeholders** (no layout shift, premium perceived load).
- Verified badge: `success`-colored seal icon + "Verified" label on profile.

### 2.5 Motion & Haptics

Global motion tokens (Reanimated springs): `swift` (micro, 150–200ms equiv), `gentle` (sheets/screens, 250–350ms), `bouncy` (celebrations). Exits ~65% of enter duration. Respect `Reduce Motion` — swap springs for fades.

| Moment | Motion + Haptic |
|---|---|
| Swipe deck | Card tracks finger, rotates ±8°; LIKE/NOPE stamps fade in with drag progress; next card scales 0.95→1. Release past threshold flings with velocity. `impactLight` on threshold cross. |
| It's a Match | Both avatars spring in, Sunset Ember radial glow, particle burst. `notificationSuccess` haptic. Interruptible — tap anywhere to skip. |
| Superlike | Violet beam sweep on card. `impactMedium`. |
| New message | Bubble slides up 12px + fade; typing dots pulse. |
| Boost active | Subtle animated gradient ring around avatar; countdown with tabular nums. |
| SOS | 3-second press-and-hold with filling ring (prevents accidents) → `notificationError` haptic → full-screen confirmation. |
| Tab switching | Crossfade + 8px rise; icon does a tiny spring pop. |
| Match → Chat | Shared-element: avatar flies from match modal into chat header. |

Skeleton shimmer (not spinners) for any load >300ms: card deck, inbox, likes grid.

---

## 3. Tech Stack

| Concern | Choice | Why |
|---|---|---|
| Framework | **Expo SDK (latest) + TypeScript** | Managed workflow, EAS builds for both stores |
| Navigation | **expo-router** | File-based, typed routes, deep linking out of the box (needed for push → chat/date screens) |
| Server state | **TanStack Query** | Caching, optimistic updates (swipes!), pull-to-refresh, pagination |
| Client state | **Zustand** | Auth session, active boost, socket status, theme |
| Realtime | **socket.io-client** | Matches backend Socket.IO (`chat:*`, `location:*`, `paths:crossed`) |
| Styling | **Typed design tokens + StyleSheet** (`src/theme/tokens.ts` + `useTheme()`) | Tokens as single source of truth. *(Changed from NativeWind: Expo SDK 57 / RN 0.86 shipped ahead of NativeWind support at build time — zero-dependency theming was the safe call.)* |
| Animation | **react-native-reanimated + gesture-handler** | 60fps swipe deck on UI thread |
| Lists | **@shopify/flash-list** | Inbox, likes grid, viewers (virtualized) |
| Images | **expo-image** | Caching + blurhash |
| Forms | **Controlled inputs + zustand draft store** (zod installed for later schemas) | Wizard steps are separate screens — a draft store beats cross-screen form context. *(Changed from react-hook-form.)* |
| Auth storage | **expo-secure-store** | JWT + refresh token |
| Location | **expo-location** | Foreground for discovery; "always" (opt-in) for Crossed Paths |
| Maps | **react-native-maps** | Crossed-paths moment view (50m-bucketed, never exact) |
| Media | **expo-image-picker**, **expo-audio** | Photo upload, voice intro + voice messages |
| Push | **expo-notifications** | Token → `POST /devices`; deep-link taps to chat/match/date |
| Haptics | **expo-haptics** | Per motion table above |
| Payments (later) | **RevenueCat** behind an adapter | Backend billing is stubbed — ship a `BillingAdapter` interface now, wire IAP later |

### Project structure

```
app/                        # expo-router routes
  (auth)/                   # welcome, login, otp, register wizard
  (tabs)/
    discover/               # deck, filters, profile/[id], compatibility
    pulse/                  # crossed paths + nearby radar
    likes/                  # received likes, daily picks
    chat/                   # inbox, [conversationId], safe-date planner
    profile/                # me, edit, settings, safety, premium
  match-celebration.tsx     # transparent modal route
  paywall.tsx
src/
  api/          # typed client per backend domain (auth, users, discovery, chats…)
  sockets/      # SocketProvider, chat + location event hooks
  components/   # ui/ (Button, Card, Chip, Sheet…), feature components
  hooks/        # useSwipeDeck, useConversation, useBoostTimer…
  stores/       # authStore, themeStore, socketStore
  theme/        # tokens.ts (colors, type, spacing, motion)
  utils/
```

---

## 4. Navigation & Information Architecture

**Bottom tab bar — 5 tabs** (icons + labels, badge dots, ≤5 per Material/HIG):

| Tab | Icon (Lucide) | Content |
|---|---|---|
| **Discover** | `flame` | Swipe deck (home) |
| **Pulse** | `radar` | Crossed Paths + nearby |
| **Likes** | `heart` | Received likes + Daily Picks (badge = new count) |
| **Chat** | `message-circle` | Inbox (badge = unread) |
| **Profile** | avatar thumbnail | Me, safety center, settings, premium |

- Active tab: `brand.600`/`brand.400` icon + label + small dot indicator. Inactive: `text.tertiary`.
- **Persistent Safe-Date banner:** while a date is active, a slim pinned banner ("On a date — check in by 9:30 PM · SOS") floats above the tab bar on *every* tab.
- Deep links: `ember://chat/:id`, `ember://match/:id`, `ember://date/:id`, `ember://profile/:id` — every push notification lands on the right screen.
- Back behavior: predictable, state-preserving (scroll position, filters); iOS swipe-back and Android predictive back never blocked.

---

## 5. Screen-by-Screen Specification

### Flow A — Onboarding & Auth
*(`/auth/send-otp`, `/verify-otp`, `/register`, `/login`, `/forgot-password`, `/reset-password`)*

1. **Splash → Welcome** — Full-bleed lifestyle photo with plum scrim, Fraunces headline ("Meet someone worth meeting."), Sunset Ember CTA "Get started", text button "I have an account".
2. **Phone/Email entry** — Single input, semantic keyboard (`tel`/`email`), country picker. → `POST /send-otp`.
3. **OTP verify** — 6 individual digit boxes, auto-advance, auto-read SMS (Android), tabular-num resend countdown. Error shakes + inline message. → `POST /verify-otp`.
4. **Registration wizard** (~9 steps, one question per screen, progress bar, back always allowed, answers autosaved to draft store):
   1. Name + date of birth (wheel picker; age gate 18+)
   2. Gender + interested in
   3. Photos — 2×3 drag-to-reorder grid (min 2, max 6), upload progress rings, main-photo crown badge
   4. Bio + prompts (pick 3 prompt cards, editorial serif prompt titles)
   5. Interests — chip cloud, multi-select, selected = tonal brand chips
   6. Lifestyle + basics (height, education, religion, languages… progressive disclosure, all skippable)
   7. Relationship goal — single-select illustrated cards ("Long-term", "Something casual"…)
   8. **Voice intro** (optional, premium-feeling) — big record button, live waveform, 30s cap, playback/re-record
   9. Location + notifications permission primers (explain *why* before the OS prompt)
   Final: `POST /register` (multipart) → confetti-free, classy "Welcome, {name}" transition into Discover.
5. **Login / Forgot password** — password with show/hide toggle, autofill (`textContentType`), OTP reset flow reusing screens 2–3.

### Flow B — Discover (Swipe Deck)
*(`GET /discovery`, `POST /swipes`, `POST /swipes/rewind`, `GET /users/:id`, `GET /users/:id/compatibility`, boost status)*

- **Deck screen:** one dominant card (radius 28, full-bleed photo, bottom scrim). Overlaid: `title-serif` name + age, verified seal, `overline` distance ("2.1 KM AWAY"), 2 shared-interest chips, **compatibility ring** (violet, % in tabular nums). Photo dots at top; tap left/right edges to page photos.
- **Action row** (floating above safe area): Rewind (small, gold — premium), **Pass** (danger outline), **Superlike** (violet), **Like** (large, Sunset Ember gradient). All ≥44pt with press scale feedback.
- **Optimistic swipes:** card flies immediately; `POST /swipes` in background; on `matched: true` → Match Celebration modal.
- **Profile detail** (swipe up or tap): shared-element expansion into scrollable full profile — photo carousel, voice intro player (waveform + play), bio, prompt cards, lifestyle grid, "Compatibility 87%" section linking to breakdown (`/compatibility`: shared interests, lifestyle alignment, goal match as horizontal meters). Sticky bottom like/pass bar. Overflow menu: Share, **Report**, **Block**.
- **Match Celebration** (transparent modal): both avatars spring together, "It's a Match" in Fraunces display, two CTAs — "Say hello" (primary, opens chat with **icebreaker suggestions sheet** pre-loaded from `POST /matches/:id/icebreaker`) and "Keep swiping" (text).
- **Filters sheet:** distance slider, age range, goal — applied as query params, chip summary shown under header.
- **Empty deck state:** illustrated, warm copy + two actions: "Widen filters" and **"Boost me"** (gold).
- **Boost:** modal explains 30-min spotlight → `POST /boost/activate`; while active, animated gradient ring on your avatar in the header + countdown chip (`GET /boost/status`).

### Flow C — Pulse (Crossed Paths + Nearby)
*(`GET /crossed-paths`, sockets `location:update`, `nearby:users`, `paths:crossed`)*

- **Crossed Paths list:** timeline cards — photo, name, "You crossed paths near **Connaught Place** · 3× this week", time-ago. Tap → moment detail with a soft-focus map circle (50m bucket — copy explicitly says "approximate area" for trust) + profile preview + like/pass actions.
- **Live radar header:** while app is foreground, socket streams `nearby:users` into a subtle avatar-orbit radar visual (no exact positions — ambient, not surveillance).
- **`paths:crossed` real-time event** → in-app toast "You just crossed paths with Maya ✦" (tappable).
- **Privacy-first onboarding for this tab:** first visit explains the 50m bucketing + links to `invisibleMode` toggle. Empty state when location is off: friendly primer + enable button.

### Flow D — Likes & Daily Picks
*(`GET /likes/received`, `GET /discovery/daily-picks`)*

- Segmented control: **Likes you** · **Daily Picks**.
- **Likes you (free tier):** 2-col grid of **blurred** photo cards with a gold lock badge — count is real ("12 people like you"). Tap → **Paywall**. Premium: unblurred; tap → profile detail → like back = instant match.
- **Daily Picks:** "Today's Picks" with `overline` date, 3–5 large curated cards with compatibility rings, refresh countdown to midnight. Scarcity = retention.

### Flow E — Chat
*(REST `/chats*`, sockets `chat:send/message/typing/read/delete/error`)*

- **Inbox:** "New matches" horizontal avatar row (unmessaged matches, gradient ring) on top; below, FlashList conversations — avatar, name, message preview (italic "Voice message" / "Photo" for media), timestamp, unread `brand.500` badge, delivered/read ticks. Swipe actions: delete conversation, unmatch. Skeleton shimmer on load.
- **Conversation:**
  - Header: avatar + name (shared element from inbox/match), presence dot, overflow → View profile, **Plan a date**, Unmatch, Block, Report.
  - Bubbles: mine = Sunset Ember gradient (white text), theirs = `surfaceAlt`/`surfaceElevated`; radius 20 with 6pt tail corner; grouped by sender within 5 min; date separators as `overline`.
  - Composer: pill input, camera/photo, mic (hold-to-record voice with slide-to-cancel + waveform).
  - Realtime: typing dots (`chat:typing`), read receipts (`chat:read` on open), long-press → Unsend (`chat:delete`, "Message unsent" ghost bubble), copy.
  - **Icebreaker FAB** on empty conversations: violet `sparkles` chip "Break the ice" → sheet with 3 generated openers, tap inserts into composer.
  - Cursor pagination upward with content-preserving scroll; offline queue with "sending…" state and retry on `chat:error`.

### Flow F — Safe-Date Toolkit ⭐ (signature)
*(`/trusted-contacts*`, `/dates*`, check-in, SOS)*

- **Safety Center** (from Profile, calm `info`-toned design, no fear-mongering): Trusted Contacts, My Dates, Blocked users, Reports, safety tips.
- **Trusted Contacts:** up to 5 cards (name/relation/phone/email), add via contact picker or manual, empty state explains the loop ("They're only contacted if you don't check in — or if you press SOS").
- **Plan a Date** (launched from chat overflow or Safety Center): 3-step sheet — ① who (auto-filled from match) + venue (place autocomplete) ② date/time + **check-in deadline** ③ pick trusted contacts to notify → summary card → `POST /dates`.
- **Active date mode:** the persistent banner (see §4) + Date Detail screen: venue, countdown to check-in deadline (turns `warning` at T-15min, local push reminder), big **"I'm safe — check in"** success-green button (`POST /checkin` → confetti-light confirmation), and **SOS** — `sos` red, press-and-hold 3s with filling ring → `POST /sos` → full-screen "Your contacts have been alerted" with call-911 shortcut. SOS is deliberately un-missable and deliberately hard to fire accidentally.
- **Report flow** (from any profile/chat): category cards (spam, harassment, underage, fake) → optional detail + screenshot → confirmation "Thanks for keeping Ember safe" + immediate option to block. **Block** always double-confirms and explains consequences (match broken, hidden both ways, chat locked).

### Flow G — Profile, Premium & Settings
*(`GET /users/me`, `PATCH /me/privacy`, `DELETE /me`, `GET /me/viewers`, billing, devices)*

- **My Profile:** hero card preview ("how others see you") with profile-completeness ring + "Add a voice intro" style nudges; Edit mode mirrors registration steps (photo manager grid, prompts editor, voice re-record).
- **Viewers (premium):** "Viewed you" list — free tier sees count + gold-blurred rows → paywall; premium sees full list with view time.
- **Privacy settings:** grouped toggles with plain-language explanations — Invisible mode, Hide distance, Pause discovery (each `PATCH /me/privacy`, optimistic with rollback toast).
- **Paywall** (single, reused everywhere; gold-on-plum, restrained): Fraunces headline "See everyone who likes you", benefit list with Lucide checks (See likes · Viewers · Rewind · Monthly boost), plan cards (1/3/12 months, "most popular" badge), Sunset Ember CTA → `POST /billing/subscribe` (via `BillingAdapter`), restore purchases, subtle "maybe later" text. Status chip from `GET /billing/status` on Profile ("Premium until Aug 12").
- **Settings:** account, notifications (per-type toggles), theme (System/Light/Dark), blocked list, legal, logout, and **Delete account** — spatially isolated at bottom, `danger` text, type-DELETE confirmation → `DELETE /users/me`.
- **Device registration:** silent — on login + permission grant, `POST /devices`; on logout, `DELETE /devices/:token`.

### System states (every screen)

- **Loading:** skeleton shimmer matching final layout (no CLS).
- **Empty:** illustration + one-line warm copy + one action.
- **Error:** cause + recovery ("Couldn't load your matches — Retry").
- **Offline:** persistent slim banner; chat queues messages; deck serves cached candidates.

---

## 6. Core Component Library (`src/components/ui`)

`Button` (primary-gradient/tonal/text/danger, loading state) · `Chip` (select/filter/interest) · `Card` · `SwipeCard` + `DeckStack` · `Avatar` (+presence, +boost-ring, +gradient-ring variants) · `CompatibilityRing` · `Input` / `OTPInput` / `SearchBar` · `Sheet` (bottom sheet w/ grab handle, swipe-dismiss) · `Toast` (aria-live polite) · `Badge` · `SegmentedControl` · `Skeleton` · `EmptyState` · `WaveformPlayer` / `WaveformRecorder` · `MessageBubble` · `TabBar` (custom, safe-area aware) · `PaywallGate` (wraps premium features) · `SOSButton` (hold-to-fire) · `DateCountdown` · `PhotoGridEditor`.

All components: pressed feedback ≤100ms, ≥44pt targets (hitSlop where visuals are smaller), `accessibilityLabel`/`Role`/`State`, token-driven colors only.

---

## 7. Quality Bar (pre-ship checklist)

- [ ] Both themes pass contrast (body ≥4.5:1, secondary ≥3:1) — verified, not assumed
- [ ] Dynamic Type at max: no truncated bios/buttons; layouts wrap
- [ ] Reduce Motion: springs → fades; match celebration simplifies
- [ ] VoiceOver/TalkBack: swipe deck has button alternatives (Like/Pass buttons are the accessible path); focus order logical
- [ ] All touch targets ≥44pt; tab bar + banners respect safe areas (notch, gesture bar)
- [ ] 60fps swipe deck on a mid-range Android device; lists virtualized; images blurhash-placeholdered
- [ ] Deep links from push land correctly with a valid back stack
- [ ] Offline: chat queues, discovery caches, clear banners
- [ ] Tested at 375×667 (small), large phone, and landscape

---

## 8. Build Phases

Mirrors the backend's tier convention — each phase ends with the flow working end-to-end against the real backend before moving on.

| Phase | Scope | Backend surface |
|---|---|---|
| **0. Foundation** ✅ *(built 2026-07-02, `../app_frontend`)* | Expo scaffold (SDK 57), tokens/theme, UI kit, expo-router shell, API client + auth (secure token storage), Zustand/Query setup | `/auth/*`, `/users/me` |
| **1. Onboarding** ✅ *(built 2026-07-02 — 10-step wizard incl. voice intro)* | Welcome → OTP → registration wizard (media upload), login/reset | `/auth/*` (multipart register) |
| **2. Discover** | Swipe deck + gestures, profile detail, compatibility, match celebration, filters, rewind | `/discovery`, `/swipes*`, `/users/:id*`, `/matches` |
| **3. Chat** | Socket provider, inbox, conversation (typing/read/unsend/media), icebreakers | `/chats*`, `chat:*` sockets, `/matches/:id/icebreaker` |
| **4. Safety** | Safety Center, trusted contacts, safe-date planner, check-in, SOS, block/report | `/trusted-contacts`, `/dates*`, `/blocks`, `/reports` |
| **5. Pulse** | Location pipeline, crossed paths list + moment view, live radar, privacy primers | `/crossed-paths`, `location:*` sockets |
| **6. Premium** | Likes-you grid + blur gate, daily picks, viewers, paywall, boost, billing adapter | `/likes/received`, `/discovery/daily-picks`, `/me/viewers`, `/billing*`, `/boost*` |
| **7. Polish & ship** | Push deep-linking (`/devices`), quality-bar checklist, empty/error/offline states, EAS builds, store assets | `/devices` |

**Client work needed on stubbed backend pieces:** billing (`BillingAdapter` interface now, RevenueCat later), push (Expo push tokens registered now, live sends when FCM/APNs wired), icebreakers (UI treats responses as opaque strings — swapping templates→AI later needs zero client changes).
