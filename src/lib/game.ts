import "server-only";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";

function makeToken(prefix: string) {
  return `${prefix}-${randomBytes(18).toString("base64url")}`;
}

export async function ensureSettings() {
  const now = new Date();
  const startAt = new Date(now);
  startAt.setHours(9, 0, 0, 0);
  const endAt = new Date(now);
  endAt.setHours(17, 0, 0, 0);

  return prisma.gameSettings.upsert({
    where: { id: "game" },
    update: {},
    create: {
      startAt,
      endAt,
      partyRegistrationToken: makeToken("party"),
      monsterRegistrationToken: makeToken("monster"),
      healerRegistrationToken: makeToken("healer"),
      adminRegistrationToken: makeToken("admin"),
    },
  });
}

export async function getGameWindow() {
  const [settings, breaks] = await Promise.all([
    ensureSettings(),
    prisma.breakWindow.findMany({ orderBy: { startAt: "asc" } }),
  ]);

  const now = new Date();
  const inMainWindow = now >= settings.startAt && now <= settings.endAt;
  const activeBreak = breaks.find((item) => now >= item.startAt && now <= item.endAt);
  const open = inMainWindow && !activeBreak;

  return {
    settings,
    breaks,
    activeBreak,
    open,
    now,
  };
}

export async function assertGameOpen() {
  const window = await getGameWindow();

  if (!window.open) {
    if (window.activeBreak) {
      throw new Error(`Game activity is blocked for ${window.activeBreak.label}.`);
    }

    throw new Error("Game activity is outside the configured start and end time.");
  }

  return window;
}

export function settingsLocked(startAt: Date) {
  return new Date() >= startAt;
}
