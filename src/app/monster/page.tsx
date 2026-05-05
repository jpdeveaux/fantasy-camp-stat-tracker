import { Heart, Swords } from "lucide-react";
import { updateMonsterHp } from "@/app/actions";
import { LogoutForm } from "@/components/logout-form";
import { QrCard } from "@/components/qr-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/field";
import { CombatStatus, Role } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function MonsterPage() {
  const session = await requireRole(Role.MONSTER);
  const activeCombat = await prisma.combat.findFirst({
    where: { monsterSessionId: session.id, status: CombatStatus.ACTIVE },
    include: { party: true },
  });
  const occupied = Boolean(session.occupiedByPartyId || activeCombat);

  return (
    <main className="page-shell">
      <header className="app-header">
        <div>
          <h1>{session.displayName}</h1>
          <p>{occupied ? "Occupied" : "Available"}</p>
        </div>
        <LogoutForm />
      </header>

      <section className="dashboard-grid">
        <QrCard title="Monster QR" path={`/interact/monster/${session.qrToken}`} code={session.qrToken} />

        <Card>
          <CardHeader>
            <CardTitle>
              <Heart size={18} aria-hidden /> Hit Points
            </CardTitle>
            <CardDescription>HP cannot be changed during combat.</CardDescription>
          </CardHeader>
          <CardContent className="stack">
            <p className="stat-number">
              {session.monsterProfile?.currentHealth}/{session.monsterProfile?.maxHealth}
            </p>
            <form action={updateMonsterHp} className="inline-form">
              <Label htmlFor="hp">Set HP</Label>
              <Input id="hp" name="hp" type="number" min={1} defaultValue={session.monsterProfile?.maxHealth ?? 1} disabled={occupied} />
              <Button type="submit" disabled={occupied}>Update</Button>
            </form>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>
            <Swords size={18} aria-hidden /> Current Combat
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activeCombat ? (
            <p>
              Fighting {activeCombat.party.name} <Badge>Turn {activeCombat.turnNumber}</Badge>
            </p>
          ) : (
            <p className="muted">No active combat.</p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
