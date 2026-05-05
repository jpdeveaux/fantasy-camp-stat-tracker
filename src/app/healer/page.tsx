import { HandHeart } from "lucide-react";
import { completeHealerVisit } from "@/app/actions";
import { LogoutForm } from "@/components/logout-form";
import { QrCard } from "@/components/qr-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/field";
import { Role, VisitStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { ensureSettings } from "@/lib/game";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function HealerPage() {
  const session = await requireRole(Role.HEALER);
  const settings = await ensureSettings();
  const visit = await prisma.healerVisit.findFirst({
    where: { healerSessionId: session.id, status: VisitStatus.ACTIVE },
    include: { party: { include: { heroes: { orderBy: { orderIndex: "asc" } } } } },
  });

  return (
    <main className="page-shell">
      <header className="app-header">
        <div>
          <h1>{session.displayName}</h1>
          <p>{visit ? `With ${visit.party.name}` : "Available"}</p>
        </div>
        <LogoutForm />
      </header>

      <section className="dashboard-grid">
        <QrCard title="Healer QR" path={`/interact/healer/${session.qrToken}`} code={session.qrToken} />

        <Card>
          <CardHeader>
            <CardTitle>
              <HandHeart size={18} aria-hidden /> Active Visit
            </CardTitle>
            <CardDescription>One bead grants {settings.pointsPerBead} stat points.</CardDescription>
          </CardHeader>
          <CardContent className="stack">
            {visit ? (
              <>
                <p>
                  {visit.party.name} · {visit.party.heroes.length} heroes topped off
                </p>
                <form action={completeHealerVisit} className="inline-form">
                  <Label htmlFor="beads">Beads</Label>
                  <Input id="beads" name="beads" type="number" min={0} defaultValue={0} />
                  <Button type="submit">Release points</Button>
                </form>
              </>
            ) : (
              <p className="muted">No party is connected.</p>
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
