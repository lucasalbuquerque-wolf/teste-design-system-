import { createAdminClient } from './supabase-admin';

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GSC_API_BASE = 'https://www.googleapis.com/webmasters/v3';

interface GscTokens {
  access_token: string;
  refresh_token: string;
  expiry: string; // ISO date
}

// Get fresh access token, refreshing if expired
export async function getGscAccessToken(): Promise<string> {
  const admin = createAdminClient();
  const { data: settings } = await admin.from('settings')
    .select('gsc_tokens, gsc_property')
    .limit(1)
    .maybeSingle();

  if (!settings?.gsc_tokens) throw new Error('GSC not connected');

  const tokens = settings.gsc_tokens as GscTokens;
  const expiry = new Date(tokens.expiry);
  const now = new Date();

  // Token still valid (with 5 min buffer)
  if (expiry.getTime() - now.getTime() > 5 * 60 * 1000) {
    return tokens.access_token;
  }

  // Refresh token — read credentials from settings first, env as fallback
  const { data: creds } = await admin.from('settings').select('gsc_client_id, gsc_client_secret').limit(1).maybeSingle();
  const clientId = creds?.gsc_client_id || process.env.GOOGLE_CLIENT_ID;
  const clientSecret = creds?.gsc_client_secret || process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) throw new Error('Google OAuth credentials not configured');

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: tokens.refresh_token,
      grant_type: 'refresh_token',
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`Token refresh failed: ${err.error_description || err.error || res.status}`);
  }

  const data = await res.json();
  const newTokens: GscTokens = {
    access_token: data.access_token,
    refresh_token: tokens.refresh_token, // refresh_token doesn't change on refresh
    expiry: new Date(Date.now() + data.expires_in * 1000).toISOString(),
  };

  // Save refreshed tokens
  await admin.from('settings')
    .update({ gsc_tokens: newTokens, updated_at: new Date().toISOString() })
    .not('id', 'is', null); // update the singleton

  return newTokens.access_token;
}

// Get the configured GSC property
export async function getGscProperty(): Promise<string> {
  const admin = createAdminClient();
  const { data } = await admin.from('settings').select('gsc_property').limit(1).maybeSingle();
  if (!data?.gsc_property) throw new Error('GSC property not configured');
  return data.gsc_property;
}

// Query GSC Search Analytics API
export async function queryGsc(params: {
  startDate: string;
  endDate: string;
  dimensions: string[];
  rowLimit?: number;
  startRow?: number;
  filters?: { dimension: string; operator: string; expression: string }[];
}) {
  const accessToken = await getGscAccessToken();
  const property = await getGscProperty();

  // Property must be URL-encoded for the API
  const encodedProperty = encodeURIComponent(property);

  const body: Record<string, unknown> = {
    startDate: params.startDate,
    endDate: params.endDate,
    dimensions: params.dimensions,
    rowLimit: params.rowLimit || 5000,
    startRow: params.startRow || 0,
  };

  if (params.filters?.length) {
    body.dimensionFilterGroups = [{
      filters: params.filters.map(f => ({
        dimension: f.dimension,
        operator: f.operator,
        expression: f.expression,
      })),
    }];
  }

  const res = await fetch(
    `${GSC_API_BASE}/sites/${encodedProperty}/searchAnalytics/query`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`GSC API error: ${err.error?.message || res.status}`);
  }

  return res.json();
}
