CREATE TABLE public.transfer_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL,
  rating smallint NOT NULL,
  rater_role text NOT NULL DEFAULT 'sender',
  transfer_reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transfer_ratings_rating_range CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT transfer_ratings_username_length CHECK (char_length(btrim(username)) BETWEEN 1 AND 64),
  CONSTRAINT transfer_ratings_role_check CHECK (rater_role IN ('sender', 'receiver'))
);

CREATE INDEX transfer_ratings_created_at_idx ON public.transfer_ratings (created_at DESC, id DESC);
CREATE INDEX transfer_ratings_username_idx ON public.transfer_ratings (username);

ALTER TABLE public.transfer_ratings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.transfer_ratings FROM PUBLIC, anon, authenticated;
GRANT INSERT ON public.transfer_ratings TO anon;
GRANT SELECT, INSERT ON public.transfer_ratings TO authenticated;
GRANT ALL ON public.transfer_ratings TO service_role;

CREATE POLICY "Visitors can submit transfer ratings"
  ON public.transfer_ratings
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    char_length(btrim(username)) BETWEEN 1 AND 64
    AND rating BETWEEN 1 AND 5
    AND rater_role IN ('sender', 'receiver')
  );

CREATE POLICY "Executive admins can read transfer ratings"
  ON public.transfer_ratings
  FOR SELECT TO authenticated
  USING (public.has_role((select auth.uid()), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.get_transfer_rating_dashboard()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'total_ratings', count(*)::integer,
    'average_rating', coalesce(round(avg(rating)::numeric, 2), 0),
    'distribution', coalesce((
      SELECT jsonb_agg(jsonb_build_object('rating', grouped.rating, 'count', grouped.rating_count) ORDER BY grouped.rating DESC)
      FROM (
        SELECT rating, count(*)::integer AS rating_count
        FROM public.transfer_ratings
        GROUP BY rating
      ) AS grouped
    ), '[]'::jsonb),
    'recent', coalesce((
      SELECT jsonb_agg(to_jsonb(recent_rows) ORDER BY recent_rows.created_at DESC, recent_rows.id DESC)
      FROM (
        SELECT id, username, rating, rater_role, transfer_reference, created_at
        FROM public.transfer_ratings
        ORDER BY created_at DESC, id DESC
        LIMIT 100
      ) AS recent_rows
    ), '[]'::jsonb)
  )
  FROM public.transfer_ratings;
$$;

REVOKE ALL ON FUNCTION public.get_transfer_rating_dashboard() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_transfer_rating_dashboard() TO authenticated;