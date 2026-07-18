import { Prisma, User as PrismaUser } from '@prisma/client';
import prisma from '../config/database';
import {
  User, SafeUser, AiPersona,
  Photo, Lifestyle, FavoriteThings, Prompt,
  Verification, Location, SocialLinks, DatePreferences, Privacy,
} from '../types';

// Prisma's JsonValue doesn't structurally overlap with our typed interfaces,
// so we route through `unknown` — the standard pattern for Prisma Json fields.
const asInput = <T>(v: T): Prisma.InputJsonValue => v as unknown as Prisma.InputJsonValue;
const fromJson = <T>(v: unknown): T => v as unknown as T;

const toUser = (u: PrismaUser): User => ({
  id:                 u.id,
  phone:              u.phone,
  email:              u.email ?? null,
  password:           u.password,
  firstName:          u.firstName,
  dateOfBirth:        u.dateOfBirth.toISOString(),
  age:                u.age,
  gender:             u.gender,
  interestedIn:       u.interestedIn,
  city:               u.city,
  bio:                u.bio,
  occupation:         u.occupation         ?? null,
  company:            u.company            ?? null,
  education:          u.education          ?? null,
  height:             u.height             ?? null,
  languagesSpoken:    u.languagesSpoken,
  religion:           u.religion           ?? null,
  relationshipStatus: u.relationshipStatus ?? null,
  zodiacSign:         u.zodiacSign,
  interests:          u.interests,
  relationshipGoal:   u.relationshipGoal,
  personality:        u.personality,
  lifestyle:          fromJson<Lifestyle>(u.lifestyle   ?? {}),
  favoriteThings:     fromJson<FavoriteThings>(u.favoriteThings ?? {}),
  prompts:            fromJson<Prompt[]>(u.prompts      ?? []),
  photos:             fromJson<Photo[]>(u.photos        ?? []),
  voiceIntro:         fromJson<{ url: string } | null>(u.voiceIntro),
  verification:       fromJson<Verification>(u.verification),
  location:           fromJson<Location>(u.location),
  socialLinks:        fromJson<SocialLinks>(u.socialLinks    ?? {}),
  datePreferences:    fromJson<DatePreferences>(u.datePreferences ?? {}),
  privacy:            fromJson<Privacy>(u.privacy),
  isActive:           u.isActive,
  lastSeen:           u.lastSeen.toISOString(),
  createdAt:          u.createdAt.toISOString(),
  updatedAt:          u.updatedAt.toISOString(),
  subscriptionTier:   u.subscriptionTier as User['subscriptionTier'],
  premiumUntil:       u.premiumUntil ? u.premiumUntil.toISOString() : null,
  boostedUntil:       u.boostedUntil ? u.boostedUntil.toISOString() : null,
  aiPersona:          fromJson<AiPersona | null>(u.aiPersona),
});

type CreateData = Omit<User, 'id' | 'createdAt' | 'updatedAt'>;

export default class UserStore {
  static async create(data: CreateData): Promise<User> {
    const row = await prisma.user.create({
      data: {
        phone:              data.phone,
        email:              data.email,
        password:           data.password,
        firstName:          data.firstName,
        dateOfBirth:        new Date(data.dateOfBirth),
        age:                data.age,
        gender:             data.gender,
        interestedIn:       data.interestedIn,
        city:               data.city,
        bio:                data.bio,
        occupation:         data.occupation,
        company:            data.company,
        education:          data.education,
        height:             data.height,
        languagesSpoken:    data.languagesSpoken,
        religion:           data.religion,
        relationshipStatus: data.relationshipStatus,
        zodiacSign:         data.zodiacSign,
        interests:          data.interests,
        relationshipGoal:   data.relationshipGoal,
        personality:        data.personality,
        lifestyle:          asInput(data.lifestyle),
        favoriteThings:     asInput(data.favoriteThings),
        prompts:            asInput(data.prompts),
        photos:             asInput(data.photos),
        voiceIntro:         data.voiceIntro ? asInput(data.voiceIntro) : Prisma.JsonNull,
        verification:       asInput(data.verification),
        location:           asInput(data.location),
        socialLinks:        asInput(data.socialLinks),
        datePreferences:    asInput(data.datePreferences),
        privacy:            asInput(data.privacy),
        isActive:           data.isActive,
        lastSeen:           new Date(data.lastSeen),
        subscriptionTier:   data.subscriptionTier,
        premiumUntil:       data.premiumUntil ? new Date(data.premiumUntil) : null,
        boostedUntil:       data.boostedUntil ? new Date(data.boostedUntil) : null,
      },
    });
    return toUser(row);
  }

  static async findById(id: string): Promise<User | null> {
    const row = await prisma.user.findUnique({ where: { id } });
    return row ? toUser(row) : null;
  }

  static async findByPhone(phone: string): Promise<User | null> {
    const row = await prisma.user.findUnique({ where: { phone } });
    return row ? toUser(row) : null;
  }

  static async findByEmail(email: string): Promise<User | null> {
    const row = await prisma.user.findUnique({ where: { email } });
    return row ? toUser(row) : null;
  }

  static async findManyByIds(ids: string[]): Promise<User[]> {
    if (ids.length === 0) return [];
    const rows = await prisma.user.findMany({ where: { id: { in: ids } } });
    return rows.map(toUser);
  }

  // Authoritative current privacy flags — used by the location socket to re-read
  // privacy on each update, since REST toggles don't touch the connection's snapshot.
  static async getPrivacy(userId: string): Promise<Privacy | null> {
    const row = await prisma.user.findUnique({ where: { id: userId }, select: { privacy: true } });
    return row ? fromJson<Privacy>(row.privacy) : null;
  }

  // interestedIn → the genders that preference accepts ('Everyone' → null = no filter)
  private static genderFilter(interestedIn: string): string[] | null {
    if (interestedIn === 'Men')   return ['Male'];
    if (interestedIn === 'Women') return ['Female'];
    return null;
  }

  // Candidate pool for discovery — applies bidirectional gender preference,
  // excludes given ids, and hides users who opted out of discovery.
  static async findCandidates(params: {
    myGender: string;
    myInterestedIn: string;
    excludeIds: string[];
    limit: number;
    offset: number;
  }): Promise<User[]> {
    const { myGender, myInterestedIn, excludeIds, limit, offset } = params;

    // Forward: candidate's gender must match what I'm interested in
    const forward = UserStore.genderFilter(myInterestedIn);

    // Reverse: candidate must be interested in my gender (or in everyone)
    const wantsMe: Prisma.UserWhereInput[] = [{ interestedIn: 'Everyone' }];
    if (myGender === 'Male')   wantsMe.push({ interestedIn: 'Men' });
    if (myGender === 'Female') wantsMe.push({ interestedIn: 'Women' });

    const rows = await prisma.user.findMany({
      where: {
        id:       { notIn: excludeIds },
        isActive: true,
        AND: [
          ...(forward ? [{ gender: { in: forward } }] : []),
          { OR: wantsMe },
          { NOT: { privacy: { path: ['invisibleMode'],  equals: true } } },
          { NOT: { privacy: { path: ['pauseDiscovery'], equals: true } } },
        ],
      },
      orderBy: [
        { boostedUntil: { sort: 'desc', nulls: 'last' } }, // active-boosted users surface first
        { createdAt: 'desc' },
      ],
      take: limit,
      skip: offset,
    });

    return rows.map(toUser);
  }

  static async update(id: string, data: Partial<User>): Promise<User | null> {
    try {
      const row = await prisma.user.update({
        where: { id },
        data: {
          ...(data.password     !== undefined && { password:     data.password }),
          ...(data.lastSeen     !== undefined && { lastSeen:     new Date(data.lastSeen) }),
          ...(data.isActive     !== undefined && { isActive:     data.isActive }),
          ...(data.verification !== undefined && { verification: asInput(data.verification) }),
          ...(data.privacy      !== undefined && { privacy:      asInput(data.privacy) }),
          ...(data.photos       !== undefined && { photos:       asInput(data.photos) }),
          ...(data.voiceIntro   !== undefined && {
            voiceIntro: data.voiceIntro ? asInput(data.voiceIntro) : Prisma.JsonNull,
          }),
          ...(data.subscriptionTier !== undefined && { subscriptionTier: data.subscriptionTier }),
          ...(data.premiumUntil !== undefined && {
            premiumUntil: data.premiumUntil ? new Date(data.premiumUntil) : null,
          }),
          ...(data.boostedUntil !== undefined && {
            boostedUntil: data.boostedUntil ? new Date(data.boostedUntil) : null,
          }),
          ...(data.aiPersona !== undefined && {
            aiPersona: data.aiPersona ? asInput(data.aiPersona) : Prisma.JsonNull,
          }),
        },
      });
      return toUser(row);
    } catch {
      return null;
    }
  }

  // Clears boostedUntil on any user whose boost window has passed — called by
  // boostService's background sweep so findCandidates' orderBy never has to
  // reason about whether a non-null boostedUntil is still active.
  static async clearExpiredBoosts(): Promise<number> {
    const result = await prisma.user.updateMany({
      where: { boostedUntil: { lt: new Date() } },
      data:  { boostedUntil: null },
    });
    return result.count;
  }

  // GDPR "right to be forgotten" — wipe the user and everything referencing them,
  // in one transaction. Conversations cascade their messages via the FK.
  static async deleteWithAllData(userId: string): Promise<void> {
    await prisma.$transaction([
      prisma.swipe.deleteMany({ where: { OR: [{ swiperId: userId }, { targetId: userId }] } }),
      prisma.match.deleteMany({ where: { OR: [{ userAId: userId }, { userBId: userId }] } }),
      prisma.block.deleteMany({ where: { OR: [{ blockerId: userId }, { blockedId: userId }] } }),
      prisma.report.deleteMany({ where: { OR: [{ reporterId: userId }, { reportedId: userId }] } }),
      prisma.crossedPath.deleteMany({ where: { OR: [{ userId }, { crossedId: userId }] } }),
      prisma.conversation.deleteMany({ where: { OR: [{ userAId: userId }, { userBId: userId }] } }),
      prisma.safeDate.deleteMany({ where: { userId } }),
      prisma.trustedContact.deleteMany({ where: { userId } }),
      prisma.device.deleteMany({ where: { userId } }),
      prisma.profileView.deleteMany({ where: { OR: [{ viewerId: userId }, { viewedId: userId }] } }),
      prisma.user.delete({ where: { id: userId } }),
    ]);
  }

  static sanitize(user: User): SafeUser {
    const { password, location, aiPersona: _persona, ...rest } = user;
    const { coordinates: _coords, ...safeLocation } = location;
    return { ...rest, location: safeLocation };
  }
}
