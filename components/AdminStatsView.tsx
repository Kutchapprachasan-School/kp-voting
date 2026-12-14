'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, RefreshCw, Users } from 'lucide-react';
import ClassroomTurnoutChart from './ClassroomTurnoutChart';
import RankingBoard from './RankingBoard';
import type { ManagedCandidate } from './CandidateManager';
import type { ClassroomTurnoutRow } from '@/app/actions';

type Props = {
  eventSlug: string;
  candidates: ManagedCandidate[];
  classrooms: ClassroomTurnoutRow[];
  totalVoters: number;
  votedCount: number;
};

export default function AdminStatsView({
  eventSlug,
  candidates,
  classrooms,
  totalVoters,
  votedCount,
}: Props) {
  const router = useRouter();

  const totalVotes = useMemo(
    () => candidates.reduce((sum, c) => sum + c.total_votes, 0),
    [candidates]
  );
  const overallTurnout =
    totalVoters > 0 ? Number(((votedCount / totalVoters) * 100).toFixed(1)) : 0;

  return (
    <div className="space-y-5">
      {/* ส่วนที่ 1: สถิติการใช้สิทธิ์รายห้องเรียน */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 sm:text-base">
              <Users className="h-4 w-4 text-emerald-600" />
              สถิติการใช้สิทธิ์รายห้องเรียน ({classrooms.length} ห้อง)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              รวมทั้งหมด {votedCount.toLocaleString()} / {totalVoters.toLocaleString()} คน (
              {overallTurnout}%)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => router.refresh()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              รีเฟรชข้อมูล
            </button>
            <a
              href={`/scoreboard/${eventSlug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              <span>เปิดจอ Live Scoreboard</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {classrooms.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
            ยังไม่มีข้อมูลรายชื่อนักเรียนหรือห้องเรียนในงานนี้
          </div>
        ) : (
          <>
            <div className="mt-4">
              <ClassroomTurnoutChart classrooms={classrooms} />
            </div>
            <div className="mt-5 overflow-x-auto border-t border-slate-100 pt-4">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-3 font-semibold">ห้องเรียน</th>
                    <th className="px-3 py-2.5 text-right font-semibold">ผู้มีสิทธิ์</th>
                    <th className="px-3 py-2.5 text-right font-semibold">ใช้สิทธิ์แล้ว</th>
                    <th className="px-3 py-2.5 text-right font-semibold">ยังไม่ใช้สิทธิ์</th>
                    <th className="w-56 pl-3 py-2.5 font-semibold">ความคืบหน้า</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classrooms.map((c) => {
                    const pct = Number(c.turnout_percent || 0);
                    const barClass =
                      pct >= 80
                        ? 'bg-emerald-500'
                        : pct >= 50
                          ? 'bg-blue-500'
                          : pct > 0
                            ? 'bg-amber-500'
                            : 'bg-slate-300';
                    return (
                      <tr key={c.classroom} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-3 font-semibold text-slate-900">{c.classroom}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                          {c.total_students.toLocaleString()} คน
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-emerald-700">
                          {c.voted_count.toLocaleString()} คน
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">
                          {c.not_voted_count.toLocaleString()} คน
                        </td>
                        <td className="pl-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${barClass}`}
                                style={{ width: `${Math.min(100, pct)}%` }}
                              />
                            </div>
                            <span className="w-12 text-right font-semibold tabular-nums text-slate-700">
                              {pct.toFixed(1)}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* ส่วนที่ 2: อันดับผลคะแนน - แท่นรับรางวัล 1-3, อันดับ 4-10 มีรูป, 11+ เป็นรายการ */}
      <section className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 shadow-xs">
        <div className="mb-4">
          <h2 className="text-sm font-bold text-slate-900 sm:text-base">
            อันดับผลคะแนนโหวต ({candidates.length} รายการ)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            คะแนนรวมทั้งหมด {totalVotes.toLocaleString()} คะแนน (เห็นเฉพาะผู้ดูแลระบบจนกว่าจะเปิดแสดงสด)
          </p>
        </div>

        <RankingBoard items={candidates} theme="light" />
      </section>
    </div>
  );
}
