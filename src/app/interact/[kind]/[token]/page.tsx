import { Handshake } from "lucide-react";
import { connectPartyToToken } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { Role } from "@/generated/prisma/enums";

export const dynamic = "force-dynamic";

type InteractionPageProps = {
  params: Promise<{ kind: string; token: string }>;
};

export default async function InteractionPage({ params }: InteractionPageProps) {
  const { kind, token } = await params;
  await requireRole(Role.PARTY);
  const host = await prisma.userSession.findUnique({
    where: { qrToken: token },
    include: { monsterProfile: true },
  });

  async function connect() {
    "use server";
    await connectPartyToToken(token);
  }

  return (
    <main className="page-shell center-shell">
      <Card>
        <CardHeader>
          <CardTitle>
            <Handshake size={20} aria-hidden /> Connect
          </CardTitle>
          <CardDescription>
            {host ? `${host.displayName} is ready as ${kind}.` : "This QR code was not found."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={connect}>
            <Button type="submit" disabled={!host}>
              {kind === "monster" ? "Start combat" : "Start healer visit"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
