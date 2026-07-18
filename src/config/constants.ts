export const GENDERS = [
  "Male",
  "Female",
  "Non-binary",
  "Transgender",
  "Other",
] as const;
export const INTERESTED_IN = ["Men", "Women", "Everyone"] as const;

export const RELATIONSHIP_GOALS = [
  "Long-term Relationship",
  "Casual Dating",
  "Marriage",
  "Friendship",
  "Exploring",
] as const;

export const SMOKING = ["Never", "Occasionally", "Regularly"] as const;
export const DRINKING = ["Never", "Socially", "Frequently"] as const;
export const WORKOUT = ["Daily", "Weekly", "Sometimes", "Never"] as const;
export const DIET = [
  "Vegetarian",
  "Vegan",
  "Eggetarian",
  "Non-Vegetarian",
] as const;
export const SLEEP_SCHEDULE = ["Early Bird", "Night Owl"] as const;

export const INTERESTS = [
  "Music",
  "Movies",
  "Reading",
  "Gym",
  "Cricket",
  "Football",
  "Gaming",
  "Coding",
  "Travel",
  "Photography",
  "Cooking",
  "Art",
  "Yoga",
  "Cycling",
  "Coffee",
  "Pets",
  "Dancing",
  "Hiking",
  "Swimming",
  "Meditation",
] as const;

export const PERSONALITY_TRAITS = [
  "Introvert",
  "Extrovert",
  "Ambivert",
  "Funny",
  "Calm",
  "Adventurous",
  "Romantic",
  "Creative",
  "Ambitious",
  "Family Oriented",
] as const;

export const PROMPTS = [
  "My perfect Sunday is…",
  "Two truths and a lie…",
  "I'll fall for someone who…",
  "My biggest green flag…",
  "The fastest way to my heart is…",
  "First date idea…",
  "One unpopular opinion I have…",
] as const;

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const MAX_PHOTOS = 9;
export const MIN_PHOTOS = 1;

export const ALLOWED_IMAGE_TYPES = /^image\/(jpeg|png|webp)$/;
// Browsers report mp3 as audio/mpeg OR audio/mp3; wav as audio/wav OR audio/x-wav, etc.
export const ALLOWED_AUDIO_TYPES =
  /^audio\/(mpeg|mp3|mp4|wav|x-wav|wave|ogg|webm|aac|x-m4a|3gpp)$/;
export const MIN_INTERESTS = 5;
export const MAX_INTERESTS = 15;
export const MAX_PROMPTS = 3;
export const BIO_MIN = 50;
export const BIO_MAX = 500;
export const MIN_AGE = 18;

// Safety / moderation
export const REPORT_REASONS = [
  "spam",
  "harassment",
  "inappropriate_photos",
  "fake_profile",
  "underage",
  "offline_behavior",
  "scam_or_fraud",
  "other",
] as const;

export const REPORT_STATUSES = ["pending", "reviewing", "resolved", "dismissed"] as const;

// Location / proximity
export const NEARBY_RADIUS_M = 500; // metres — users within this range are "nearby"
export const CROSSING_COOLDOWN_MS = 5 * 60 * 1000; // 5 min debounce per pair to avoid notification spam
export const LOCATION_PERSIST_MS = 30_000; // write coordinates to DB at most once every 30 s
export const CROSSED_PATH_DISTANCE_BUCKET_M = 50; // round crossed-path distances to the nearest 50m for privacy

// Compatibility engine — dimension weights, must sum to 100
export const COMPATIBILITY_WEIGHTS = {
  interests:        30,
  personality:      20,
  lifestyle:         20,
  relationshipGoal: 15,
  favoriteThings:    15,
} as const;

// Trusted contacts / Safe-Date toolkit
export const MAX_TRUSTED_CONTACTS = 5;
export const SAFE_DATE_STATUSES = ['planned', 'checked_in', 'overdue', 'sos', 'cancelled'] as const;
export const SAFE_DATE_OVERDUE_SWEEP_MS = 60 * 1000; // check for overdue check-ins every 60s

// Icebreakers — {shared} is replaced with the specific overlapping attribute
export const ICEBREAKER_TEMPLATES = {
  interest: [
    "I saw we're both into {shared} — what got you started with it?",
    "Okay, {shared} fan to {shared} fan — best recommendation you've got?",
    "Not many people I match with are into {shared} too. Favorite way to enjoy it?",
  ],
  personality: [
    "We're both {shared} apparently — does that show up on a first date, in your experience?",
  ],
  lifestyle: [
    "Fellow {shared} here too — good sign or should I be worried? 😄",
  ],
  prompt: [
    "Loved your answer about \"{shared}\" — tell me more?",
  ],
  generic: [
    "What's the story behind your favorite photo on your profile?",
    "If we grabbed coffee right now, what would you order?",
    "What's something you're weirdly passionate about?",
  ],
} as const;

// Subscription tiers (stub billing — no real payment processor wired up yet)
export const SUBSCRIPTION_TIERS = ['free', 'premium'] as const;
export const DEFAULT_PREMIUM_DURATION_DAYS = 30;

// Boost / Spotlight
export const BOOST_DURATION_MS = 30 * 60 * 1000; // 30 min of elevated discovery placement
export const BOOST_SWEEP_MS = 60 * 1000; // clear expired boosts every 60s

// Push notifications (stub — logs intent instead of calling a real provider)
export const DEVICE_PLATFORMS = ['ios', 'android', 'web'] as const;

// Daily curated picks
export const DAILY_PICKS_COUNT = 5;
export const DAILY_PICKS_POOL_SIZE = 50; // candidates scored before taking the top N

// Events — host house parties / meetups with limited-seat FCFS registration
export const EVENT_CATEGORIES = ["house_party", "game_night", "outdoor", "study_session", "other"] as const;
export const EVENT_STATUSES = ["pending", "upcoming", "rejected", "cancelled", "completed"] as const;
export const EVENT_REGISTRATION_STATUSES = ["registered", "waitlisted", "cancelled"] as const;
export const EVENT_TITLE_MAX = 100;
export const EVENT_DESCRIPTION_MIN = 20;
export const EVENT_DESCRIPTION_MAX = 1000;
export const EVENT_MIN_CAPACITY = 2;
export const EVENT_MAX_CAPACITY = 200;

// Gated photo reveal — profile photos stay hidden until a match's conversation
// crosses this many total (non-deleted) messages, at which point each side can
// independently reveal their own photo to the other.
export const PHOTO_REVEAL_MESSAGE_THRESHOLD = 20;
