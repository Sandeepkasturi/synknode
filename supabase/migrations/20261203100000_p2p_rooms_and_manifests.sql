-- Zero-Storage P2P Room & Manifest Schema
-- Stores lightweight metadata only (~100 bytes/room + ~120 bytes/file),
-- keeping 500GB+ P2P transfers well under a 500MB PostgreSQL limit.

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
  file_size bigint NOT NULL CHECK (file_size > 0 AND file_size <= 5368709120), -- Hard 5GB per-file cap
  file_type text,
  file_order int NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rooms_expires ON public.rooms(expires_at);
CREATE INDEX IF NOT EXISTS idx_room_files_room_order ON public.room_files(room_id, file_order);

GRANT SELECT, INSERT, DELETE ON public.rooms TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.room_files TO anon, authenticated;
GRANT ALL ON public.rooms TO service_role;
GRANT ALL ON public.room_files TO service_role;

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rooms_select_active" ON public.rooms;
CREATE POLICY "rooms_select_active"
  ON public.rooms FOR SELECT
  TO anon, authenticated
  USING (expires_at > now());

DROP POLICY IF EXISTS "rooms_insert_all" ON public.rooms;
CREATE POLICY "rooms_insert_all"
  ON public.rooms FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "rooms_delete_all" ON public.rooms;
CREATE POLICY "rooms_delete_all"
  ON public.rooms FOR DELETE
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "room_files_select_all" ON public.room_files;
CREATE POLICY "room_files_select_all"
  ON public.room_files FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "room_files_insert_all" ON public.room_files;
CREATE POLICY "room_files_insert_all"
  ON public.room_files FOR INSERT
  TO anon, authenticated
  WITH CHECK (file_size > 0 AND file_size <= 5368709120);

DROP POLICY IF EXISTS "room_files_delete_all" ON public.room_files;
CREATE POLICY "room_files_delete_all"
  ON public.room_files FOR DELETE
  TO anon, authenticated
  USING (true);

CREATE OR REPLACE FUNCTION public.cleanup_expired_rooms()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted integer := 0;
BEGIN
  DELETE FROM public.rooms WHERE expires_at < now();
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_expired_rooms() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_rooms() TO anon, authenticated, service_role;

-- Schedule hourly cleanup via pg_cron if available
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('cleanup-expired-rooms')
    WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-expired-rooms');

    PERFORM cron.schedule(
      'cleanup-expired-rooms',
      '0 * * * *',
      'DELETE FROM public.rooms WHERE expires_at < NOW();'
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;
