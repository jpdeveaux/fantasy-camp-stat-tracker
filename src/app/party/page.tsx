import Link from "next/link";
import { HeartPulse, Swords, Trophy } from "lucide-react";
import { allocatePartyStats, startFinalBattle } from "@/app/actions";
import { HeroPhoto } from "@/components/hero-photo";
import { LogoutForm } from "@/components/logout-form";
import { ScanPanel } from "@/components/scan-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/field";
import { CombatStatus, Role, VisitStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { getGameWindow } from "@/lib/game";
import { requireRole } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PartyPage() {
  const session = await requireRole(Role.PARTY);
  const party = await prisma.party.findUnique({
    where: { sessionId: session.id },
    include: {
      heroes: { orderBy: { orderIndex: "asc" } },
      combats: { where: { status: CombatStatus.ACTIVE }, take: 1 },
      healerVisits: {
        where: { status: VisitStatus.ACTIVE },
        include: { healerSession: true },
        take: 1,
      },
    },
  });
  const gameWindow = await getGameWindow();
  const broadcasts = await prisma.broadcastMessage.findMany({ orderBy: { createdAt: "desc" }, take: 3 });

  if (!party) return null;
  const activeCombat = party.combats[0];
  const activeVisit = party.healerVisits[0];

  return (
    <main className="page-shell">
      <header className="app-header">
        <div>
          <h1>{party.name}</h1>
          <p>{gameWindow.open ? "Game activity is open" : "Game activity is blocked"}</p>
        </div>
        <LogoutForm />
      </header>

      <section className="dashboard-grid">
        <Card>
          <CardHeader>
            <CardTitle>
              <HeartPulse size={18} aria-hidden /> Heroes
            </CardTitle>
            <CardDescription>
              Pending stat points: <strong>{party.pendingStatPoints}</strong>
            </CardDescription>
          </CardHeader>
          <CardContent className="hero-list">
            {party.heroes.map((hero) => (
              <div className="hero-row" key={hero.id}>
                <HeroPhoto src={hero.photoPath} name={hero.name} />
                <div>
                  <strong>{hero.name}</strong>
                  <p>
                    HP {hero.currentHealth}/{hero.maxHealth} · ATK {hero.attack}
                  </p>
                </div>
                {hero.currentHealth <= 0 ? <Badge>Dead</Badge> : <Badge>Alive</Badge>}
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="stack">
          {activeCombat ? (
            <Card>
              <CardHeader>
                <CardTitle>
                  <Swords size={18} aria-hidden /> Active Combat
                </CardTitle>
                <CardDescription>Combat ends only by monster defeat or party defeat.</CardDescription>
              </CardHeader>
              <CardContent>
                <Link className="ui-button ui-button-default ui-button-size-default" href={`/party/combat/${activeCombat.id}`}>
                  Open combat
                </Link>
              </CardContent>
            </Card>
          ) : activeVisit ? (
            <Card>
              <CardHeader>
                <CardTitle>With Healer</CardTitle>
                <CardDescription>{activeVisit.healerSession.displayName} is entering bead count.</CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <ScanPanel />
          )}

          {gameWindow.settings.finalBattleActive && !activeCombat ? (
            <Card>
              <CardHeader>
                <CardTitle>
                  <Trophy size={18} aria-hidden /> Final Battle
                </CardTitle>
                <CardDescription>Starting this battle tops off the party.</CardDescription>
              </CardHeader>
              <CardContent>
                <form action={startFinalBattle}>
                  <Button type="submit">Enter final battle</Button>
                </form>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </section>

      {party.pendingStatPoints > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Allocate Healer Points</CardTitle>
            <CardDescription>Add points to max health or attack. Health additions also heal that hero.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={allocatePartyStats} className="stack">
              <div className="hero-registration-grid">
                {party.heroes.map((hero) => (
                  <div className="allocation-row" key={hero.id}>
                    <strong>{hero.name}</strong>
                    <Label htmlFor={`health_${hero.id}`}>Health</Label>
                    <Input id={`health_${hero.id}`} name={`health_${hero.id}`} type="number" min={0} defaultValue={0} />
                    <Label htmlFor={`attack_${hero.id}`}>Attack</Label>
                    <Input id={`attack_${hero.id}`} name={`attack_${hero.id}`} type="number" min={0} defaultValue={0} />
                  </div>
                ))}
              </div>
              <Button type="submit">Apply points</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {broadcasts.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Broadcasts</CardTitle>
          </CardHeader>
          <CardContent className="stack">
            {broadcasts.map((message) => (
              <p className="muted" key={message.id}>
                {formatDateTime(message.createdAt)} · {message.body}
              </p>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </main>
  );
}
