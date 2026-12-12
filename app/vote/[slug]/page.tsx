import { notFound } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase-admin';
import VotingBoard from '@/components/VotingBoard';

export const dynamic = 'force-dynamic';

export default async function EventVotePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const { data: event } = await supabaseAdmin
    .from('events')
    .select('id, title, is_open')
    .eq('slug', slug)
    .single();

  if (!event) notFound();

  const { data: candidates } = await supabaseAdmin
    .from('candidates')
    .select('id, candidate_no, name, detail, image_url')
    .eq('event_id', event.id)
    .order('candidate_no', { ascending: true });

  return (
    <VotingBoard
      eventId={event.id}
      eventTitle={event.title}
      eventSlug={slug}
      isOpen={event.is_open}
      candidates={candidates ?? []}
    />
  );
}
