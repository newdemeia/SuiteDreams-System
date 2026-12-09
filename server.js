
require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const passport = require('passport');
const { Strategy: GoogleStrategy } = require('passport-google-oauth20');
const { Pool } = require('pg');

const {
  PORT = 3000,
  BASE_URL = 'http://localhost:3000',
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  SESSION_SECRET,
  DATABASE_URL,
  RESEND_API_KEY,
  NOTIFICATION_FROM_EMAIL,
} = process.env;

if (
  !GOOGLE_CLIENT_ID ||
  !GOOGLE_CLIENT_SECRET ||
  !SESSION_SECRET ||
  !DATABASE_URL
) {
  console.error(
    'Missing values in .env. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SESSION_SECRET, and DATABASE_URL.'
  );
  process.exit(1);
}

const pool = new Pool({
  connectionString: DATABASE_URL,
});

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: false }));

app.use(
  session({
    store: new pgSession({
      pool,
      createTableIfMissing: true,
    }),
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 24,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
  })
);

app.use(passport.initialize());
app.use(passport.session());

// ==============================
// GOOGLE AUTHENTICATION
// ==============================

passport.use(
  new GoogleStrategy(
    {
      clientID: GOOGLE_CLIENT_ID,
      clientSecret: GOOGLE_CLIENT_SECRET,
      callbackURL: `${BASE_URL}/auth/google/callback`,
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value || '';
        const picture = profile.photos?.[0]?.value || null;

        const { rows } = await pool.query(
          `INSERT INTO users
            (google_id, full_name, email, profile_picture)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (google_id)
           DO UPDATE SET
             full_name = EXCLUDED.full_name,
             email = EXCLUDED.email,
             profile_picture = EXCLUDED.profile_picture
           RETURNING *`,
          [
            profile.id,
            profile.displayName || 'Guest',
            email,
            picture,
          ]
        );

        done(null, rows[0]);
      } catch (error) {
        done(error);
      }
    }
  )
);

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM users WHERE id = $1',
      [id]
    );

    done(null, rows[0] || false);
  } catch (error) {
    done(error);
  }
});

function requireLogin(req, res, next) {
  if (req.isAuthenticated()) {
    return next();
  }

  return res.status(401).json({
    error: 'Please sign in to continue.',
  });
}

// ==============================
// ROOM INFORMATION
// ==============================

const ROOM_TYPES = {
  standard: {
    name: 'Standard Room',
    price: 2500,
    maxGuests: 2,
  },
  deluxe: {
    name: 'Deluxe Room',
    price: 3800,
    maxGuests: 3,
  },
  family: {
    name: 'Family Suite',
    price: 6200,
    maxGuests: 5,
  },
};

// ==============================
// EMAIL NOTIFICATIONS
// ==============================

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };

    return entities[character];
  });
}

async function sendNotification({
  guestName,
  email,
  reservationId,
  room,
  checkIn,
  checkOut,
  message,
}) {
  if (!email) {
    return {
      status: 'Failed',
      message: 'No guest email address is available.',
      reservationId,
      deliveryStatus: 'not_sent',
    };
  }

  if (!RESEND_API_KEY || !NOTIFICATION_FROM_EMAIL) {
    return {
      status: 'Failed',
      message:
        'Reservation saved, but email notification is not configured. Add RESEND_API_KEY and NOTIFICATION_FROM_EMAIL to .env.',
      reservationId,
      deliveryStatus: 'not_configured',
    };
  }

  const html = `
    <div style="font-family:Arial,sans-serif;color:#18342d;max-width:620px;margin:auto">
      <div style="background:#143b32;color:white;padding:28px;border-radius:16px 16px 0 0">
        <p style="letter-spacing:3px;font-size:12px">SUITEDREAMS</p>
        <h1 style="margin:0">Your stay is confirmed</h1>
      </div>
      <div style="padding:28px;border:1px solid #dce8e1;border-radius:0 0 16px 16px">
        <p>Hello ${escapeHtml(guestName)},</p>
        <p>${escapeHtml(message)}</p>
        <p><b>Reservation ID:</b> ${escapeHtml(reservationId)}</p>
        <p><b>Room:</b> ${escapeHtml(room)}</p>
        <p><b>Check-in:</b> ${escapeHtml(checkIn)}</p>
        <p><b>Check-out:</b> ${escapeHtml(checkOut)}</p>
        <p>We look forward to welcoming you.</p>
      </div>
    </div>`;

  try {
    const response = await fetch(
      'https://api.resend.com/emails',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: NOTIFICATION_FROM_EMAIL,
          to: [email],
          subject: `SuiteDreams reservation confirmed — ${reservationId}`,
          html,
        }),
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      return {
        status: 'Failed',
        message:
          data.message ||
          'The email provider rejected the notification.',
        reservationId,
        deliveryStatus: 'failed',
      };
    }

    return {
      status: 'Success',
      message: 'Notification sent successfully.',
      reservationId,
      deliveryStatus: 'accepted',
      providerId: data.id,
    };
  } catch (error) {
    console.error(
      'Email notification failed:',
      error.message
    );

    return {
      status: 'Failed',
      message: 'Could not reach the email notification service.',
      reservationId,
      deliveryStatus: 'failed',
    };
  }
}

// ==============================
// HEALTH CHECK
// ==============================

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');

    return res.json({
      status: 'ok',
      database: 'connected',
    });
  } catch (error) {
    console.error(
      'Database health check failed:',
      error.message
    );

    return res.status(503).json({
      status: 'error',
      database: 'unavailable',
      message:
        'The database connection failed. Check that PostgreSQL is running and DATABASE_URL is correct.',
    });
  }
});

// ==============================
// GOOGLE LOGIN AND LOGOUT
// ==============================

app.get(
  '/auth/google',
  passport.authenticate('google', {
    scope: ['profile', 'email'],
    prompt: 'select_account',
  })
);

app.get(
  '/auth/google/callback',
  passport.authenticate('google', {
    failureRedirect: '/?error=login_failed',
  }),
  (_req, res) => {
    res.redirect('/home');
  }
);

app.post('/logout', (req, res, next) => {
  req.logout((error) => {
    if (error) {
      return next(error);
    }

    req.session.destroy((sessionError) => {
      if (sessionError) {
        return next(sessionError);
      }

      res.clearCookie('connect.sid');
      return res.redirect('/');
    });
  });
});

// ==============================
// CURRENT USER
// ==============================

app.get('/api/me', (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({
      error: 'Not logged in.',
    });
  }

  const {
    id,
    full_name,
    email,
    profile_picture,
    created_at,
  } = req.user;

  return res.json({
    id,
    full_name,
    email,
    profile_picture,
    created_at,
  });
});

// ==============================
// AVAILABLE ROOMS
// ==============================

app.get('/api/rooms', (_req, res) => {
  return res.json(
    Object.entries(ROOM_TYPES).map(([id, room]) => ({
      id,
      ...room,
    }))
  );
});

// ==============================
// USER RESERVATIONS
// ==============================

app.get('/api/reservations', requireLogin, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT
        id,
        room_type,
        room_name,
        guests,
        check_in,
        check_out,
        total_price,
        status,
        created_at
       FROM reservations
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    return res.json(rows);
  } catch (error) {
    console.error(
      'Could not load reservations:',
      error.message
    );

    return res.status(500).json({
      error:
        'Could not load reservations. Check the database tables and server logs.',
    });
  }
});

// ==============================
// CREATE RESERVATION
// ==============================

app.post('/api/reservations', requireLogin, async (req, res) => {
  const {
    roomType,
    checkIn,
    checkOut,
    guests,
  } = req.body || {};

  const room = ROOM_TYPES[roomType];
  const guestCount = Number(guests);

  if (!room) {
    return res.status(400).json({
      error: 'Please select a valid room.',
    });
  }

  if (
    !Number.isInteger(guestCount) ||
    guestCount < 1 ||
    guestCount > room.maxGuests
  ) {
    return res.status(400).json({
      error: `This room accommodates 1–${room.maxGuests} guests.`,
    });
  }

  const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (
    typeof checkIn !== 'string' ||
    typeof checkOut !== 'string' ||
    !isoDatePattern.test(checkIn) ||
    !isoDatePattern.test(checkOut)
  ) {
    return res.status(400).json({
      error: 'Please provide valid check-in and check-out dates.',
    });
  }

  const inDate = new Date(`${checkIn}T00:00:00.000Z`);
  const outDate = new Date(`${checkOut}T00:00:00.000Z`);

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  if (
    Number.isNaN(inDate.getTime()) ||
    Number.isNaN(outDate.getTime()) ||
    inDate.toISOString().slice(0, 10) !== checkIn ||
    outDate.toISOString().slice(0, 10) !== checkOut ||
    inDate < today ||
    outDate <= inDate
  ) {
    return res.status(400).json({
      error:
        'Choose a valid check-in date and a check-out date after check-in.',
    });
  }

  const nights = Math.round(
    (outDate.getTime() - inDate.getTime()) / 86400000
  );

  if (nights > 30) {
    return res.status(400).json({
      error: 'Reservations can be up to 30 nights.',
    });
  }

  const totalPrice = nights * room.price;

  let client;
  let reservation;

  try {
    client = await pool.connect();

    await client.query('BEGIN');

    const overlap = await client.query(
      `SELECT 1
       FROM reservations
       WHERE room_type = $1
         AND status = 'confirmed'
         AND check_in < $3::date
         AND check_out > $2::date
       LIMIT 1`,
      [roomType, checkIn, checkOut]
    );

    if (overlap.rowCount > 0) {
      await client.query('ROLLBACK');

      return res.status(409).json({
        error:
          'Those dates are no longer available for this room type. Please choose different dates.',
      });
    }

    const result = await client.query(
      `INSERT INTO reservations
        (
          user_id,
          guest_name,
          guest_email,
          room_type,
          room_name,
          guests,
          check_in,
          check_out,
          nights,
          total_price,
          status
        )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'confirmed')
       RETURNING
          id,
          guest_name,
          guest_email,
          room_type,
          room_name,
          guests,
          check_in,
          check_out,
          nights,
          total_price,
          status,
          created_at`,
      [
        req.user.id,
        req.user.full_name,
        req.user.email,
        roomType,
        room.name,
        guestCount,
        checkIn,
        checkOut,
        nights,
        totalPrice,
      ]
    );

    reservation = result.rows[0];

    await client.query('COMMIT');
  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (_rollbackError) {
        // Preserve the original database error.
      }
    }

    console.error(
      'Reservation creation failed:',
      error.message
    );

    if (
      error.code === 'ECONNREFUSED' ||
      error.code === 'ENOTFOUND'
    ) {
      return res.status(503).json({
        error:
          'Cannot connect to the database. Check that PostgreSQL is running and DATABASE_URL is correct.',
      });
    }

    return res.status(500).json({
      error:
        'Could not create your reservation. Please check the database setup and try again.',
    });
  } finally {
    if (client) {
      client.release();
    }
  }

  const notification = await sendNotification({
    guestName: reservation.guest_name,
    email: reservation.guest_email,
    reservationId: `SD-${reservation.id}`,
    room: reservation.room_name,
    checkIn: String(reservation.check_in).slice(0, 10),
    checkOut: String(reservation.check_out).slice(0, 10),
    message: 'Your reservation has been created successfully.',
  });

  return res.status(201).json({
    status: 'Success',
    message: 'Reservation created successfully.',
    reservation: {
      ...reservation,
      reservation_code: `SD-${reservation.id}`,
    },
    notification,
  });
});

// ==============================
// FRONTEND ROUTES
// ==============================

app.get('/', (req, res) => {
  if (req.isAuthenticated()) {
    return res.redirect('/home');
  }

  return res.sendFile(
    path.join(__dirname, 'public', 'index.html')
  );
});

app.get('/home', requireLogin, (_req, res) => {
  return res.sendFile(
    path.join(__dirname, 'public', 'home.html')
  );
});

app.use(
  express.static(path.join(__dirname, 'public'), {
    index: false,
  })
);

// ==============================
// ERROR HANDLING
// ==============================

app.use((error, _req, res, _next) => {
  console.error('Unhandled server error:', error);

  if (res.headersSent) {
    return;
  }

  return res.status(500).json({
    error: 'An unexpected server error occurred.',
  });
});

// ==============================
// START SERVER
// ==============================

const server = app.listen(PORT, () => {
  console.log(`SuiteDreams running at ${BASE_URL}`);
});

async function shutdown() {
  server.close(async () => {
    try {
      await pool.end();
    } catch (error) {
      console.error(
        'Error closing database pool:',
        error.message
      );
    }

    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

pool.on('error', (error) => {
  console.error(
    'Unexpected PostgreSQL pool error:',
    error.message
  );
});
