CREATE TABLE IF NOT EXISTS public.registered_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id text NOT NULL UNIQUE,
  username text NOT NULL,
  username_lower text GENERATED ALWAYS AS (lower(btrim(username))) STORED,
  ip_address text,
  avatar_id text NOT NULL DEFAULT 'avatar-1',
  device_label text,
  user_agent text,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT registered_devices_username_unique UNIQUE (username_lower)
);
