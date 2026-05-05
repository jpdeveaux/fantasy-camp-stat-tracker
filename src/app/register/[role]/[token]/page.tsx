import { notFound } from "next/navigation";
import { registerFromQr } from "@/app/actions";
import { PartyRegistrationFields } from "@/components/party-registration-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/field";
import { ensureSettings } from "@/lib/game";

export const dynamic = "force-dynamic";

type RegisterPageProps = {
  params: Promise<{ role: string; token: string }>;
};

export default async function RegisterPage({ params }: RegisterPageProps) {
  const { role, token } = await params;
  const settings = await ensureSettings();

  if (!["party", "monster", "healer", "admin"].includes(role)) notFound();
  if (!tokenMatches(role, token, settings)) notFound();

  return (
    <main className="page-shell center-shell">
      <Card className="wide-card">
        <CardHeader>
          <CardTitle>{registrationTitle(role)}</CardTitle>
          <CardDescription>Set up this device for Fantasy Camp.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={registerFromQr} className="stack" encType="multipart/form-data">
            <input type="hidden" name="role" value={role} />
            <input type="hidden" name="token" value={token} />
            {role === "party" ? (
              <PartyRegistrationFields
                heroCount={settings.heroCount}
                startingPoints={settings.heroStartingPoints}
                statMin={settings.heroStatMin}
                statMax={settings.heroStatMax}
              />
            ) : role === "monster" ? (
              <MonsterFields />
            ) : (
              <ProfileFields label={role === "admin" ? "Admin name" : "Healer name"} />
            )}
            <Button type="submit">Register</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

function MonsterFields() {
  return (
    <>
      <ProfileFields label="Monster name" />
      <div className="field-grid">
        <Label htmlFor="hp">Hit points</Label>
        <Input id="hp" name="hp" type="number" min={1} defaultValue={50} required />
      </div>
    </>
  );
}

function ProfileFields({ label }: { label: string }) {
  return (
    <>
      <div className="field-grid">
        <Label htmlFor="name">{label}</Label>
        <Input id="name" name="name" required />
      </div>
      <div className="field-grid">
        <Label htmlFor="photo">Photo</Label>
        <Input id="photo" name="photo" type="file" accept="image/*" />
      </div>
    </>
  );
}

function registrationTitle(role: string) {
  if (role === "party") return "Register Party";
  if (role === "monster") return "Register Monster";
  if (role === "healer") return "Register Healer";
  return "Register Admin";
}

function tokenMatches(role: string, token: string, settings: Awaited<ReturnType<typeof ensureSettings>>) {
  return (
    (role === "party" && token === settings.partyRegistrationToken) ||
    (role === "monster" && token === settings.monsterRegistrationToken) ||
    (role === "healer" && token === settings.healerRegistrationToken) ||
    (role === "admin" && token === settings.adminRegistrationToken)
  );
}
