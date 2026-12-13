'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, Medal, RefreshCw, Users } from 'lucide-react';
import ClassroomTurnoutChart from './ClassroomTurnoutChart';
import type { ManagedCandidate } from './CandidateManager';
import type { ClassroomTurnoutRow } from '@/app/actions';

type Props = {
  eventSlug: string;
  candidates: ManagedCandidate[];
  classrooms: ClassroomTurnoutRow[];
  totalVoters: number;
  votedCount: number;
};

function getMedalMeta(rank: number) {
  if (rank === 1) {
    return {
      label: 'เหรียญทอง',
      badge: 'bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 text-amber-950 ring-2 ring-amber-200',
      row: 'border-amber-200 bg-amber-50/50',
      bar: 'from-amber-400 to-yellow-500',
      pill: 'bg-amber-100 text-amber-800',
    };
  }
  if (rank === 2) {
    return {
      label: 'เหรียญเงิน',
      badge: 'bg-gradient-to-br from-slate-200 via-slate-300 to-slate-400 text-slate-900 ring-2 ring-slate-200',
      row: 'border-slate-200 bg-slate-50/70',
      bar: 'from-slate-400 to-slate-500',
      pill: 'bg-slate-200/80 text-slate-700',
    };
  }
  if (rank === 3) {
    return {
      label: 'เหรียญทองแดง',
      badge: 'bg-gradient-to-br from-orange-300 via-amber-500 to-orange-700 text-white ring-2 ring-orange-200',
      row: 'border-orange-200 bg-orange-50/40',
      bar: 'from-orange-400 to-amber-600',
      pill: 'bg-orange-100 text-orange-800',
    };
  }
  return {
    label: `อันดับ ${rank}`,
    badge: 'bg-slate-100 text-slate-600',
    row: 'border-slate-200/80 bg-white',
    bar: 'from-blue-500 to-indigo-500',
    pill: 'bg-slate-100 text-slate-600',
  };
}

export default function AdminStatsView({
  eventSlug,
  candidates,
  classrooms,
  totalVoters,
  votedCount,
}: Props) {
  const router = useRouter();

  const ranked = useMemo(
    () =>
      [...candidates].sort(
        (a, b) => b.total_votes - a.total_votes || a.candidate_no - b.candidate_no
      ),
    [candidates]
  );

  const totalVotes = useMemo(
    () => ranked.reduce((sum, c) => sum + c.total_votes, 0),
    [ranked]
  );
  const maxVotes = Math.max(1, ...ranked.map((c) => c.total_votes));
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

      {/* ส่วนที่ 2: อันดับผลคะแนนพร้อมเหรียญรางวัล ทอง / เงิน / ทองแดง */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 sm:text-base">
              อันดับผลคะแนนโหวต ({ranked.length} รายการ)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              คะแนนรวมทั้งหมด {totalVotes.toLocaleString()} คะแนน (เห็นเฉพาะผู้ดูแลระบบจนกว่าจะเปิดแสดงสด)
            </p>
          </div>
        </div>

        {ranked.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
            ยังไม่มีรายชื่อผู้เข้าประกวดในงานนี้
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {ranked.map((item, idx) => {
              const rank = idx + 1;
              const isPodium = rank <= 3 && item.total_votes > 0;
              const meta = getMedalMeta(isPodium ? rank : rank);
              const barWidth =
                item.total_votes > 0 ? Math.max(4, Math.round((item.total_votes / maxVotes) * 100)) : 0;
              const votePercent =
                totalVotes > 0 ? ((item.total_votes / totalVotes) * 100).toFixed(1) : '0.0';

              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-3 rounded-xl border p-3 ${
                    isPodium ? meta.row : 'border-slate-200/80 bg-white'
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl font-extrabold ${
                      isPodium ? meta.badge : 'bg-slate-100 text-slate-600'
                    }`}
                    title={isPodium ? meta.label : `อันดับ ${rank}`}
                  >
                    {isPodium ? (
                      <Medal className="h-5 w-5" strokeWidth={2.2} />
                    ) : (
                      <span className="text-sm tabular-nums">{rank}</span>
                    )}
                  </div>

                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs font-bold text-slate-400">
                        #{item.candidate_no}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="truncate text-xs font-bold text-slate-900 sm:text-sm">
                        {isPodium && (
                          <span
                            className={`mr-1.5 inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ${meta.pill}`}
                          >
                            {meta.label}
                          </span>
                        )}
                        <span className="mr-1 text-slate-500">#{item.candidate_no}</span>
                        {item.name}
                        {item.detail && (
                          <span className="ml-1.5 text-[11px] font-normal text-slate-500">
                            ({item.detail})
                          </span>
                        )}
                      </p>
                      <div className="shrink-0 text-right tabular-nums">
                        <span className="text-sm font-extrabold text-slate-900">
                          {item.total_votes.toLocaleString()}
                        </span>
                        <span className="ml-1 text-[11px] text-slate-500">({votePercent}%)</span>
                      </div>
                    </div>

                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${
                          isPodium ? meta.bar : 'from-blue-500 to-indigo-500'
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
