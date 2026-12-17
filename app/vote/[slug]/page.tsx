import { notFound } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getAppSettings } from '@/lib/app-settings';
import { syncEventExpiration } from '@/lib/event-timer';
import VotingBoard from '@/components/VotingBoard';

export const dynamic = 'force-dynamic';

export default async function EventVotePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const eventWithFlag = await supabaseAdmin
    .from('events')
    .select('id, title, is_open, show_scoreboard')
    .eq('slug', slug)
    .single();

  let event: { id: string; title: string; is_open: boolean; show_scoreboard: boolean } | null =
    null;

  if (eventWithFlag.error && eventWithFlag.error.message?.includes('show_scoreboard')) {
    const fallback = await supabaseAdmin
      .from('events')
      .select('id, title, is_open')
      .eq('slug', slug)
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

  if (!event) notFound();

  const [timerState, candidatesRes, settings] = await Promise.all([
    syncEventExpiration(event),
    supabaseAdmin
      .from('candidates')
      .select('id, candidate_no, name, detail, image_url')
      .eq('event_id', event.id)
      .order('candidate_no', { ascending: true }),
    getAppSettings(),
  ]);

  return (
    <VotingBoard
      eventId={event.id}
      eventTitle={event.title}
      eventSlug={slug}
      isOpen={timerState.isOpen}
      showScoreboard={event.show_scoreboard}
      candidates={candidatesRes.data ?? []}
      schoolName={settings.schoolName}
      logoUrl={settings.logoUrl}
    />
  );
}
