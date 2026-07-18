-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "password" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "dateOfBirth" DATE NOT NULL,
    "age" INTEGER NOT NULL,
    "gender" TEXT NOT NULL,
    "interestedIn" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "bio" TEXT NOT NULL,
    "occupation" TEXT,
    "company" TEXT,
    "education" TEXT,
    "height" INTEGER,
    "languagesSpoken" TEXT[],
    "religion" TEXT,
    "relationshipStatus" TEXT,
    "zodiacSign" TEXT NOT NULL,
    "interests" TEXT[],
    "relationshipGoal" TEXT NOT NULL,
    "personality" TEXT[],
    "lifestyle" JSONB NOT NULL DEFAULT '{}',
    "favoriteThings" JSONB NOT NULL DEFAULT '{}',
    "prompts" JSONB NOT NULL DEFAULT '[]',
    "photos" JSONB NOT NULL DEFAULT '[]',
    "voiceIntro" JSONB,
    "verification" JSONB NOT NULL,
    "location" JSONB NOT NULL,
    "socialLinks" JSONB NOT NULL DEFAULT '{}',
    "datePreferences" JSONB NOT NULL DEFAULT '{}',
    "privacy" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSeen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otps" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otps_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "otps_key_key" ON "otps"("key");
