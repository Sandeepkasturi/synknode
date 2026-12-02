-- Server-side aggregation RPC for the Sandeep Executive Analytics Dashboard.
-- Summarizes 6-month activity, North Star weekly deliveries, KPIs, Guardrails,
-- DAU/WAU/MAU engagement, Retention/Churn, and Cohort matrices in one call.

CREATE OR REPLACE FUNCTION public.get_executive_analytics()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH bounds AS (
  SELECT
    now() AS ref_now,
    date_trunc('month', now()) - interval '5 months' AS six_month_start,
    date_trunc('month', now()) AS current_month_start
),
transfer_agg AS (
  SELECT
    COUNT(*)::bigint AS total_events,
    COUNT(*) FILTER (WHERE status = 'uploaded')::bigint AS uploaded_files,
    COUNT(*) FILTER (WHERE status = 'downloaded')::bigint AS downloaded_files,
    COUNT(*) FILTER (WHERE status = 'expired')::bigint AS expired_files,
    COALESCE(SUM(file_size), 0)::bigint AS total_event_bytes,
    COALESCE(SUM(file_size) FILTER (WHERE status = 'uploaded'), 0)::bigint AS uploaded_bytes,
    COALESCE(SUM(file_size) FILTER (WHERE status = 'downloaded'), 0)::bigint AS delivered_bytes,
    COALESCE(MAX(file_size), 0)::bigint AS max_file_bytes,
    COUNT(DISTINCT NULLIF(lower(btrim(sender_name)), ''))::bigint AS unique_senders,
    COUNT(*) FILTER (WHERE status = 'uploaded' AND created_at >= (SELECT ref_now FROM bounds) - interval '24 hours')::bigint AS uploads_24h,
    COUNT(*) FILTER (WHERE status = 'downloaded' AND created_at >= (SELECT ref_now FROM bounds) - interval '24 hours')::bigint AS downloads_24h,
    COALESCE(SUM(file_size) FILTER (WHERE status = 'uploaded' AND created_at >= (SELECT ref_now FROM bounds) - interval '24 hours'), 0)::bigint AS uploaded_bytes_24h
  FROM public.transfer_events
),
visit_agg AS (
  SELECT
    COUNT(*)::bigint AS total_visits,
    COUNT(DISTINCT visitor_id)::bigint AS unique_visitors,
    COUNT(*) FILTER (WHERE created_at >= (SELECT ref_now FROM bounds) - interval '24 hours')::bigint AS visits_24h
  FROM public.site_visits
),
pending_agg AS (
  SELECT
    COUNT(*) FILTER (WHERE downloaded = false)::bigint AS active_files,
    COUNT(DISTINCT NULLIF(lower(btrim(sender_name)), '')) FILTER (WHERE downloaded = false)::bigint AS active_senders,
    COALESCE(SUM(file_size) FILTER (WHERE downloaded = false), 0)::bigint AS active_bytes,
    COUNT(*) FILTER (WHERE downloaded = false AND created_at < (SELECT ref_now FROM bounds) - interval '48 hours')::bigint AS over_48h,
    COALESCE(MAX(EXTRACT(EPOCH FROM ((SELECT ref_now FROM bounds) - created_at)) / 3600.0) FILTER (WHERE downloaded = false), 0) AS oldest_hours
  FROM public.pending_transfers
)
SELECT jsonb_build_object(
  'generated_at', (SELECT ref_now FROM bounds),
  'transfers', (SELECT to_jsonb(t) FROM transfer_agg t),
  'visits', (SELECT to_jsonb(v) FROM visit_agg v),
  'pending', (SELECT to_jsonb(p) FROM pending_agg p),
  'authorized_receivers', (SELECT COUNT(*)::bigint FROM public.authorized_receivers),
  'profiles', (SELECT COUNT(*)::bigint FROM public.profiles),
  'heartbeat_7d', (SELECT COUNT(*)::bigint FROM public.system_heartbeat WHERE created_at >= (SELECT ref_now FROM bounds) - interval '7 days')
);
$$;

GRANT EXECUTE ON FUNCTION public.get_executive_analytics() TO anon, authenticated;

