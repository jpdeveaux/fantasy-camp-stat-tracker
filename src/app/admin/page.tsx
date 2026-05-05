import { Megaphone, Settings, Trophy } from "lucide-react";
import {
  addBreakWindow,
  createBroadcast,
  createCostumeVote,
  toggleFinalBattle,
  updateAdminSettings,
} from "@/app/actions";
import { LogoutForm } from "@/components/logout-form";
import { QrCard } from "@/components/qr-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/field";
import { CombatMode, CombatStatus, CostumeCategory, Role, SessionStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { getGameWindow, settingsLocked } from "@/lib/game";
import { requireRole } from "@/lib/session";
import { formatDateTime, toDateTimeLocalValue } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await requireRole(Role.ADMIN);
  const gameWindow = await getGameWindow();
  const settings = gameWindow.settings;
  const locked = settingsLocked(settings.startAt);
  const [parties, monsters, healers, activeCombats, finalCombats, votes] = await Promise.all([
    prisma.party.count(),
    prisma.userSession.count({ where: { role: Role.MONSTER, status: SessionStatus.ACTIVE } }),
    prisma.userSession.count({ where: { role: Role.HEALER, status: SessionStatus.ACTIVE } }),
    prisma.combat.count({ where: { status: CombatStatus.ACTIVE } }),
    prisma.combat.findMany({
      where: { mode: CombatMode.FINAL },
      include: { party: true },
      orderBy: { partyTotalDamage: "desc" },
      take: 10,
    }),
    prisma.costumeVote.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
  ]);

  return (
    <main className="page-shell">
      <header className="app-header">
        <div>
          <h1>{settings.eventName}</h1>
          <p>Admin: {session.displayName}</p>
        </div>
        <LogoutForm />
      </header>

      <section className="stat-grid">
        <Card><CardContent><strong>{parties}</strong><span>Parties</span></CardContent></Card>
        <Card><CardContent><strong>{monsters}</strong><span>Monsters</span></CardContent></Card>
        <Card><CardContent><strong>{healers}</strong><span>Healers</span></CardContent></Card>
        <Card><CardContent><strong>{activeCombats}</strong><span>Active combats</span></CardContent></Card>
      </section>

      <section className="dashboard-grid">
        <Card>
          <CardHeader>
            <CardTitle>
              <Settings size={18} aria-hidden /> Settings
            </CardTitle>
            <CardDescription>
              {gameWindow.open ? "Open" : "Closed"} · {formatDateTime(settings.startAt)} to {formatDateTime(settings.endAt)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={updateAdminSettings} className="stack">
              <div className="field-grid">
                <Label htmlFor="eventName">Event name</Label>
                <Input id="eventName" name="eventName" defaultValue={settings.eventName} />
              </div>
              <div className="two-column">
                <div className="field-grid">
                  <Label htmlFor="startAt">Start</Label>
                  <Input id="startAt" name="startAt" type="datetime-local" defaultValue={toDateTimeLocalValue(settings.startAt)} />
                </div>
                <div className="field-grid">
                  <Label htmlFor="endAt">End</Label>
                  <Input id="endAt" name="endAt" type="datetime-local" defaultValue={toDateTimeLocalValue(settings.endAt)} />
                </div>
              </div>
              <div className="four-column">
                <NumberField id="heroCount" label="Heroes" value={settings.heroCount} disabled={locked} />
                <NumberField id="heroStartingPoints" label="Start pts" value={settings.heroStartingPoints} disabled={locked} />
                <NumberField id="heroStatMin" label="Stat min" value={settings.heroStatMin} disabled={locked} />
                <NumberField id="heroStatMax" label="Stat max" value={settings.heroStatMax} disabled={locked} />
              </div>
              <NumberField id="pointsPerBead" label="Points per bead" value={settings.pointsPerBead} />
              <Button type="submit">Save settings</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Breaks</CardTitle>
            <CardDescription>All activity is blocked during breaks.</CardDescription>
          </CardHeader>
          <CardContent className="stack">
            {gameWindow.breaks.map((item) => (
              <p className="muted" key={item.id}>
                {item.label}: {formatDateTime(item.startAt)} to {formatDateTime(item.endAt)}
              </p>
            ))}
            <form action={addBreakWindow} className="stack">
              <Input name="label" placeholder="Lunch" required />
              <div className="two-column">
                <Input name="startAt" type="datetime-local" required />
                <Input name="endAt" type="datetime-local" required />
              </div>
              <Button type="submit" variant="secondary">Add break</Button>
            </form>
          </CardContent>
        </Card>
      </section>

      <section className="qr-grid">
        <QrCard title="Party Registration" path={`https://doozy-evacuate-unknown.ngrok-free.dev/register/party/${settings.partyRegistrationToken}`} />
        <QrCard title="Monster Registration" path={`https://doozy-evacuate-unknown.ngrok-free.dev/register/monster/${settings.monsterRegistrationToken}`} />
        <QrCard title="Healer Registration" path={`https://doozy-evacuate-unknown.ngrok-free.dev/register/healer/${settings.healerRegistrationToken}`} />
        <QrCard title="Admin Registration" path={`https://doozy-evacuate-unknown.ngrok-free.dev/register/admin/${settings.adminRegistrationToken}`} />
      </section>

      <section className="dashboard-grid">
        <Card>
          <CardHeader>
            <CardTitle>
              <Trophy size={18} aria-hidden /> Final Battle
            </CardTitle>
            <CardDescription>Parties are ranked by total damage.</CardDescription>
          </CardHeader>
          <CardContent className="stack">
            <form action={toggleFinalBattle} className="inline-form">
              <Label htmlFor="active">Active</Label>
              <input id="active" name="active" type="checkbox" defaultChecked={settings.finalBattleActive} />
              <Button type="submit" variant="secondary">Update</Button>
            </form>
            {finalCombats.map((combat, index) => (
              <p key={combat.id}>
                <Badge>#{index + 1}</Badge> {combat.party.name}: {combat.partyTotalDamage}
              </p>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <Megaphone size={18} aria-hidden /> Broadcast
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form action={createBroadcast} className="stack">
              <Textarea name="body" rows={3} required />
              <Button type="submit">Send</Button>
            </form>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Costume Votes</CardTitle>
        </CardHeader>
        <CardContent className="stack">
          <form action={createCostumeVote} className="inline-form">
            <Select name="category" defaultValue={CostumeCategory.MONSTER}>
              <option value={CostumeCategory.MONSTER}>Monster</option>
              <option value={CostumeCategory.PARTY}>Party</option>
              <option value={CostumeCategory.HERO}>Hero</option>
            </Select>
            <Input name="nominee" placeholder="Nominee" required />
            <Button type="submit">Vote</Button>
          </form>
          {votes.map((vote) => (
            <p className="muted" key={vote.id}>
              {vote.category}: {vote.nominee}
            </p>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}

function NumberField({ id, label, value, disabled = false }: { id: string; label: string; value: number; disabled?: boolean }) {
  return (
    <div className="field-grid">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} type="number" min={1} defaultValue={value} disabled={disabled} />
    </div>
  );
}
