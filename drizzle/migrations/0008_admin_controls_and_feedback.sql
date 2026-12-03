CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT 'true'::jsonb,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.app_settings (key, value, updated_by)
VALUES ('peekhole_enabled', 'true'::jsonb, 'system')
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.platform_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_username TEXT NOT NULL DEFAULT 'Anonymous',
  device_id TEXT,
  overall_rating SMALLINT NOT NULL CHECK (overall_rating BETWEEN 1 AND 5),
  ui_feedback TEXT NOT NULL,
  animation_feedback TEXT NOT NULL,
  favorite_feature TEXT NOT NULL,
  speed_reliability TEXT NOT NULL,
  device_context TEXT NOT NULL DEFAULT 'Desktop',
  suggestions TEXT,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
