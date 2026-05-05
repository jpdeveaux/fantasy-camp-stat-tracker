"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  CombatEventType,
  CombatMode,
  CombatStatus,
  CostumeCategory,
  Role,
  VisitStatus,
} from "@/generated/prisma/enums";
import { assertGameOpen, ensureSettings, settingsLocked } from "@/lib/game";
import { prisma } from "@/lib/db";
import { clearSessionCookie, requireRole, setSessionCookie } from "@/lib/session";
import { saveUpload } from "@/lib/uploads";
import { toInt } from "@/lib/utils";

export async function registerFromQr(formData: FormData) {
  const role = String(formData.get("role"));
  const token = String(formData.get("token"));
  const settings = await ensureSettings();

  if (!validRegistrationToken(role, token, settings)) {
    throw new Error("That registration QR code is not valid for this game.");
  }

  if (role === "party") {
    const sessionId = await registerParty(formData, settings);
    await setSessionCookie(sessionId);
    redirect("/party");
  }

  if (role === "monster") {
    const name = cleanName(formData.get("name"), "Monster");
    const hp = toInt(formData.get("hp"));
    if (hp < 1) throw new Error("Monster HP must be at least 1.");
    const photoPath = await saveUpload(formData.get("photo"), "monster");

    const session = await prisma.userSession.create({
      data: {
        role: Role.MONSTER,
        displayName: name,
        photoPath,
        monsterProfile: {
          create: {
            maxHealth: hp,
            currentHealth: hp,
          },
        },
      },
    });

    await setSessionCookie(session.id);
    redirect("/monster");
  }

  if (role === "healer") {
    const photoPath = await saveUpload(formData.get("photo"), "healer");
    const session = await prisma.userSession.create({
      data: {
        role: Role.HEALER,
        displayName: cleanName(formData.get("name"), "Healer"),
        photoPath,
        healerProfile: { create: {} },
      },
    });

    await setSessionCookie(session.id);
    redirect("/healer");
  }

  if (role === "admin") {
    const photoPath = await saveUpload(formData.get("photo"), "admin");
    const session = await prisma.userSession.create({
      data: {
        role: Role.ADMIN,
        displayName: cleanName(formData.get("name"), "Admin"),
        photoPath,
      },
    });

    await setSessionCookie(session.id);
    redirect("/admin");
  }

  throw new Error("Unknown registration role.");
}

export async function updateAdminSettings(formData: FormData) {
  await requireRole(Role.ADMIN);
  const settings = await ensureSettings();
  const locked = settingsLocked(settings.startAt);

  const data = {
    eventName: cleanName(formData.get("eventName"), settings.eventName),
    startAt: new Date(String(formData.get("startAt"))),
    endAt: new Date(String(formData.get("endAt"))),
    heroCount: locked ? settings.heroCount : toInt(formData.get("heroCount"), settings.heroCount),
    heroStartingPoints: locked
      ? settings.heroStartingPoints
      : toInt(formData.get("heroStartingPoints"), settings.heroStartingPoints),
    heroStatMin: locked ? settings.heroStatMin : toInt(formData.get("heroStatMin"), settings.heroStatMin),
    heroStatMax: locked ? settings.heroStatMax : toInt(formData.get("heroStatMax"), settings.heroStatMax),
    pointsPerBead: toInt(formData.get("pointsPerBead"), settings.pointsPerBead),
  };

  if (data.startAt >= data.endAt) throw new Error("The game end time must be after the start time.");
  if (data.heroCount < 1 || data.heroCount > 10) throw new Error("Hero count must be between 1 and 10.");
  if (data.heroStatMin < 0 || data.heroStatMax <= data.heroStatMin) throw new Error("Stat min/max is invalid.");
  if (data.pointsPerBead < 1) throw new Error("Points per bead must be at least 1.");

  await prisma.gameSettings.update({
    where: { id: "game" },
    data,
  });

  revalidatePath("/admin");
  redirect("/admin");
}

export async function addBreakWindow(formData: FormData) {
  await requireRole(Role.ADMIN);
  const label = cleanName(formData.get("label"), "Break");
  const startAt = new Date(String(formData.get("startAt")));
  const endAt = new Date(String(formData.get("endAt")));

  if (startAt >= endAt) throw new Error("Break end time must be after its start time.");

  await prisma.breakWindow.create({
    data: { label, startAt, endAt },
  });

  revalidatePath("/admin");
  redirect("/admin");
}

export async function connectWithCode(formData: FormData) {
  const rawCode = String(formData.get("code") ?? "").trim();
  await connectPartyToToken(extractToken(rawCode));
}

export async function connectPartyToToken(token: string) {
  await assertGameOpen();
  const partySession = await requireRole(Role.PARTY);
  if (!partySession.party) throw new Error("Party session is missing.");

  const host = await prisma.userSession.findUnique({
    where: { qrToken: token },
    include: { monsterProfile: true, healerProfile: true },
  });

  if (!host || host.status !== "ACTIVE") throw new Error("That QR code does not belong to an active camp user.");
  if (host.role === Role.MONSTER) {
    return startMonsterCombat(partySession.party.id, host.id);
  }

  if (host.role === Role.HEALER) {
    return startHealerVisit(partySession.party.id, host.id);
  }

  throw new Error("Parties can only connect with monsters and healers.");
}

export async function updateMonsterHp(formData: FormData) {
  const session = await requireRole(Role.MONSTER);
  const hp = toInt(formData.get("hp"));

  if (hp < 1) throw new Error("Monster HP must be at least 1.");
  if (session.occupiedByPartyId) throw new Error("Monster HP cannot be changed during combat.");

  const activeCombat = await prisma.combat.findFirst({
    where: {
      monsterSessionId: session.id,
      status: CombatStatus.ACTIVE,
    },
  });

  if (activeCombat) throw new Error("Monster HP cannot be changed during combat.");

  await prisma.monsterProfile.update({
    where: { sessionId: session.id },
    data: {
      maxHealth: hp,
      currentHealth: hp,
    },
  });

  revalidatePath("/monster");
  redirect("/monster");
}

export async function completeHealerVisit(formData: FormData) {
  await assertGameOpen();
  const session = await requireRole(Role.HEALER);
  const beads = toInt(formData.get("beads"));
  if (beads < 0) throw new Error("Beads cannot be negative.");

  const settings = await ensureSettings();
  const visit = await prisma.healerVisit.findFirst({
    where: {
      healerSessionId: session.id,
      status: VisitStatus.ACTIVE,
    },
    include: {
      party: { include: { heroes: true } },
    },
  });

  if (!visit) throw new Error("There is no active healer visit.");
  const awardedPoints = beads * settings.pointsPerBead;

  await prisma.$transaction(async (tx) => {
    for (const hero of visit.party.heroes) {
      await tx.hero.update({
        where: { id: hero.id },
        data: { currentHealth: hero.maxHealth },
      });
    }

    await tx.party.update({
      where: { id: visit.partyId },
      data: { pendingStatPoints: { increment: awardedPoints } },
    });
    await tx.healerVisit.update({
      where: { id: visit.id },
      data: {
        status: VisitStatus.COMPLETED,
        beads,
        awardedPoints,
        endedAt: new Date(),
      },
    });
    await tx.userSession.update({
      where: { id: session.id },
      data: { occupiedByPartyId: null },
    });
  });

  revalidatePath("/healer");
  revalidatePath("/party");
  redirect("/healer");
}

export async function allocatePartyStats(formData: FormData) {
  const session = await requireRole(Role.PARTY);
  const party = await prisma.party.findUnique({
    where: { sessionId: session.id },
    include: { heroes: { orderBy: { orderIndex: "asc" } } },
  });

  if (!party) throw new Error("Party not found.");

  const allocations = party.heroes.map((hero) => ({
    hero,
    healthAdded: toInt(formData.get(`health_${hero.id}`)),
    attackAdded: toInt(formData.get(`attack_${hero.id}`)),
  }));

  const total = allocations.reduce((sum, item) => sum + item.healthAdded + item.attackAdded, 0);
  if (total < 1) throw new Error("Allocate at least one stat point.");
  if (total > party.pendingStatPoints) throw new Error("You allocated more stat points than the party has.");
  if (allocations.some((item) => item.healthAdded < 0 || item.attackAdded < 0)) {
    throw new Error("Stat allocations cannot be negative.");
  }

  await prisma.$transaction(async (tx) => {
    for (const item of allocations) {
      if (item.healthAdded === 0 && item.attackAdded === 0) continue;
      await tx.hero.update({
        where: { id: item.hero.id },
        data: {
          maxHealth: { increment: item.healthAdded },
          currentHealth: { increment: item.healthAdded },
          attack: { increment: item.attackAdded },
        },
      });
      await tx.statAllocation.create({
        data: {
          partyId: party.id,
          heroId: item.hero.id,
          healthAdded: item.healthAdded,
          attackAdded: item.attackAdded,
          source: "HEALER",
        },
      });
    }

    await tx.party.update({
      where: { id: party.id },
      data: { pendingStatPoints: { decrement: total } },
    });
  });

  revalidatePath("/party");
  redirect("/party");
}

export async function recordPartyTurn(formData: FormData) {
  await assertGameOpen();
  const session = await requireRole(Role.PARTY);
  const combat = await activePartyCombat(session.id);
  const party = combat.party;

  const events = party.heroes
    .filter((hero) => hero.currentHealth > 0)
    .map((hero) => {
      const result = String(formData.get(`result_${hero.id}`) ?? "miss");
      const amount = result === "hit" ? Math.max(0, toInt(formData.get(`damage_${hero.id}`))) : 0;
      return {
        combatId: combat.id,
        heroId: hero.id,
        type: result === "hit" ? CombatEventType.HERO_HIT : CombatEventType.HERO_MISS,
        amount,
        turnNumber: combat.turnNumber,
      };
    });

  const damage = events.reduce((sum, event) => sum + event.amount, 0);
  const nextMonsterHp =
    combat.mode === CombatMode.NORMAL && combat.monsterCurrentHealth !== null
      ? Math.max(0, combat.monsterCurrentHealth - damage)
      : combat.monsterCurrentHealth;

  await prisma.$transaction(async (tx) => {
    if (events.length) {
      await tx.combatEvent.createMany({ data: events });
    }

    const defeated = combat.mode === CombatMode.NORMAL && nextMonsterHp === 0;
    await tx.combat.update({
      where: { id: combat.id },
      data: {
        partyTotalDamage: { increment: damage },
        monsterCurrentHealth: nextMonsterHp,
        turnNumber: { increment: 1 },
        status: defeated ? CombatStatus.MONSTER_DEFEATED : CombatStatus.ACTIVE,
        endedAt: defeated ? new Date() : null,
      },
    });

    if (defeated && combat.monsterSessionId) {
      await tx.monsterProfile.update({
        where: { sessionId: combat.monsterSessionId },
        data: { currentHealth: 0 },
      });
      await tx.userSession.update({
        where: { id: combat.monsterSessionId },
        data: { occupiedByPartyId: null },
      });
    }
  });

  revalidatePath(`/party/combat/${combat.id}`);
  redirect(`/party/combat/${combat.id}`);
}

export async function recordMonsterTurn(formData: FormData) {
  await assertGameOpen();
  const session = await requireRole(Role.PARTY);
  const combat = await activePartyCombat(session.id);

  const events = combat.party.heroes.map((hero) => {
    const amount = Math.max(0, toInt(formData.get(`damage_${hero.id}`)));
    return {
      combatId: combat.id,
      heroId: hero.id,
      type: CombatEventType.MONSTER_DAMAGE,
      amount,
      turnNumber: combat.turnNumber,
    };
  });

  await prisma.$transaction(async (tx) => {
    for (const event of events) {
      if (event.amount > 0) {
        await tx.hero.update({
          where: { id: event.heroId },
          data: { currentHealth: { decrement: event.amount } },
        });
      }
    }

    await tx.combatEvent.createMany({ data: events });

    const heroesAfter = await tx.hero.findMany({
      where: { partyId: combat.partyId },
    });
    for (const hero of heroesAfter.filter((item) => item.currentHealth < 0)) {
      await tx.hero.update({
        where: { id: hero.id },
        data: { currentHealth: 0 },
      });
      hero.currentHealth = 0;
    }

    const partyDefeated = heroesAfter.every((hero) => hero.currentHealth <= 0);
    await tx.combat.update({
      where: { id: combat.id },
      data: {
        turnNumber: { increment: 1 },
        status: partyDefeated ? CombatStatus.PARTY_DEFEATED : CombatStatus.ACTIVE,
        endedAt: partyDefeated ? new Date() : null,
      },
    });

    if (partyDefeated && combat.monsterSessionId) {
      await tx.userSession.update({
        where: { id: combat.monsterSessionId },
        data: { occupiedByPartyId: null },
      });
    }
  });

  revalidatePath(`/party/combat/${combat.id}`);
  redirect(`/party/combat/${combat.id}`);
}

export async function startFinalBattle() {
  const session = await requireRole(Role.PARTY);
  const settings = await ensureSettings();
  if (!settings.finalBattleActive) throw new Error("Final battle is not active.");
  if (!session.party) throw new Error("Party session missing.");

  await ensureNoActivePartyInteraction(session.party.id);

  const combat = await prisma.$transaction(async (tx) => {
    const heroes = await tx.hero.findMany({ where: { partyId: session.party!.id } });
    for (const hero of heroes) {
      await tx.hero.update({ where: { id: hero.id }, data: { currentHealth: hero.maxHealth } });
    }
    return tx.combat.create({
      data: {
        partyId: session.party!.id,
        mode: CombatMode.FINAL,
        monsterNameSnapshot: "Final Battle",
      },
    });
  });

  redirect(`/party/combat/${combat.id}`);
}

export async function toggleFinalBattle(formData: FormData) {
  await requireRole(Role.ADMIN);
  await prisma.gameSettings.update({
    where: { id: "game" },
    data: { finalBattleActive: String(formData.get("active")) === "on" },
  });
  revalidatePath("/admin");
  redirect("/admin");
}

export async function createBroadcast(formData: FormData) {
  await requireRole(Role.ADMIN);
  const body = cleanName(formData.get("body"), "");
  if (!body) throw new Error("Broadcast message cannot be empty.");
  await prisma.broadcastMessage.create({ data: { body } });
  revalidatePath("/admin");
  redirect("/admin");
}

export async function createCostumeVote(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const category = String(formData.get("category")) as CostumeCategory;
  const nominee = cleanName(formData.get("nominee"), "");
  if (!Object.values(CostumeCategory).includes(category)) throw new Error("Unknown costume category.");
  if (!nominee) throw new Error("Nominee is required.");

  await prisma.costumeVote.create({
    data: {
      adminId: admin.id,
      category,
      nominee,
    },
  });

  revalidatePath("/admin");
  redirect("/admin");
}

export async function logout() {
  await clearSessionCookie();
  redirect("/");
}

async function registerParty(formData: FormData, settings: Awaited<ReturnType<typeof ensureSettings>>) {
  const partyName = cleanName(formData.get("partyName"), "Party");
  const heroes = [];

  for (let index = 0; index < settings.heroCount; index += 1) {
    const name = cleanName(formData.get(`heroName_${index}`), `Hero ${index + 1}`);
    const health = toInt(formData.get(`heroHealth_${index}`));
    const attack = toInt(formData.get(`heroAttack_${index}`));
    const total = health + attack;

    if (total !== settings.heroStartingPoints) {
      throw new Error(`${name} must allocate exactly ${settings.heroStartingPoints} points.`);
    }
    if (
      health < settings.heroStatMin ||
      attack < settings.heroStatMin ||
      health > settings.heroStatMax ||
      attack > settings.heroStatMax
    ) {
      throw new Error(`${name} has stats outside the configured min/max.`);
    }

    heroes.push({
      name,
      orderIndex: index,
      maxHealth: health,
      currentHealth: health,
      attack,
      photoPath: await saveUpload(formData.get(`heroPhoto_${index}`), `hero-${index + 1}`),
    });
  }

  const session = await prisma.userSession.create({
    data: {
      role: Role.PARTY,
      displayName: partyName,
      party: {
        create: {
          name: partyName,
          heroes: { create: heroes },
        },
      },
    },
  });

  const party = await prisma.party.findUnique({
    where: { sessionId: session.id },
    include: { heroes: true },
  });

  if (party) {
    await prisma.statAllocation.createMany({
      data: party.heroes.map((hero) => ({
        partyId: party.id,
        heroId: hero.id,
        healthAdded: hero.maxHealth,
        attackAdded: hero.attack,
        source: "STARTING",
      })),
    });
  }

  return session.id;
}

async function startMonsterCombat(partyId: string, monsterSessionId: string) {
  const party = await prisma.party.findUnique({
    where: { id: partyId },
    include: { heroes: true },
  });
  const monster = await prisma.userSession.findUnique({
    where: { id: monsterSessionId },
    include: { monsterProfile: true },
  });

  if (!party || !monster?.monsterProfile) throw new Error("Party or monster was not found.");
  if (party.heroes.some((hero) => hero.currentHealth <= 0)) {
    throw new Error("Combat cannot start while a hero has 0 health.");
  }
  if (monster.occupiedByPartyId) throw new Error("That monster is occupied.");
  if (monster.monsterProfile.currentHealth <= 0) throw new Error("That monster has no HP left.");
  const monsterProfile = monster.monsterProfile;

  await ensureNoActivePartyInteraction(partyId);

  const combat = await prisma.$transaction(async (tx) => {
    await tx.userSession.update({
      where: { id: monsterSessionId },
      data: { occupiedByPartyId: partyId },
    });

    return tx.combat.create({
      data: {
        partyId,
        monsterSessionId,
        monsterNameSnapshot: monster.displayName,
        monsterMaxHealth: monsterProfile.maxHealth,
        monsterCurrentHealth: monsterProfile.currentHealth,
      },
    });
  });

  redirect(`/party/combat/${combat.id}`);
}

async function startHealerVisit(partyId: string, healerSessionId: string) {
  const healer = await prisma.userSession.findUnique({ where: { id: healerSessionId } });
  if (!healer) throw new Error("Healer was not found.");
  if (healer.occupiedByPartyId) throw new Error("That healer is occupied.");

  await ensureNoActivePartyInteraction(partyId);

  await prisma.$transaction(async (tx) => {
    const heroes = await tx.hero.findMany({ where: { partyId } });
    for (const hero of heroes) {
      await tx.hero.update({ where: { id: hero.id }, data: { currentHealth: hero.maxHealth } });
    }

    await tx.userSession.update({
      where: { id: healerSessionId },
      data: { occupiedByPartyId: partyId },
    });

    await tx.healerVisit.create({
      data: {
        partyId,
        healerSessionId,
      },
    });
  });

  redirect("/party");
}

async function ensureNoActivePartyInteraction(partyId: string) {
  const [combat, visit] = await Promise.all([
    prisma.combat.findFirst({ where: { partyId, status: CombatStatus.ACTIVE } }),
    prisma.healerVisit.findFirst({ where: { partyId, status: VisitStatus.ACTIVE } }),
  ]);

  if (combat) throw new Error("Your party already has an active combat.");
  if (visit) throw new Error("Your party already has an active healer visit.");
}

async function activePartyCombat(sessionId: string) {
  const party = await prisma.party.findUnique({
    where: { sessionId },
    include: {
      heroes: { orderBy: { orderIndex: "asc" } },
      combats: {
        where: { status: CombatStatus.ACTIVE },
        include: {
          events: { orderBy: { createdAt: "desc" }, take: 20 },
        },
        take: 1,
      },
    },
  });

  const combat = party?.combats[0];
  if (!party || !combat) throw new Error("No active combat found.");

  return {
    ...combat,
    party,
  };
}

function cleanName(value: FormDataEntryValue | null, fallback: string) {
  const text = String(value ?? "").trim();
  return text || fallback;
}

function extractToken(rawCode: string) {
  try {
    const url = new URL(rawCode);
    const pieces = url.pathname.split("/").filter(Boolean);
    return pieces[pieces.length - 1] ?? rawCode;
  } catch {
    return rawCode;
  }
}

function validRegistrationToken(role: string, token: string, settings: Awaited<ReturnType<typeof ensureSettings>>) {
  return (
    (role === "party" && token === settings.partyRegistrationToken) ||
    (role === "monster" && token === settings.monsterRegistrationToken) ||
    (role === "healer" && token === settings.healerRegistrationToken) ||
    (role === "admin" && token === settings.adminRegistrationToken)
  );
}
