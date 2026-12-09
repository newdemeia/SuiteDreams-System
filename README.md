# SuiteDreams — Hotel Reservation System

SuiteDreams is a web-based hotel reservation system designed to simplify the process of browsing hotel rooms, managing reservations, and handling guest bookings. It uses a Node.js and Express backend with PostgreSQL for data storage and integrates third-party services for authentication and email notifications.

## Features

- **User Authentication:** Google OAuth 2.0 integration for signing in with a Google account.
- **Room Reservations:** Browse available rooms and create hotel reservations.
- **Reservation Management:** Store and manage booking details, including guest information, reservation dates, and status.
- **PostgreSQL Database:** Persist user accounts, room information, and reservation records.
- **Email Notifications:** Send reservation confirmation emails using the Resend API.
- **Responsive Interface:** Web interface designed for convenient access across different screen sizes.
- **Session Management:** Maintain authenticated user sessions.

## Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Web page structure |
| CSS3 | Styling and responsive layout |
| JavaScript | Frontend interactions |
| Node.js | JavaScript runtime |
| Express.js | Backend web framework and API routes |
| PostgreSQL | Relational database |
| Passport.js / Google OAuth | Authentication |
| Resend | Email notifications |
| dotenv | Environment variable configuration |

## Project Structure

```text
SuiteDreams-Reservation/
├── db/
│   ├── init.js
│   └── schema.sql
├── public/
│   ├── app.js
│   ├── home.html
│   ├── index.html
│   └── style.css
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
└── server.js
```

## Prerequisites

Before running the project, install:

- [Node.js](https://nodejs.org/)
- [PostgreSQL](https://www.postgresql.org/)
- [Git](https://git-scm.com/)

You will also need Google OAuth credentials and a Resend API key if you want to use the corresponding integrations.

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/newdemeia/SuiteDreams-System.git
cd SuiteDreams-System
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project's root directory using `.env.example` as your template.

Configure the environment variables required by your application, including the following examples:

```dotenv
PORT=3000
BASE_URL=http://localhost:3000

SESSION_SECRET=your_session_secret
DATABASE_URL=your_database_connection_string

GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

RESEND_API_KEY=your_resend_api_key
NOTIFICATION_FROM_EMAIL=onboarding@resend.dev
```

Replace the example values with your own credentials. Check `server.js` for the exact environment variable names and required configuration.

**Security:** Never upload your actual `.env` file, passwords, API keys, OAuth secrets, or database credentials to GitHub.

### 4. Set up the database

Create a PostgreSQL database and configure `DATABASE_URL` in your `.env` file.

Initialize the database using the project's setup script, if configured:

```bash
npm run db:init
```

If this script is not defined in `package.json`, follow the database initialization instructions in `db/init.js` and `db/schema.sql`.

### 5. Configure Google Authentication

1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a Google Cloud project.
3. Configure the OAuth consent screen.
4. Create OAuth client credentials for a web application.
5. Add the authorized redirect URI expected by your application.
6. Place your Google OAuth client ID and client secret in `.env`.

The redirect URI must match the route configured in your backend.

### 6. Configure email notifications

1. Create or sign in to your account on [Resend](https://resend.com/).
2. Generate an API key.
3. Add the key to `RESEND_API_KEY` in `.env`.
4. Configure `NOTIFICATION_FROM_EMAIL` with a permitted sender address.

For testing, Resend's onboarding sender may be used subject to its account and recipient restrictions. For production, verify your own sending domain and use an authorized sender address.

### 7. Start the application

Run the start script defined in `package.json`:

```bash
npm start
```

If the server starts successfully, open:

http://localhost:3000

The port and startup command may vary according to your project configuration.

## Environment Variables

| Variable | Description |
|---|---|
| `PORT` | Port used by the Express server |
| `BASE_URL` | Base URL of the application |
| `SESSION_SECRET` | Secret used for session security |
| `DATABASE_URL` | PostgreSQL connection string |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `RESEND_API_KEY` | Resend API key for email notifications |
| `NOTIFICATION_FROM_EMAIL` | Sender address for reservation emails |

## Security Considerations

- Keep `.env` excluded from Git using `.gitignore`.
- Use environment variables for sensitive credentials.
- Use HTTPS and secure cookie settings in production.
- Validate reservation inputs on the server.
- Protect authenticated routes and database operations.
- Configure appropriate access controls for reservation data.
- Never commit real API keys, passwords, or OAuth client secrets.

## Future Improvements

Potential enhancements include:

- An administrative dashboard for managing rooms and reservations.
- Online payment integration.
- Room availability calendars.
- Reservation cancellation and modification features.
- Improved reporting and booking analytics.
- Deployment to a production hosting platform.

## Author and Repository

**Project:** SuiteDreams Hotel Reservation System

**GitHub Repository:** https://github.com/newdemeia/SuiteDreams-System

## License

This project is intended for educational and development purposes. Add a license file if you plan to distribute or reuse the project under specific licensing terms.
