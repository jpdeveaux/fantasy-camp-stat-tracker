# Fantasy Camp Stat Tracker

Next.js 16 app for tracking Fantasy Camp hit points, monster damage, healer visits, battle-bead stat releases, and final-battle scoring.

## Setup

1. Point `.env` at your Postgres database.

```bash
DATABASE_URL="postgresql://user:password@host:5432/fantasy_camp?schema=public"
APP_BASE_URL="http://localhost:3000"
```

2. Create the database tables and seed the game settings.

```bash
npm run prisma:migrate
npm run seed
```

The seed prints the four secret registration links for party, monster, healer, and admin. After an admin registers, the admin dashboard shows QR codes for those same registration links.

3. Start the app.

```bash
npm run dev
```

## Game Flow

- Parties register five heroes by default, each with 20 points split between health and attack.
- Monsters and healers each get their own QR code after registration.
- A party scans a monster QR to start combat, or a healer QR to start a healer visit.
- Monsters and healers are occupied until the active interaction ends.
- Combat records each hero hit/miss and each monster damage entry.
- Combat ends only when the monster reaches 0 HP or every hero reaches 0 HP.
- Healers enter bead count; the party receives `beads * pointsPerBead` pending stat points.
- Final battle can be toggled by admin and ranks parties by total damage dealt.
