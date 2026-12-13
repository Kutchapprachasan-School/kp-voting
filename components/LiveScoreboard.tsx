'use client';

import { useEffect, useState } from 'react';
import { Medal } from 'lucide-react';

type ScoreItem = {
  id: string;
  candidate_no: number;
  name: string;
  image_url: string | null;
  total_votes: number;
};

type ScoreboardPayload = {
  event: { id: string; title: string; slug: string; is_open: boolean };
  scores: ScoreItem[];
  stats: { totalVoters: number; votedCount: number };
  updatedAt: string;
};

export default function LiveScoreboard({ initialData }: { initialData: ScoreboardPayload }) {
  const [data, setData] = useState<ScoreboardPayload>(initialData);
  const [hideScores, setHideScores] = useState(false); // โหมดลุ้นผลช่วงท้าย
  const [revoked, setRevoked] = useState(false);

  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/scoreboard?slug=${encodeURIComponent(data.event.slug)}`, {
          cache: 'no-store',
        });
        if (res.status === 403) {
          setRevoked(true);
          return;
        }
        if (res.ok) {
          const next: ScoreboardPayload = await res.json();
          setData(next);
          setRevoked(false);
        }
      } catch {
        // ข้ามรอบที่เน็ตสะดุด แล้วรออัปเดตรอบถัดไปอัตโนมัติ
      }
    }, 5000);

    return () => clearInterval(timer);
  }, [data.event.slug]);

  if (revoked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-6 text-center text-white">
        <div className="max-w-md space-y-3 rounded-3xl border border-slate-800 bg-slate-900/70 p-8">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
            ปิดการแสดงผลชั่วคราว
          </p>
          <h1 className="text-xl font-extrabold">{data.event.title}</h1>
          <p className="text-sm text-slate-300">
            ผู้ดูแลระบบปิดการแสดงผลคะแนนสดแล้ว กรุณารอการประกาศผลจากผู้จัดงาน
          </p>
        </div>
      </div>
    );
  }

  const maxVotes = Math.max(1, ...data.scores.map((s) => s.total_votes));
  const totalVotesCast = data.scores.reduce((sum, s) => sum + s.total_votes, 0);
  const turnout =
    data.stats.totalVoters > 0
      ? Math.round((data.stats.votedCount / data.stats.totalVoters) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-white lg:p-10">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* แถบหัวเรื่องและสถิติรวม */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-3">
              <span
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold ${
                  data.event.is_open
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    data.event.is_open ? 'animate-pulse bg-emerald-400' : 'bg-rose-400'
                  }`}
                />
                {data.event.is_open ? 'LIVE VOTING' : 'ปิดรับโหวตแล้ว'}
              </span>
              <span className="text-sm text-slate-400">
                ใช้สิทธิ์แล้ว {data.stats.votedCount.toLocaleString()} /{' '}
                {data.stats.totalVoters.toLocaleString()} คน ({turnout}%)
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight lg:text-4xl">
              {data.event.title}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setHideScores((prev) => !prev)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
          >
            {hideScores ? 'เปิดแสดงผลคะแนน' : 'ซ่อนคะแนน (โหมดลุ้นรางวัล)'}
          </button>
        </header>

        {/* โหมดซ่อนผลคะแนนก่อนประกาศรางวัล */}
        {hideScores ? (
          <div className="flex min-h-[55vh] flex-col items-center justify-center rounded-3xl border border-slate-800 bg-slate-900/60 p-10 text-center">
            <p className="text-sm font-semibold uppercase tracking-widest text-amber-400">
              Suspense Mode
            </p>
            <h2 className="mt-3 text-4xl font-extrabold lg:text-5xl">
              กำลังรวบรวมคะแนนโค้งสุดท้าย
            </h2>
            <p className="mt-4 text-xl text-slate-300">
              ยอดโหวตสะสมขณะนี้{' '}
              <span className="font-bold text-amber-300">{totalVotesCast.toLocaleString()}</span>{' '}
              คะแนน
            </p>
          </div>
        ) : data.scores.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-700 bg-slate-900/40 p-16 text-center text-slate-400">
            ยังไม่มีรายชื่อผู้เข้าประกวดในระบบ
          </div>
        ) : (
          /* รายการอันดับและกราฟแท่งคะแนนสด */
          <div className="space-y-3">
            {data.scores.map((item, idx) => {
              const rank = idx + 1;
              const isPodium = rank <= 3 && item.total_votes > 0;
              const barWidth = Math.max(4, Math.round((item.total_votes / maxVotes) * 100));
              const votePercent =
                totalVotesCast > 0 ? ((item.total_votes / totalVotesCast) * 100).toFixed(1) : '0.0';

              const barColor =
                rank === 1
                  ? 'from-amber-400 to-yellow-500'
                  : rank === 2
                    ? 'from-slate-300 to-slate-400'
                    : rank === 3
                      ? 'from-orange-400 to-amber-600'
                      : 'from-blue-500 to-indigo-500';

              const medalLabel =
                rank === 1 ? 'เหรียญทอง' : rank === 2 ? 'เหรียญเงิน' : rank === 3 ? 'เหรียญทองแดง' : '';

              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-4 rounded-2xl border p-3.5 transition-all duration-500 ${
                    rank === 1 && item.total_votes > 0
                      ? 'border-amber-400/50 bg-amber-500/10'
                      : rank === 2 && item.total_votes > 0
                        ? 'border-slate-500/50 bg-slate-400/10'
                        : rank === 3 && item.total_votes > 0
                          ? 'border-orange-400/40 bg-orange-500/10'
                          : 'border-slate-800 bg-slate-900/70'
                  }`}
                >
                  {/* อันดับ / เหรียญรางวัล */}
                  <div
                    title={isPodium ? `อันดับ ${rank} (${medalLabel})` : `อันดับ ${rank}`}
                    className={`relative flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl font-extrabold ${
                      isPodium && rank === 1
                        ? 'bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 text-amber-950 ring-2 ring-amber-300/60'
                        : isPodium && rank === 2
                          ? 'bg-gradient-to-br from-slate-200 via-slate-300 to-slate-400 text-slate-900 ring-2 ring-slate-300/50'
                          : isPodium && rank === 3
                            ? 'bg-gradient-to-br from-orange-300 via-amber-500 to-orange-700 text-white ring-2 ring-orange-300/50'
                            : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {isPodium ? (
                      <>
                        <Medal className="h-5 w-5" strokeWidth={2.3} />
                        <span className="text-[10px] leading-none font-black">{rank}</span>
                      </>
                    ) : (
                      <span className="text-lg">{rank}</span>
                    )}
                  </div>

                  {/* รูปโปรไฟล์ */}
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-800">
                    {item.image_url ? (
                      <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm font-bold text-slate-500">
                        #{item.candidate_no}
                      </div>
                    )}
                  </div>

                  {/* ชื่อและแถบคะแนน */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-lg font-bold">
                        <span className="mr-2 text-sm text-slate-400">
                          หมายเลข {item.candidate_no}
                        </span>
                        {item.name}
                      </p>
                      <div className="shrink-0 text-right">
                        <span className="text-2xl font-extrabold tabular-nums">
                          {item.total_votes.toLocaleString()}
                        </span>
                        <span className="ml-2 text-xs text-slate-400">({votePercent}%)</span>
                      </div>
                    </div>

                    <div className="mt-2 h-3.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r transition-all duration-700 ${barColor}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
