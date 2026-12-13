import Link from 'next/link';
import { Lock } from 'lucide-react';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isAdminAuthenticated } from '@/lib/admin-auth';
import LiveScoreboard from '@/components/LiveScoreboard';

export const dynamic = 'force-dynamic';

export default async function ScoreboardPage() {
  const eventWithFlag = await supabaseAdmin
    .from('events')
    .select('id, title, slug, is_open, show_scoreboard')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  let event: {
    id: string;
    title: string;
    slug: string;
    is_open: boolean;
    show_scoreboard: boolean;
  } | null = null;

  if (eventWithFlag.error && eventWithFlag.error.message?.includes('show_scoreboard')) {
    const fallback = await supabaseAdmin
      .from('events')
      .select('id, title, slug, is_open')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();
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
    return <div className="p-10 text-center text-slate-500">ยังไม่มีข้อมูลงานประกวด</div>;
  }

  const isAdmin = await isAdminAuthenticated();
  if (!event.show_scoreboard && !isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-6 text-center text-white">
        <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/70 p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800 text-amber-400">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-bold">{event.title}</h1>
          <p className="mt-2 text-sm text-slate-400">
            ผู้ดูแลระบบยังไม่เปิดให้ดูผลคะแนนสดในขณะนี้
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              href={`/vote/${event.slug}`}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              กลับไปหน้าโหวต
            </Link>
            <Link
              href="/admin"
              className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              สำหรับผู้ดูแลระบบ
            </Link>
          </div>
        </div>
      </div>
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

  return (
    <LiveScoreboard
      initialData={{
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
      }}
    />
  );
}
