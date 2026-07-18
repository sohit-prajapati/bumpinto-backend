export interface Photo {
  url: string;
  caption: string;
  order: number;
}

export interface Lifestyle {
  smoking?: 'Never' | 'Occasionally' | 'Regularly';
  drinking?: 'Never' | 'Socially' | 'Frequently';
  workout?: 'Daily' | 'Weekly' | 'Sometimes' | 'Never';
  diet?: 'Vegetarian' | 'Vegan' | 'Eggetarian' | 'Non-Vegetarian';
  sleepSchedule?: 'Early Bird' | 'Night Owl';
}

export interface Prompt {
  question: string;
  answer: string;
}

export interface FavoriteThings {
  musicGenre?: string;
  food?: string;
  movieGenre?: string;
  travelDestination?: string;
  weekendActivity?: string;
}

export interface SocialLinks {
  instagram?: string;
  spotify?: string;
  linkedin?: string;
  website?: string;
}

export interface DatePreferences {
  preferredAgeRange?: { min: number; max: number };
  preferredDistance?: number;
  interestedIn?: string;
  lookingFor?: string;
}

export interface Location {
  city: string;
  coordinates?: { lat: number; lng: number };
}

export interface Privacy {
  hideAge: boolean;
  hideDistance: boolean;
  hideOnlineStatus: boolean;
  hideLastSeen: boolean;
  pauseDiscovery: boolean;
  disableCrossedPaths: boolean;
  invisibleMode: boolean;
}

export interface Verification {
  phoneVerified: boolean;
  emailVerified: boolean;
  photoVerified: boolean;
  identityVerified: boolean;
}

export interface User {
  id: string;
  phone: string;
  email?: string | null;
  password: string;
  photos: Photo[];
  firstName: string;
  dateOfBirth: string;
  age: number;
  gender: string;
  interestedIn: string;
  city: string;
  bio: string;
  occupation?: string | null;
  company?: string | null;
  education?: string | null;
  height?: number | null;
  languagesSpoken: string[];
  religion?: string | null;
  relationshipStatus?: string | null;
  zodiacSign: string;
  interests: string[];
  relationshipGoal: string;
  lifestyle: Lifestyle;
  personality: string[];
  favoriteThings: FavoriteThings;
  prompts: Prompt[];
  verification: Verification;
  location: Location;
  socialLinks: SocialLinks;
  voiceIntro?: { url: string } | null;
  datePreferences: DatePreferences;
  privacy: Privacy;
  isActive: boolean;
  lastSeen: string;
  createdAt: string;
  updatedAt: string;
  subscriptionTier: SubscriptionTier;
  premiumUntil: string | null;
  boostedUntil: string | null;
  aiPersona?: AiPersona | null;
}

// Cached AI-generated personality summary; sourceHash tracks the profile
// inputs it was derived from so it regenerates when the profile changes
export interface AiPersona {
  text: string;
  sourceHash: string;
  generatedAt: string;
}

export type SafeUser = Omit<User, 'password' | 'aiPersona'> & {
  location: Omit<Location, 'coordinates'>;
};

export interface RegisterBody {
  tempToken: string;
  firstName: string;
  dateOfBirth: string;
  gender: string;
  interestedIn: string;
  city: string;
  bio: string;
  interests: string[];
  relationshipGoal: string;
  password: string;
  phone?: string;
  email?: string;
  occupation?: string;
  company?: string;
  education?: string;
  height?: string;
  languagesSpoken?: string[];
  religion?: string;
  relationshipStatus?: string;
  zodiacSign?: string;
  lifestyle?: Lifestyle;
  personality?: string[];
  favoriteThings?: FavoriteThings;
  prompts?: Prompt[];
  location?: Location;
  socialLinks?: SocialLinks;
  datePreferences?: DatePreferences;
  privacy?: Partial<Privacy>;
  photos: { url: string; caption?: string; order?: number }[];
  voiceIntro?: { url: string } | null;
  [key: string]: unknown;
}

export interface Conversation {
  id:            string;
  userAId:       string;
  userBId:       string;
  lastMessage:   string | null;
  lastMessageAt: string | null;
  deletedByA:    boolean;
  deletedByB:    boolean;
  createdAt:     string;
  updatedAt:     string;
}

// A conversation enriched with the viewer's unread count — viewer-dependent, so
// this is never cached on the row itself, only computed per listConversations call.
export interface ConversationWithUnread extends Conversation {
  unreadCount: number;
}

export type MessageType = 'text' | 'image' | 'voice';

export interface Message {
  id:              string;
  conversationId:  string;
  senderId:        string;
  content:         string;
  type:            MessageType;
  mediaUrl:        string | null;
  readAt:          string | null;
  deletedBySender: boolean;
  deletedAt:       string | null;
  createdAt:       string;
}

export type ReportReason =
  | 'spam'
  | 'harassment'
  | 'inappropriate_photos'
  | 'fake_profile'
  | 'underage'
  | 'offline_behavior'
  | 'scam_or_fraud'
  | 'other';

export interface Block {
  id:        string;
  blockerId: string;
  blockedId: string;
  createdAt: string;
}

export interface Report {
  id:         string;
  reporterId: string;
  reportedId: string;
  reason:     ReportReason;
  details:    string | null;
  messageId:  string | null;
  status:     'pending' | 'reviewing' | 'resolved' | 'dismissed';
  createdAt:  string;
}

// ── Admin ────────────────────────────────────────────────────────────────
export type AdminActionType =
  | 'report.status'
  | 'user.deactivate'
  | 'user.reactivate'
  | 'user.delete'
  | 'user.verify_photo'
  | 'user.grant_premium'
  | 'user.revoke_premium'
  | 'event.approve'
  | 'event.reject';

export interface AdminAction {
  id:        string;
  adminId:   string;
  action:    AdminActionType;
  targetId:  string | null;
  details:   Record<string, unknown> | null;
  createdAt: string;
}

export type SwipeAction = 'like' | 'pass' | 'superlike';

export interface Swipe {
  id:        string;
  swiperId:  string;
  targetId:  string;
  action:    SwipeAction;
  createdAt: string;
}

export interface Match {
  id:             string;
  userAId:        string;
  userBId:        string;
  conversationId: string | null;
  active:         boolean;
  createdAt:      string;
}

// Tags a profile with whether its `photos` array was stripped by the gated
// photo-reveal feature — see services/photoGateService.ts.
export type WithPhotoGate<T> = T & { photosHidden: boolean };

// A discovery card: public profile + computed distance (null when either side has no coords)
export interface DiscoveryProfile extends SafeUser {
  distance:     number | null; // metres
  photosHidden: boolean;
  // AI-generated personality summary — this app hides photos everywhere pre-match
  // (see photoGateService.alwaysHidden), so this is what viewers see instead
  aiPersona: string | null;
}

// A profile in the "who likes you" list, tagged with how they liked you
export interface LikeEntry extends DiscoveryProfile {
  likeAction: 'like' | 'superlike';
}

// A match enriched with the other person's public profile
export interface MatchWithUser {
  match: Match;
  user:  WithPhotoGate<SafeUser>;
}

// Result of a swipe action
export interface SwipeResult {
  matched:        boolean;
  conversationId: string | null;
  user:           WithPhotoGate<SafeUser> | null; // populated only when matched
}

// ── Gated photo reveal ──────────────────────────────────────────────────────

export interface PhotoReveal {
  id:         string;
  matchId:    string;
  userId:     string;
  revealedAt: string;
}

export interface RevealStatus {
  messageCount: number;
  threshold:    number;
  eligible:     boolean;
  myRevealed:   boolean;
  theirRevealed: boolean;
}

// ── Compatibility ─────────────────────────────────────────────────────────

export interface CompatibilityBreakdown {
  interests:    number;
  personality:  number;
  lifestyle:    number;
  relationshipGoal: number;
  favoriteThings: number;
}

export interface CompatibilityResult {
  score: number; // 0-100
  breakdown: CompatibilityBreakdown;
  sharedInterests:   string[];
  sharedPersonality: string[];
}

// ── Crossed paths (read side) ────────────────────────────────────────────

export interface CrossedPathEntry {
  user:      WithPhotoGate<SafeUser>;
  distance:  number; // metres, bucketed to the nearest 50m for privacy
  crossedAt: string;
}

// ── Trusted contacts ──────────────────────────────────────────────────────

export interface TrustedContact {
  id:           string;
  userId:       string;
  name:         string;
  phone:        string | null;
  email:        string | null;
  relationship: string | null;
  createdAt:    string;
}

// ── Safe-Date toolkit ─────────────────────────────────────────────────────

export type SafeDateStatus = 'planned' | 'checked_in' | 'overdue' | 'sos' | 'cancelled';

export interface SafeDateLocation {
  label: string;
  lat?:  number;
  lng?:  number;
}

export interface SafeDate {
  id:                string;
  userId:            string;
  withUserId:        string | null;
  matchId:           string | null;
  location:          SafeDateLocation;
  scheduledAt:       string;
  checkinDueAt:      string;
  status:            SafeDateStatus;
  trustedContactIds: string[];
  sosTriggeredAt:    string | null;
  checkedInAt:       string | null;
  createdAt:         string;
  updatedAt:         string;
}

// ── Icebreakers ───────────────────────────────────────────────────────────

export interface IcebreakerResult {
  openers: string[];
  basedOn: string[]; // the shared attributes used to generate them
}

// ── Subscription tiers (stub billing) ────────────────────────────────────

export type SubscriptionTier = 'free' | 'premium';

export interface SubscriptionStatus {
  tier:         SubscriptionTier;
  premiumUntil: string | null;
  isPremium:    boolean;
}

// ── Events ───────────────────────────────────────────────────────────────

export type EventCategory = 'house_party' | 'game_night' | 'outdoor' | 'study_session' | 'other';
export type EventStatus = 'pending' | 'upcoming' | 'rejected' | 'cancelled' | 'completed';
export type EventRegistrationStatus = 'registered' | 'waitlisted' | 'cancelled';

export interface EventLocation {
  label: string;
  city:  string;
  lat?:  number;
  lng?:  number;
}

export interface Event {
  id:          string;
  hostId:      string;
  title:       string;
  description: string;
  category:    EventCategory;
  location:    EventLocation;
  photoUrl:    string | null;
  startsAt:    string;
  endsAt:      string | null;
  capacity:    number;
  seatsTaken:  number;
  status:      EventStatus;
  createdAt:   string;
  updatedAt:   string;
}

export interface EventRegistration {
  id:        string;
  eventId:   string;
  userId:    string;
  status:    EventRegistrationStatus;
  createdAt: string;
  updatedAt: string;
}

// Response shape for list/detail — joined view, not a DB row
export interface EventWithHost extends Event {
  host:               SafeUser;
  seatsAvailable:     number; // capacity - seatsTaken, clamped at 0
  myRegistration:     { status: EventRegistrationStatus; waitlistPosition: number | null } | null;
}

// ── Boost / Spotlight ─────────────────────────────────────────────────────

export interface BoostStatus {
  active:       boolean;
  boostedUntil: string | null;
}

// ── Push notifications (stub) ────────────────────────────────────────────

export type DevicePlatform = 'ios' | 'android' | 'web';

export interface Device {
  id:        string;
  userId:    string;
  token:     string;
  platform:  DevicePlatform;
  createdAt: string;
}

// ── Who-viewed-me ─────────────────────────────────────────────────────────

export interface ViewerEntry {
  user:      WithPhotoGate<SafeUser>;
  viewedAt:  string;
}

export interface ViewersResult {
  premiumRequired: boolean;
  count:           number;
  viewers?:        ViewerEntry[]; // omitted for free-tier callers
}

// ── Daily curated picks ───────────────────────────────────────────────────

export interface DailyPick extends DiscoveryProfile {
  compatibilityScore: number;
}

export interface AuthTokenPayload {
  id: string;
}

export interface TempTokenPayload {
  identifier:     string;               // phone number OR email address
  identifierType: 'phone' | 'email';
  purpose:        'phone_verified' | 'email_verified';
}

export class AppError extends Error {
  constructor(message: string, public readonly statusCode = 500) {
    super(message);
    this.name = 'AppError';
  }
}

// Attached to socket.data by socketAuthMiddleware
export interface SocketData {
  userId:    string;
  firstName: string;
  age:       number;
  city:      string;
  privacy:   Privacy;
  location:  Location;
}
