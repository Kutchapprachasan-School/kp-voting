import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isAdminAuthenticated } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get('slug')?.trim() || null;

  const baseQuery = supabaseAdmin
    .from('events')
    .select('id, title, slug, is_open, show_scoreboard');

  const eventWithFlag = slug
    ? await baseQuery.eq('slug', slug).single()
    : await baseQuery.order('created_at', { ascending: false }).limit(1).single();

  let event: {
    id: string;
    title: string;
    slug: string;
    is_open: boolean;
    show_scoreboard: boolean;
  } | null = null;

  if (eventWithFlag.error && eventWithFlag.error.message?.includes('show_scoreboard')) {
    const fallbackQuery = supabaseAdmin.from('events').select('id, title, slug, is_open');
    const fallback = slug
      ? await fallbackQuery.eq('slug', slug).single()
      : await fallbackQuery.order('created_at', { ascending: false }).limit(1).single();
    if (fallback.data) {
      event = { ...fallback.data, show_scoreboard: false };
    }
  } else if (eventWithFlag.data) {
    event = {
      ...eventWithFlag.data,
      show_scoreboard: Boolean(eventWithFlag.data.show_scoreboard),
    };
  }

  if (!event) {
    return NextResponse.json({ error: 'ไม่พบข้อมูลงานประกวด' }, { status: 404 });
  }

  const isAdmin = await isAdminAuthenticated();
  if (!event.show_scoreboard && !isAdmin) {
    return NextResponse.json(
      { error: 'ยังไม่เปิดให้ดูผลคะแนนสด', hidden: true },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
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
      event: {
        id: event.id,
        title: event.title,
        slug: event.slug,
        is_open: event.is_open,
      },
      scores: scoresRes.data ?? [],
      stats: {
        totalVoters: totalVotersRes.count ?? 0,
        votedCount: votedRes.count ?? 0,
      },
      updatedAt: new Date().toISOString(),
    },
    {
      headers: {
        // ห้าม cache สาธารณะเมื่อแอดมินเป็นคนเปิดดูตอนที่ยังไม่เปิดให้คนทั่วไปดู
        'Cache-Control': event.show_scoreboard ? 's-maxage=3, stale-while-revalidate=2' : 'no-store',
      },
    }
  );
}
