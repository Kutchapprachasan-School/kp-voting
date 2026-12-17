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
      <div className="bg-vibrant-dots flex min-h-screen flex-col items-center justify-center p-6 text-center text-slate-900">
        <div className="max-w-md space-y-3 rounded-3xl border-2 border-slate-900 bg-white p-8 block-shadow-lg">
          <p className="inline-block rounded-lg border-2 border-slate-900 bg-[#FFB800] px-3 py-1 text-xs font-black uppercase tracking-wider text-slate-900">
            ปิดการแสดงผลชั่วคราว
          </p>
          <h1 className="text-xl font-black">{data.event.title}</h1>
          <p className="text-sm font-semibold text-slate-600">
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
    <div className="bg-vibrant-dots min-h-screen p-4 text-slate-900 sm:p-6 lg:p-10">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* แถบหัวเรื่องแบบบล็อกสีคอนทราสต์สูงสำหรับจอเวที */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-slate-900 pb-5">
          <div className="min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2.5 rounded-xl border-2 border-slate-900 bg-white px-3.5 py-1.5 block-shadow-sm">
                <span className="text-xs font-black tracking-wide text-slate-900 sm:text-sm">
                  LIVE SCOREBOARD
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border-2 border-slate-900 px-2.5 py-0.5 text-[11px] font-black ${
                    data.event.is_open
                      ? 'bg-[#EF4444] text-white'
                      : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      data.event.is_open ? 'animate-pulse bg-white' : 'bg-slate-500'
                    }`}
                  />
                  {data.event.is_open ? 'LIVE' : 'CLOSED'}
                </span>
              </div>

              <span className="inline-flex items-center rounded-xl border-2 border-slate-900 bg-[#FFF3BF] px-3 py-1.5 text-xs font-extrabold tabular-nums text-slate-900 block-shadow-sm">
                ใช้สิทธิ์แล้ว {data.stats.votedCount.toLocaleString()} /{' '}
                {data.stats.totalVoters.toLocaleString()} คน ({turnout}%)
              </span>
            </div>

            <div className="inline-block max-w-full rounded-2xl border-2 border-slate-900 bg-[#6D28D9] px-4 py-2 text-white block-shadow">
              <h1 className="truncate text-xl font-black tracking-tight sm:text-2xl lg:text-3xl">
                {data.event.title}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setHideScores((prev) => !prev)}
            className={`rounded-xl border-2 border-slate-900 px-4 py-2.5 text-sm font-black block-shadow-sm transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
              hideScores
                ? 'bg-[#22D3EE] text-slate-900 hover:bg-[#06B6D4]'
                : 'bg-[#D4FF2A] text-slate-900 hover:bg-[#C3F514]'
            }`}
          >
            {hideScores ? 'เปิดแสดงผลคะแนน' : 'ซ่อนคะแนน (โหมดลุ้นรางวัล)'}
          </button>
        </header>

        {/* โหมดซ่อนผลคะแนนก่อนประกาศรางวัล */}
        {hideScores ? (
          <div className="flex min-h-[55vh] flex-col items-center justify-center rounded-3xl border-2 border-slate-900 bg-[#6D28D9] p-10 text-center text-white block-shadow-lg">
            <p className="rounded-full border-2 border-slate-900 bg-[#FFB800] px-4 py-1 text-xs font-black uppercase tracking-widest text-slate-900 block-shadow-sm">
              Suspense Mode
            </p>
            <h2 className="mt-4 text-3xl font-black sm:text-4xl lg:text-5xl">
              กำลังรวบรวมคะแนนโค้งสุดท้าย
            </h2>
            <div className="mt-6 rounded-2xl border-2 border-slate-900 bg-white px-6 py-3 text-slate-900 block-shadow">
              <p className="text-lg font-extrabold sm:text-xl">
                ยอดโหวตสะสมขณะนี้{' '}
                <span className="font-black text-[#6D28D9] tabular-nums">
                  {totalVotesCast.toLocaleString()}
                </span>{' '}
                คะแนน
              </p>
            </div>
          </div>
        ) : (
          /* แท่นรับรางวัลอันดับ 1-3 + อันดับ 4-10 พร้อมรูป + อันดับ 11+ แบบรายการ */
          <RankingBoard items={data.scores} theme="light" variant="vibrant" />
        )}
      </div>
    </div>
  );
}
