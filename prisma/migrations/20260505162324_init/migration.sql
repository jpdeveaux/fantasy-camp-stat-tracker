-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'HEALER', 'MONSTER', 'PARTY');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('ACTIVE', 'ENDED');

-- CreateEnum
CREATE TYPE "VisitStatus" AS ENUM ('ACTIVE', 'COMPLETED');

-- CreateEnum
CREATE TYPE "CombatMode" AS ENUM ('NORMAL', 'FINAL');

-- CreateEnum
CREATE TYPE "CombatStatus" AS ENUM ('ACTIVE', 'MONSTER_DEFEATED', 'PARTY_DEFEATED');

-- CreateEnum
CREATE TYPE "CombatEventType" AS ENUM ('HERO_HIT', 'HERO_MISS', 'MONSTER_DAMAGE');

-- CreateEnum
CREATE TYPE "CostumeCategory" AS ENUM ('MONSTER', 'PARTY', 'HERO');

-- CreateTable
CREATE TABLE "GameSettings" (
    "id" TEXT NOT NULL DEFAULT 'game',
    "eventName" TEXT NOT NULL DEFAULT 'Fantasy Camp',
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "finalBattleActive" BOOLEAN NOT NULL DEFAULT false,
    "heroCount" INTEGER NOT NULL DEFAULT 5,
    "heroStartingPoints" INTEGER NOT NULL DEFAULT 20,
    "heroStatMin" INTEGER NOT NULL DEFAULT 1,
    "heroStatMax" INTEGER NOT NULL DEFAULT 19,
    "pointsPerBead" INTEGER NOT NULL DEFAULT 5,
    "partyRegistrationToken" TEXT NOT NULL,
    "monsterRegistrationToken" TEXT NOT NULL,
    "healerRegistrationToken" TEXT NOT NULL,
    "adminRegistrationToken" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BreakWindow" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BreakWindow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSession" (
    "id" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "displayName" TEXT NOT NULL,
    "photoPath" TEXT,
    "qrToken" TEXT NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'ACTIVE',
    "occupiedByPartyId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Party" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "pendingStatPoints" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Party_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Hero" (
    "id" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "photoPath" TEXT,
    "orderIndex" INTEGER NOT NULL,
    "maxHealth" INTEGER NOT NULL,
    "currentHealth" INTEGER NOT NULL,
    "attack" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Hero_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonsterProfile" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "maxHealth" INTEGER NOT NULL,
    "currentHealth" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonsterProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HealerProfile" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HealerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Combat" (
    "id" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "monsterSessionId" TEXT,
    "mode" "CombatMode" NOT NULL DEFAULT 'NORMAL',
    "status" "CombatStatus" NOT NULL DEFAULT 'ACTIVE',
    "monsterNameSnapshot" TEXT NOT NULL,
    "monsterMaxHealth" INTEGER,
    "monsterCurrentHealth" INTEGER,
    "partyTotalDamage" INTEGER NOT NULL DEFAULT 0,
    "turnNumber" INTEGER NOT NULL DEFAULT 1,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "Combat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CombatEvent" (
    "id" TEXT NOT NULL,
    "combatId" TEXT NOT NULL,
    "heroId" TEXT,
    "type" "CombatEventType" NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 0,
    "turnNumber" INTEGER NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CombatEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HealerVisit" (
    "id" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "healerSessionId" TEXT NOT NULL,
    "status" "VisitStatus" NOT NULL DEFAULT 'ACTIVE',
    "beads" INTEGER,
    "awardedPoints" INTEGER,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "HealerVisit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StatAllocation" (
    "id" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "heroId" TEXT NOT NULL,
    "healthAdded" INTEGER NOT NULL DEFAULT 0,
    "attackAdded" INTEGER NOT NULL DEFAULT 0,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StatAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BroadcastMessage" (
    "id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BroadcastMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CostumeVote" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "category" "CostumeCategory" NOT NULL,
    "nominee" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CostumeVote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameSettings_partyRegistrationToken_key" ON "GameSettings"("partyRegistrationToken");

-- CreateIndex
CREATE UNIQUE INDEX "GameSettings_monsterRegistrationToken_key" ON "GameSettings"("monsterRegistrationToken");

-- CreateIndex
CREATE UNIQUE INDEX "GameSettings_healerRegistrationToken_key" ON "GameSettings"("healerRegistrationToken");

-- CreateIndex
CREATE UNIQUE INDEX "GameSettings_adminRegistrationToken_key" ON "GameSettings"("adminRegistrationToken");

-- CreateIndex
CREATE UNIQUE INDEX "UserSession_qrToken_key" ON "UserSession"("qrToken");

-- CreateIndex
CREATE UNIQUE INDEX "Party_sessionId_key" ON "Party"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "Hero_partyId_orderIndex_key" ON "Hero"("partyId", "orderIndex");

-- CreateIndex
CREATE UNIQUE INDEX "MonsterProfile_sessionId_key" ON "MonsterProfile"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "HealerProfile_sessionId_key" ON "HealerProfile"("sessionId");

-- AddForeignKey
ALTER TABLE "UserSession" ADD CONSTRAINT "UserSession_occupiedByPartyId_fkey" FOREIGN KEY ("occupiedByPartyId") REFERENCES "Party"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Party" ADD CONSTRAINT "Party_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "UserSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Hero" ADD CONSTRAINT "Hero_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonsterProfile" ADD CONSTRAINT "MonsterProfile_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "UserSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealerProfile" ADD CONSTRAINT "HealerProfile_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "UserSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Combat" ADD CONSTRAINT "Combat_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Combat" ADD CONSTRAINT "Combat_monsterSessionId_fkey" FOREIGN KEY ("monsterSessionId") REFERENCES "UserSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CombatEvent" ADD CONSTRAINT "CombatEvent_combatId_fkey" FOREIGN KEY ("combatId") REFERENCES "Combat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CombatEvent" ADD CONSTRAINT "CombatEvent_heroId_fkey" FOREIGN KEY ("heroId") REFERENCES "Hero"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealerVisit" ADD CONSTRAINT "HealerVisit_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealerVisit" ADD CONSTRAINT "HealerVisit_healerSessionId_fkey" FOREIGN KEY ("healerSessionId") REFERENCES "UserSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StatAllocation" ADD CONSTRAINT "StatAllocation_heroId_fkey" FOREIGN KEY ("heroId") REFERENCES "Hero"("id") ON DELETE CASCADE ON UPDATE CASCADE;
