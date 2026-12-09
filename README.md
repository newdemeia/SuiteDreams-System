# SuiteDreams Hotel Reservation System

SuiteDreams is a single-property hotel reservation web app built with Node.js, Express, PostgreSQL, Passport, and Google OAuth 2.0. Guests sign in with Google, browse rooms, submit reservation requests, see reservation history, and receive a notification result after booking.

## Requirements
- Node.js 18+ (Node 20+ recommended)
- PostgreSQL
- Google OAuth Web application credentials
- Optional: Resend account/API key for actual confirmation email delivery

## Setup on Windows
1. Install Node.js and PostgreSQL.
2. In pgAdmin, connect to your PostgreSQL server and create a database named `SuiteDreamsDB`.
3. Copy `.env.example` to `.env` in the project root.
   - PowerShell: `Copy-Item .env.example .env`
4. Edit `.env`. Set your PostgreSQL password in `DATABASE_URL`, Google Client ID and Secret, and a long random `SESSION_SECRET`.
5. In Google Cloud Console, configure a Web application OAuth client with this authorized redirect URI:
   `http://localhost:3000/auth/google/callback`
   Set `BASE_URL=http://localhost:3000` for local development. If Google Cloud requires a consent screen, configure it and add your Google account as a test user.
6. Install packages:
   `npm install`
7. Initialize tables:
   `npm run db:init`
8. Start the app:
   `npm start`
9. Visit `http://localhost:3000`.

## PostgreSQL
The app expects the database named in `DATABASE_URL` to already exist. `npm run db:init` creates the `users` and `reservations` tables. Express sessions are stored in PostgreSQL through `connect-pg-simple`.

If the database name has uppercase characters created with quoted identifiers in PostgreSQL, the connection string must preserve the exact identifier behavior. The simplest approach is to create the database through pgAdmin as `suitedreamsdb` (lowercase) and use the same lowercase name in `DATABASE_URL`, or use the exact existing database name.

## Reservations and notifications
- Room types and rates are validated on the server.
- Reservations are saved to PostgreSQL and tied to the signed-in Google user.
- The app checks date ranges and overlapping reservations for the same room category. This academic starter treats each room category as a single reservable unit; extend inventory logic if the property has multiple rooms of each type.
- `sendNotification()` returns a structured result with status, message, reservation ID, and delivery status.
- Actual confirmation emails are sent via Resend only when `RESEND_API_KEY` and `NOTIFICATION_FROM_EMAIL` are configured. Otherwise, the reservation remains saved and the API reports notification status `not_configured`; it does not pretend an email was delivered.

## Important security notes
- Never commit `.env` or real credentials.
- Use a verified sender domain/address with Resend.
- Google OAuth credentials must be from a Web application client and the callback URI must exactly match the one above.
- This project is an educational starter and should be security-reviewed before production deployment.
