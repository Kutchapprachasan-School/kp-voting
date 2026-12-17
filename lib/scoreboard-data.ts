import type { ClassroomTurnoutRow } from '@/app/actions';
import { syncEventExpiration } from '@/lib/event-timer';
import { supabaseAdmin } from '@/lib/supabase-admin';

export type ScoreboardEvent = {
  id: string;
  title: string;
  slug: string;
  is_open: boolean;
  closesAt?: string | null;
};

export type ScoreItem = {
  id: string;
  candidate_no: number;
  name: string;
  detail?: string | null;
  image_url: string | null;
  total_votes: number;
};

export type ScoreboardPayload = {
  event: ScoreboardEvent;
  scores: ScoreItem[];
  classrooms: ClassroomTurnoutRow[];
  stats: { totalVoters: number; votedCount: number };
  updatedAt: string;
};

/**
 * ดึงสถิติการใช้สิทธิ์รายห้องเรียนของงานประกวด และเรียงลำดับห้องแบบตัวเลขธรรมชาติ
 */
export async function fetchClassroomTurnout(eventId: string): Promise<ClassroomTurnoutRow[]> {
  const { data } = await supabaseAdmin.rpc('get_classroom_turnout', { p_event_id: eventId });

  return ((data ?? []) as Record<string, unknown>[])
    .map((row) => ({
      classroom: String(row.classroom ?? 'ไม่ระบุห้องเรียน'),
      total_students: Number(row.total_students ?? 0),
      voted_count: Number(row.voted_count ?? 0),
      not_voted_count: Number(row.not_voted_count ?? 0),
      turnout_percent: Number(row.turnout_percent ?? 0),
    }))
    .sort((a, b) => {
      if (a.classroom === 'ไม่ระบุห้องเรียน') return 1;
      if (b.classroom === 'ไม่ระบุห้องเรียน') return -1;
      return a.classroom.localeCompare(b.classroom, 'th', { numeric: true });
    });
}

/**
 * ดึงข้อมูลครบชุดสำหรับหน้า Live Scoreboard (คะแนน, สถิติรวม, สถิติรายห้องเรียน)
 */
export async function fetchScoreboardPayload(event: ScoreboardEvent): Promise<ScoreboardPayload> {
  const [timerState, scoresRes, totalVotersRes, votedRes, classrooms] = await Promise.all([
    syncEventExpiration(event),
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
    fetchClassroomTurnout(event.id),
  ]);

  return {
    event: {
      ...event,
      is_open: timerState.isOpen,
      closesAt: timerState.closesAt,
    },
    scores: (scoresRes.data ?? []) as ScoreItem[],
    classrooms,
    stats: {
      totalVoters: totalVotersRes.count ?? 0,
      votedCount: votedRes.count ?? 0,
    },
    updatedAt: new Date().toISOString(),
  };
}
