CREATE OR REPLACE FUNCTION get_gsc_timeseries(
  p_start date, p_end date, p_country text DEFAULT '', p_device text DEFAULT ''
)
RETURNS TABLE(date date, clicks bigint, impressions bigint, ctr numeric, position numeric)
LANGUAGE sql STABLE AS $$
  SELECT
    date,
    SUM(clicks)::bigint,
    SUM(impressions)::bigint,
    CASE WHEN SUM(impressions) > 0 THEN ROUND(SUM(clicks)::numeric / SUM(impressions) * 100, 2) ELSE 0 END,
    ROUND(AVG(position)::numeric, 1)
  FROM gsc_data
  WHERE date >= p_start AND date <= p_end
    AND (p_country = '' OR country = p_country)
    AND (p_device = '' OR device = p_device)
  GROUP BY date
  ORDER BY date;
$$;

CREATE OR REPLACE FUNCTION get_gsc_pages(
  p_start date, p_end date, p_country text DEFAULT '', p_device text DEFAULT ''
)
RETURNS TABLE(page text, clicks bigint, impressions bigint, ctr numeric, position numeric)
LANGUAGE sql STABLE AS $$
  SELECT
    page,
    SUM(clicks)::bigint,
    SUM(impressions)::bigint,
    CASE WHEN SUM(impressions) > 0 THEN ROUND(SUM(clicks)::numeric / SUM(impressions) * 100, 2) ELSE 0 END,
    ROUND(AVG(position)::numeric, 1)
  FROM gsc_data
  WHERE date >= p_start AND date <= p_end
    AND (p_country = '' OR country = p_country)
    AND (p_device = '' OR device = p_device)
  GROUP BY page
  ORDER BY SUM(clicks) DESC
  LIMIT 100;
$$;
