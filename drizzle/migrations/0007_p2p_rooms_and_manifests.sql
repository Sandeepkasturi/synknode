CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code varchar(12) UNIQUE NOT NULL,
  creator_device_id text,
  sender_name text,
  password_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);

CREATE TABLE IF NOT EXISTS public.room_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  file_name varchar(255) NOT NULL,
  file_size bigint NOT NULL CHECK (file_size > 0 AND file_size <= 5368709120),
  file_type text,
  file_order int NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rooms_expires ON public.rooms(expires_at);
