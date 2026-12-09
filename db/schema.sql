-- Users who sign in with Google
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  google_id VARCHAR(64) NOT NULL UNIQUE,
  full_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  profile_picture TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Hotel reservations. Each reservation belongs to a signed-in guest.
CREATE TABLE IF NOT EXISTS reservations (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guest_name VARCHAR(255) NOT NULL,
  guest_email VARCHAR(255) NOT NULL,
  room_type VARCHAR(32) NOT NULL CHECK (room_type IN ('standard', 'deluxe', 'family')),
  room_name VARCHAR(100) NOT NULL,
  guests INTEGER NOT NULL CHECK (guests > 0),
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  nights INTEGER NOT NULL CHECK (nights > 0),
  total_price NUMERIC(12,2) NOT NULL CHECK (total_price >= 0),
  status VARCHAR(24) NOT NULL DEFAULT 'confirmed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (check_out > check_in)
);
CREATE INDEX IF NOT EXISTS reservations_user_created_idx ON reservations(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS reservations_room_dates_idx ON reservations(room_type, check_in, check_out);
