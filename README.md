# Secret Santa 🎅

Installable web app (PWA) for an office Secret Santa. Next.js on Vercel, Postgres on Neon. Both free tiers.

## Features

- Admin pastes names; app generates usernames and one-time passwords (CSV download). Users must change the password on first login.
- Each user spins a wheel once. The server picks: nobody draws themself, everyone is drawn exactly once (DB unique index + dead-end avoidance).
- Wishlist (max 5 items). A user sees only their giftee's wishlist.
- "Gift purchased" toggle. Admin sees status for everyone.
- **Superadmin** (one account): the only role that sees pairings. Chooses who gets whom, or uses random draw / redraw / reset for all or one person.
- **Admin**: participants and passwords, all wishlists, notices, venue/date, banned items, and progress (spun / bought) without any pairing info.
- Home: countdown to the reveal, venue, latest news, banned items.
- PWA: manifest, icons, service worker with offline page.

## Deploy (free)

1. Push this folder to GitHub, then import it at <https://vercel.com/new> (Hobby plan).
2. In the project: **Storage / Marketplace → Neon (free plan)** → connect to the project. This sets `DATABASE_URL`.
   Or with the CLI: `vercel install neon`.
3. Add environment variables (Production, Preview): `SESSION_SECRET` (32+ random chars), `ADMIN_PASSWORD`, `SUPERADMIN_PASSWORD`, optionally `ADMIN_USERNAME` (default `admin`) and `SUPERADMIN_USERNAME` (default `superadmin`).
4. Deploy. Tables and the admin account are created on the first request.
5. Sign in as admin → **Participants** → paste names → download the credentials CSV and share each person's login privately.

## Local dev

```bash
npm install
cp .env.example .env.local   # fill in values (a free Neon DB works locally too)
npm run dev
npm test
```

## Notes

- Passwords are bcrypt-hashed; reset one from Admin → Participants. Login locks for 10 min after 5 wrong tries.
- Deleting a participant makes anyone who drew them spin again.
- Neon free tier auto-suspends when idle; the first request after a pause is slower (~1 s).
