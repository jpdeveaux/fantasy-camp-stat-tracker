import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Role } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";

export const SESSION_COOKIE = "fantasy_camp_session";

export async function setSessionCookie(sessionId: string) {
  const cookieStore = await cookies();
  cookieStore.set({
    name: SESSION_COOKIE,
    value: sessionId,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 3,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function getCurrentSession() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE)?.value;

  if (!sessionId) {
    return null;
  }

  const session = await prisma.userSession.findUnique({
    where: { id: sessionId },
    include: {
      party: { include: { heroes: { orderBy: { orderIndex: "asc" } } } },
      monsterProfile: true,
      healerProfile: true,
    },
  });

  if (!session || session.status !== "ACTIVE") {
    return null;
  }

  await prisma.userSession.update({
    where: { id: session.id },
    data: { lastSeenAt: new Date() },
  });

  return session;
}

export async function requireRole(role: Role) {
  const session = await getCurrentSession();

  if (!session || session.role !== role) {
    redirect("/");
  }

  return session;
}

export async function redirectForSession() {
  const session = await getCurrentSession();

  if (!session) {
    return null;
  }

  if (session.role === Role.ADMIN) redirect("/admin");
  if (session.role === Role.HEALER) redirect("/healer");
  if (session.role === Role.MONSTER) redirect("/monster");
  if (session.role === Role.PARTY) redirect("/party");
}
