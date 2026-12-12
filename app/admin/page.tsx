import { supabaseAdmin } from '@/lib/supabase-admin';
import { getAppSettings } from '@/lib/app-settings';
import AdminPanel from '@/components/AdminPanel';

export const dynamic = 'force-dynamic';

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string }>;
}) {
  const params = await searchParams;

  const [{ data: events }, schoolSettings] = await Promise.all([
    supabaseAdmin
      .from('events')
      .select('id, title, slug, is_open, created_at')
      .order('created_at', { ascending: false }),
    getAppSettings(),
  ]);

  const allEvents = events ?? [];
  const activeEvent =
    allEvents.find((e) => e.id === params.eventId) ?? allEvents[0] ?? null;

  if (!activeEvent) {
    return (
      <AdminPanel
        events={[]}
        activeEvent={null}
        candidates={[]}
        schoolSettings={schoolSettings}
        stats={{ candidateCount: 0, totalVoters: 0, votedCount: 0, totalVotes: 0 }}
      />
    );
  }

  const [candidatesRes, totalVotersRes, votedRes] = await Promise.all([
    supabaseAdmin
      .from('candidate_scores')
      .select('id, candidate_no, name, detail, image_url, total_votes')
      .eq('event_id', activeEvent.id)
      .order('candidate_no', { ascending: true }),
    supabaseAdmin
      .from('eligible_voters')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', activeEvent.id),
    supabaseAdmin
      .from('eligible_voters')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', activeEvent.id)
      .eq('has_voted', true),
  ]);

  const candidates = (candidatesRes.data ?? []).map((row) => ({
    id: String(row.id),
    candidate_no: Number(row.candidate_no),
    name: String(row.name ?? ''),
    detail: row.detail ? String(row.detail) : null,
    image_url: row.image_url ? String(row.image_url) : null,
    total_votes: Number(row.total_votes ?? 0),
  }));

  const totalVotes = candidates.reduce((sum, c) => sum + c.total_votes, 0);

  return (
    <AdminPanel
      key={activeEvent.id}
      events={allEvents}
      activeEvent={activeEvent}
      candidates={candidates}
      schoolSettings={schoolSettings}
      stats={{
        candidateCount: candidates.length,
        totalVoters: totalVotersRes.count ?? 0,
        votedCount: votedRes.count ?? 0,
        totalVotes,
      }}
    />
  );
}
