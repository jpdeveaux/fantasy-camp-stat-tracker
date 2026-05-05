import "dotenv/config";
import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

function token(prefix: string) {
  return `${prefix}-${randomBytes(18).toString("base64url")}`;
}

async function main() {
  const now = new Date();
  const startAt = new Date(now);
  startAt.setHours(9, 0, 0, 0);
  const endAt = new Date(now);
  endAt.setHours(17, 0, 0, 0);

  const settings = await prisma.gameSettings.upsert({
    where: { id: "game" },
    update: {},
    create: {
      startAt,
      endAt,
      partyRegistrationToken: token("party"),
      monsterRegistrationToken: token("monster"),
      healerRegistrationToken: token("healer"),
      adminRegistrationToken: token("admin"),
    },
  });

  console.log("Fantasy Camp registration links:");
  console.log(`/register/party/${settings.partyRegistrationToken}`);
  console.log(`/register/monster/${settings.monsterRegistrationToken}`);
  console.log(`/register/healer/${settings.healerRegistrationToken}`);
  console.log(`/register/admin/${settings.adminRegistrationToken}`);
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
