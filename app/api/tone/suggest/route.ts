import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { analyzeDrift, applySuggestion } from '@/lib/learning-engine';

export async function GET(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const format = request.nextUrl.searchParams.get('format');
  if (!format) return NextResponse.json({ error: 'format required' }, { status: 400 });

  const analysis = await analyzeDrift(format);
  return NextResponse.json(analysis);
}

// POST: apply a suggestion
export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { format, slider, fromValue, toValue, driftType } = await request.json();
  if (!format || !slider) return NextResponse.json({ error: 'format and slider required' }, { status: 400 });

  const ok = await applySuggestion(format, slider, fromValue, toValue, driftType);
  if (!ok) return NextResponse.json({ error: 'Failed to apply' }, { status: 500 });

  return NextResponse.json({ ok: true });
}
