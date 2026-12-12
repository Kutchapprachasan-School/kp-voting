import { notFound } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase-admin';
import LiveScoreboard from '@/components/LiveScoreboard';

export const dynamic = 'force-dynamic';

export default async function EventScoreboardPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const { data: event } = await supabaseAdmin
    .from('events')
    .select('id, title, slug, is_open')
    .eq('slug', slug)
    .single();

  if (!event) notFound();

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
        event,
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
