import Link from "next/link";
import { recordMonsterTurn, recordPartyTurn } from "@/app/actions";
import { HeroPhoto } from "@/components/hero-photo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/field";
import { CombatEventType, CombatMode, CombatStatus, Role } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

type CombatPageProps = {
  params: Promise<{ id: string }>;
};

export default async function CombatPage({ params }: CombatPageProps) {
  const { id } = await params;
  const session = await requireRole(Role.PARTY);
  const combat = await prisma.combat.findFirst({
    where: { id, party: { sessionId: session.id } },
    include: {
      party: { include: { heroes: { orderBy: { orderIndex: "asc" } } } },
      events: { include: { hero: true }, orderBy: { createdAt: "desc" }, take: 50 },
    },
  });

  if (!combat) return null;
  const active = combat.status === CombatStatus.ACTIVE;

  return (
    <main className="page-shell">
      <header className="app-header">
        <div>
          <h1>{combat.monsterNameSnapshot}</h1>
          <p>
            {combat.mode === CombatMode.FINAL ? "Final battle" : "Combat"} · Party damage {combat.partyTotalDamage}
          </p>
        </div>
        <Link className="text-link" href="/party">Party dashboard</Link>
      </header>

      <section className="dashboard-grid">
        <Card>
          <CardHeader>
            <CardTitle>Party Status</CardTitle>
            <CardDescription>{active ? `Turn ${combat.turnNumber}` : combat.status.replace("_", " ")}</CardDescription>
          </CardHeader>
          <CardContent className="hero-list">
            {combat.party.heroes.map((hero) => (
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

        {active ? (
          <div className="stack">
            <Card>
              <CardHeader>
                <CardTitle>Party Turn</CardTitle>
                <CardDescription>Record every hero hit or miss.</CardDescription>
              </CardHeader>
              <CardContent>
                <form action={recordPartyTurn} className="stack">
                  {combat.party.heroes.map((hero) => (
                    <div className="combat-entry" key={hero.id}>
                      <strong>{hero.name}</strong>
                      <Select name={`result_${hero.id}`} defaultValue="miss" disabled={hero.currentHealth <= 0}>
                        <option value="miss">Miss</option>
                        <option value="hit">Hit</option>
                      </Select>
                      <Input name={`damage_${hero.id}`} type="number" min={0} defaultValue={0} disabled={hero.currentHealth <= 0} />
                    </div>
                  ))}
                  <Button type="submit">Record party turn</Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Monster Turn</CardTitle>
                <CardDescription>
                  {combat.mode === CombatMode.FINAL ? "Final battle hits are 20 damage." : "Record damage received."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form action={recordMonsterTurn} className="stack">
                  {combat.party.heroes.map((hero) => (
                    <div className="combat-entry" key={hero.id}>
                      <Label htmlFor={`damage_${hero.id}`}>{hero.name}</Label>
                      <Input
                        id={`damage_${hero.id}`}
                        name={`damage_${hero.id}`}
                        type="number"
                        min={0}
                        defaultValue={combat.mode === CombatMode.FINAL ? 20 : 0}
                        disabled={hero.currentHealth <= 0}
                      />
                    </div>
                  ))}
                  <Button type="submit" variant="secondary">Record monster turn</Button>
                </form>
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Combat Complete</CardTitle>
              <CardDescription>{combat.status.replace("_", " ")}</CardDescription>
            </CardHeader>
            <CardContent>
              <Link className="ui-button ui-button-default ui-button-size-default" href="/party">
                Return to party
              </Link>
            </CardContent>
          </Card>
        )}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Combat Log</CardTitle>
        </CardHeader>
        <CardContent className="event-log">
          {combat.events.map((event) => (
            <p key={event.id}>
              <span>{formatDateTime(event.createdAt)}</span>
              {event.hero?.name ?? "Monster"} · {eventLabel(event.type)} · {event.amount}
            </p>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}

function eventLabel(type: CombatEventType) {
  if (type === CombatEventType.HERO_HIT) return "hit";
  if (type === CombatEventType.HERO_MISS) return "miss";
  return "damage taken";
}
