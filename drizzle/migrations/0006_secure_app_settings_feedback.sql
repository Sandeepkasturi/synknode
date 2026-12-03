CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT 'true'::jsonb,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.app_settings TO anon;
GRANT SELECT, INSERT, UPDATE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "App settings are readable by everyone" ON public.app_settings;
DROP POLICY IF EXISTS "Admin controls can update settings" ON public.app_settings;
DROP POLICY IF EXISTS "Admin controls can upsert settings" ON public.app_settings;
CREATE POLICY "App settings are readable by everyone"
ON public.app_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admin controls can update settings"
ON public.app_settings FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admin controls can upsert settings"
ON public.app_settings FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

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
CREATE INDEX IF NOT EXISTS platform_feedback_created_at_idx
  ON public.platform_feedback (created_at DESC);
GRANT INSERT ON public.platform_feedback TO anon;
GRANT SELECT, INSERT ON public.platform_feedback TO authenticated;
GRANT UPDATE (is_read) ON public.platform_feedback TO authenticated;
GRANT ALL ON public.platform_feedback TO service_role;
ALTER TABLE public.platform_feedback ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can submit platform feedback" ON public.platform_feedback;
DROP POLICY IF EXISTS "Executive dashboard can read platform feedback" ON public.platform_feedback;
DROP POLICY IF EXISTS "Executive dashboard can mark feedback read" ON public.platform_feedback;
CREATE POLICY "Users can submit platform feedback"
ON public.platform_feedback FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Executive dashboard can read platform feedback"
ON public.platform_feedback FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Executive dashboard can mark feedback read"
ON public.platform_feedback FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'app_settings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.app_settings;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'platform_feedback'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.platform_feedback;
  END IF;
END $$;