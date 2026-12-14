'use client';

import { useEffect, useState } from 'react';
import RankingBoard from './RankingBoard';

type ScoreItem = {
  id: string;
  candidate_no: number;
  name: string;
  detail?: string | null;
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

  const totalVotesCast = data.scores.reduce((sum, s) => sum + s.total_votes, 0);
  const turnout =
    data.stats.totalVoters > 0
      ? Math.round((data.stats.votedCount / data.stats.totalVoters) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-white lg:p-10">
      <div className="mx-auto max-w-4xl space-y-6">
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
        ) : (
          /* แท่นรับรางวัลอันดับ 1-3 + อันดับ 4-10 พร้อมรูป + อันดับ 11+ แบบรายการ */
          <RankingBoard items={data.scores} theme="dark" />
        )}
      </div>
    </div>
  );
}
