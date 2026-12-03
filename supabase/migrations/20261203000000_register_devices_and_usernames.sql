-- Register devices with unique case-insensitive username and IP address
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

CREATE INDEX IF NOT EXISTS registered_devices_last_seen_idx
  ON public.registered_devices (last_seen_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.registered_devices TO anon, authenticated;
GRANT ALL ON public.registered_devices TO service_role;

ALTER TABLE public.registered_devices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "registered_devices_select_all" ON public.registered_devices;
CREATE POLICY "registered_devices_select_all"
  ON public.registered_devices FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "registered_devices_insert_all" ON public.registered_devices;
CREATE POLICY "registered_devices_insert_all"
  ON public.registered_devices FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "registered_devices_update_all" ON public.registered_devices;
CREATE POLICY "registered_devices_update_all"
  ON public.registered_devices FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Atomic availability check across registered devices, authorized receivers, and active queue
CREATE OR REPLACE FUNCTION public.check_username_availability(
  p_username text,
  p_device_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean text := btrim(coalesce(p_username, ''));
  v_lower text := lower(v_clean);
  v_taken_device text;
  v_is_reserved boolean := false;
  v_is_queued boolean := false;
BEGIN
  IF length(v_clean) < 2 OR length(v_clean) > 28 THEN
    RETURN jsonb_build_object(
      'available', false,
      'reason', 'Username must be between 2 and 28 characters.',
      'normalized', v_clean
    );
  END IF;

  IF v_lower IN ('srgec', 'admin', 'system', 'synknode', 'anonymous') THEN
    RETURN jsonb_build_object(
      'available', false,
      'reason', 'This system name is reserved. Please pick another username.',
      'normalized', v_clean
    );
  END IF;

  SELECT d.device_id
    INTO v_taken_device
    FROM public.registered_devices d
    WHERE d.username_lower = v_lower
      AND (p_device_id IS NULL OR d.device_id <> p_device_id)
    LIMIT 1;

  IF v_taken_device IS NOT NULL THEN
    RETURN jsonb_build_object(
      'available', false,
      'reason', 'This username is already registered to another device.',
      'normalized', v_clean
    );
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.authorized_receivers ar
    WHERE ar.username IS NOT NULL AND lower(btrim(ar.username)) = v_lower
  ) INTO v_is_reserved;

  IF v_is_reserved THEN
    RETURN jsonb_build_object(
      'available', false,
      'reason', 'This username belongs to an authorized receiver.',
      'normalized', v_clean
    );
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.pending_transfers pt
    WHERE pt.downloaded = false
      AND lower(btrim(pt.sender_name)) = v_lower
      AND NOT EXISTS (
        SELECT 1 FROM public.registered_devices rd
        WHERE rd.device_id = p_device_id AND rd.username_lower = v_lower
      )
  ) INTO v_is_queued;

  IF v_is_queued THEN
    RETURN jsonb_build_object(
      'available', false,
      'reason', 'Someone is currently active in the queue with this username.',
      'normalized', v_clean
    );
  END IF;

  RETURN jsonb_build_object(
    'available', true,
    'reason', 'Username is available!',
    'normalized', v_clean
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_username_availability(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_username_availability(text, text) TO anon, authenticated;

-- Atomic device + username registration / rename
CREATE OR REPLACE FUNCTION public.register_device_identity(
  p_device_id text,
  p_username text,
  p_ip_address text DEFAULT NULL,
  p_avatar_id text DEFAULT 'avatar-1',
  p_device_label text DEFAULT NULL,
  p_user_agent text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean text := btrim(coalesce(p_username, ''));
  v_check jsonb;
  v_row public.registered_devices;
BEGIN
  IF p_device_id IS NULL OR length(btrim(p_device_id)) < 4 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'Invalid device identifier.');
  END IF;

  v_check := public.check_username_availability(v_clean, p_device_id);
  IF coalesce((v_check->>'available')::boolean, false) = false THEN
    RETURN jsonb_build_object('ok', false, 'reason', coalesce(v_check->>'reason', 'Username unavailable.'));
  END IF;

  INSERT INTO public.registered_devices (
    device_id, username, ip_address, avatar_id, device_label, user_agent, last_seen_at, updated_at
  )
  VALUES (
    btrim(p_device_id),
    v_clean,
    NULLIF(btrim(coalesce(p_ip_address, '')), ''),
    coalesce(NULLIF(btrim(p_avatar_id), ''), 'avatar-1'),
    NULLIF(btrim(coalesce(p_device_label, '')), ''),
    left(coalesce(p_user_agent, ''), 500),
    now(),
    now()
  )
  ON CONFLICT (device_id) DO UPDATE SET
    username = EXCLUDED.username,
    ip_address = COALESCE(EXCLUDED.ip_address, public.registered_devices.ip_address),
    avatar_id = EXCLUDED.avatar_id,
    device_label = COALESCE(EXCLUDED.device_label, public.registered_devices.device_label),
    user_agent = COALESCE(NULLIF(EXCLUDED.user_agent, ''), public.registered_devices.user_agent),
    last_seen_at = now(),
    updated_at = now()
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'ok', true,
    'device', to_jsonb(v_row)
  );
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object(
    'ok', false,
    'reason', 'This username was just claimed by another device. Please try another.'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.register_device_identity(text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_device_identity(text, text, text, text, text, text) TO anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'registered_devices'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.registered_devices;
  END IF;
END $$;
