import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get('slug')?.trim() || null;

  const eventQuery = supabaseAdmin
    .from('events')
    .select('id, title, slug, is_open');

  const { data: event } = slug
    ? await eventQuery.eq('slug', slug).single()
    : await eventQuery.order('created_at', { ascending: false }).limit(1).single();

  if (!event) {
    return NextResponse.json({ error: 'ไม่พบข้อมูลงานประกวด' }, { status: 404 });
  }

  const [scoresRes, totalVotersRes, votedRes] = await Promise.all([
    supabaseAdmin
      .from('candidate_scores')
      .select('id, candidate_no, name, image_url, total_votes')
      .eq('event_id', event.id)
      .order('total_votes', { ascending: false })
      .order('candidate_no', { ascending: true }),
    supabaseAdmin
      .from('eligible_voters')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', event.id),
    supabaseAdmin
      .from('eligible_voters')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', event.id)
      .eq('has_voted', true),
  ]);

  return NextResponse.json(
    {
      event,
      scores: scoresRes.data ?? [],
      stats: {
        totalVoters: totalVotersRes.count ?? 0,
        votedCount: votedRes.count ?? 0,
      },
      updatedAt: new Date().toISOString(),
    },
    {
      headers: {
        'Cache-Control': 's-maxage=3, stale-while-revalidate=2',
      },
    }
  );
}
