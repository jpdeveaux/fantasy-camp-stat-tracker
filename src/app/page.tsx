import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ensureSettings, getGameWindow } from "@/lib/game";
import { redirectForSession } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function Home() {
  await redirectForSession();
  const settings = await ensureSettings();
  const gameWindow = await getGameWindow();

  return (
    <main className="page-shell center-shell">
      <Card className="intro-card">
        <CardHeader>
          <CardTitle>
            <ShieldCheck size={24} aria-hidden /> {settings.eventName}
          </CardTitle>
          <CardDescription>Scan a registration QR code to join the game on this device.</CardDescription>
        </CardHeader>
        <CardContent className="stack">
          <p className="muted">
            Game window: {formatDateTime(settings.startAt)} to {formatDateTime(settings.endAt)}
          </p>
          <p className="muted">
            Status:{" "}
            {gameWindow.open
              ? "Open"
              : gameWindow.activeBreak
                ? `Break: ${gameWindow.activeBreak.label}`
                : "Closed"}
          </p>
          <p className="muted">
            Registration links are printed by <code>npm run seed</code> and shown in the admin dashboard after an
            admin signs in.
          </p>
          <Link className="text-link" href="/admin">
            Already registered?
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
