'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Clock, QrCode, Trophy, Users, X } from 'lucide-react';
import type { ScoreboardPayload } from '@/lib/scoreboard-data';
import ClassroomTurnoutChart from './ClassroomTurnoutChart';
import RankingBoard from './RankingBoard';

type ScoreboardView = 'scores' | 'rooms';
type RoomFilter = 'all' | 'pending' | 'complete';

function formatCountdown(ms: number) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${pad(hours)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function roomCardTone(pct: number) {
  if (pct >= 100) return 'bg-[#D4FF2A] text-slate-900';
  if (pct >= 80) return 'bg-[#A7F3D0] text-slate-900';
  if (pct >= 50) return 'bg-[#BAE6FD] text-slate-900';
  if (pct > 0) return 'bg-[#FFF3BF] text-slate-900';
  return 'bg-[#FFE4E6] text-slate-900';
}

function roomBarTone(pct: number) {
  if (pct >= 80) return 'bg-emerald-600';
  if (pct >= 50) return 'bg-blue-600';
  if (pct > 0) return 'bg-amber-500';
  return 'bg-rose-400';
}

export default function LiveScoreboard({ initialData }: { initialData: ScoreboardPayload }) {
  const [data, setData] = useState<ScoreboardPayload>(initialData);
  const [hideScores, setHideScores] = useState(false); // โหมดลุ้นผลช่วงท้าย
  const [showQr, setShowQr] = useState(true); // แสดง/ซ่อน QR สแกนโหวตได้ตลอดเวลา
  const [view, setView] = useState<ScoreboardView>('scores');
  const [roomFilter, setRoomFilter] = useState<RoomFilter>('all');
  const [revoked, setRevoked] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [voteUrl, setVoteUrl] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const expiredSyncRef = useRef<string | null>(null);

  const refreshScoreboard = useCallback(async () => {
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
  }, [data.event.slug]);

  useEffect(() => {
    const timer = setInterval(refreshScoreboard, 5000);
    return () => clearInterval(timer);
  }, [refreshScoreboard]);

  useEffect(() => {
    const origin = window.location.origin;
    const url = `${origin}/vote/${data.event.slug}`;
    setVoteUrl(url);

    QRCode.toDataURL(url, {
      width: 520,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    }).then(setQrDataUrl);
  }, [data.event.slug]);

  const closesAt = data.event.closesAt ?? null;

  useEffect(() => {
    if (!closesAt || !data.event.is_open) return;
    setNowMs(Date.now());
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [closesAt, data.event.is_open]);

  const remainingMs = useMemo(() => {
    if (!closesAt || !data.event.is_open) return null;
    const target = Date.parse(closesAt);
    if (Number.isNaN(target)) return null;
    return Math.max(0, target - nowMs);
  }, [closesAt, data.event.is_open, nowMs]);

  useEffect(() => {
    if (remainingMs === 0 && closesAt && expiredSyncRef.current !== closesAt) {
      expiredSyncRef.current = closesAt;
      refreshScoreboard();
    }
  }, [remainingMs, closesAt, refreshScoreboard]);

  const classrooms = useMemo(() => data.classrooms ?? [], [data.classrooms]);

  const roomStats = useMemo(() => {
    let complete = 0;
    let pending = 0;
    let zero = 0;
    for (const c of classrooms) {
      if (c.turnout_percent >= 100) complete++;
      else pending++;
      if (c.voted_count === 0) zero++;
    }
    return { complete, pending, zero };
  }, [classrooms]);

  const visibleClassrooms = useMemo(() => {
    if (roomFilter === 'pending') return classrooms.filter((c) => c.turnout_percent < 100);
    if (roomFilter === 'complete') return classrooms.filter((c) => c.turnout_percent >= 100);
    return classrooms;
  }, [classrooms, roomFilter]);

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
    <div className="bg-vibrant-dots min-h-screen p-4 text-slate-900 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* แถบหัวเรื่องแบบบล็อกสีคอนทราสต์สูงสำหรับจอเวที */}
        <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-slate-900 pb-5">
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

              {remainingMs !== null && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-900 px-3.5 py-1.5 text-xs font-black tabular-nums block-shadow-sm sm:text-sm ${
                    remainingMs <= 60_000
                      ? 'animate-pulse bg-[#EF4444] text-white'
                      : remainingMs <= 300_000
                        ? 'bg-[#FFB800] text-slate-900'
                        : 'bg-[#D4FF2A] text-slate-900'
                  }`}
                >
                  <Clock className="h-4 w-4 shrink-0" />
                  <span>
                    {remainingMs === 0 ? 'หมดเวลาโหวต!' : `ปิดโหวตใน ${formatCountdown(remainingMs)}`}
                  </span>
                </span>
              )}
            </div>

            <div className="inline-block max-w-full rounded-2xl border-2 border-slate-900 bg-[#6D28D9] px-4 py-2 text-white block-shadow">
              <h1 className="truncate text-xl font-black tracking-tight sm:text-2xl lg:text-3xl">
                {data.event.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* สลับมุมมอง: ผลคะแนน vs สถิติรายห้องเรียน */}
            <div
              role="tablist"
              aria-label="มุมมองหน้า Scoreboard"
              className="inline-flex rounded-xl border-2 border-slate-900 bg-white p-1 block-shadow-sm"
            >
              <button
                type="button"
                role="tab"
                aria-selected={view === 'scores'}
                onClick={() => setView('scores')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black transition sm:text-sm ${
                  view === 'scores'
                    ? 'bg-[#6D28D9] text-white'
                    : 'text-slate-800 hover:bg-slate-100'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>ผลคะแนน</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'rooms'}
                onClick={() => setView('rooms')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black transition sm:text-sm ${
                  view === 'rooms'
                    ? 'bg-[#6D28D9] text-white'
                    : 'text-slate-800 hover:bg-slate-100'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>รายห้อง ({classrooms.length})</span>
              </button>
            </div>

            {view === 'scores' && (
              <button
                type="button"
                onClick={() => setHideScores((prev) => !prev)}
                className={`rounded-xl border-2 border-slate-900 px-4 py-2.5 text-xs font-black block-shadow-sm transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-none sm:text-sm ${
                  hideScores
                    ? 'bg-[#22D3EE] text-slate-900 hover:bg-[#06B6D4]'
                    : 'bg-[#D4FF2A] text-slate-900 hover:bg-[#C3F514]'
                }`}
              >
                {hideScores ? 'เปิดแสดงผลคะแนน' : 'ซ่อนคะแนน (โหมดลุ้นรางวัล)'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowQr((prev) => !prev)}
              aria-pressed={showQr}
              className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-900 px-3.5 py-2.5 text-xs font-black block-shadow-sm transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-none sm:text-sm ${
                showQr
                  ? 'bg-white text-slate-900 hover:bg-[#FFF3BF]'
                  : 'bg-slate-100 text-slate-700 hover:bg-white'
              }`}
            >
              <QrCode className="h-4 w-4" />
              <span>{showQr ? 'ซ่อน QR' : 'แสดง QR โหวต'}</span>
            </button>
          </div>
        </header>

        {/* พื้นที่หลัก: รองรับวาง QR สแกนโหวตข้างๆ หรือปิดซ่อนได้ตลอดเวลา */}
        {(() => {
          const qrCard = showQr ? (
            <aside className="relative rounded-2xl border-2 border-slate-900 bg-white p-4 text-center text-slate-900 block-shadow">
              <button
                type="button"
                onClick={() => setShowQr(false)}
                aria-label="ปิด QR โหวต"
                className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg border-2 border-slate-900 bg-slate-100 text-slate-900 transition hover:bg-[#FFE4E6]"
              >
                <X className="h-3.5 w-3.5 stroke-[2.5]" />
              </button>

              <span className="inline-block rounded-lg border-2 border-slate-900 bg-[#D4FF2A] px-2.5 py-0.5 text-[11px] font-black text-slate-900">
                สแกนเพื่อโหวต!
              </span>

              <div className="mx-auto mt-3 h-44 w-44 overflow-hidden rounded-xl border-2 border-slate-900 bg-white p-1.5">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR โหวต ${data.event.title}`}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs font-bold text-slate-400">
                    กำลังสร้าง QR...
                  </div>
                )}
              </div>

              <p className="mt-2.5 truncate font-mono text-[11px] font-bold text-slate-600">
                {voteUrl || `/vote/${data.event.slug}`}
              </p>
              <p className="mt-0.5 text-[11px] font-extrabold text-[#6D28D9]">
                {data.event.is_open ? 'เปิดรับโหวตอยู่ — สแกนได้เลย' : 'ปิดรับโหวตแล้ว'}
              </p>
            </aside>
          ) : null;

          if (view === 'scores' && hideScores) {
            return (
              <div className="rounded-3xl border-2 border-slate-900 bg-[#6D28D9] p-6 text-white block-shadow-lg sm:p-10">
                <div
                  className={`mx-auto grid min-h-[50vh] items-center gap-8 ${
                    qrCard ? 'max-w-4xl md:grid-cols-[1fr_250px]' : 'max-w-2xl text-center'
                  }`}
                >
                  <div className={qrCard ? 'text-center md:text-left' : 'text-center'}>
                    <p className="inline-block rounded-full border-2 border-slate-900 bg-[#FFB800] px-4 py-1 text-xs font-black uppercase tracking-widest text-slate-900 block-shadow-sm">
                      Suspense Mode
                    </p>
                    <h2 className="mt-4 text-3xl font-black leading-tight sm:text-4xl lg:text-5xl">
                      กำลังรวบรวมคะแนนโค้งสุดท้าย
                    </h2>

                    {remainingMs !== null && (
                      <div className="mt-4 inline-flex items-center gap-2 rounded-2xl border-2 border-slate-900 bg-[#D4FF2A] px-4 py-2 text-base font-black tabular-nums text-slate-900 block-shadow-sm sm:text-xl">
                        <Clock className="h-5 w-5" />
                        <span>
                          {remainingMs === 0
                            ? 'หมดเวลาโหวต!'
                            : `เหลือเวลา ${formatCountdown(remainingMs)}`}
                        </span>
                      </div>
                    )}

                    <div className="mt-5 inline-block rounded-2xl border-2 border-slate-900 bg-white px-6 py-3 text-slate-900 block-shadow">
                      <p className="text-lg font-extrabold sm:text-xl">
                        ยอดโหวตสะสมขณะนี้{' '}
                        <span className="font-black text-[#6D28D9] tabular-nums">
                          {totalVotesCast.toLocaleString()}
                        </span>{' '}
                        คะแนน
                      </p>
                    </div>
                  </div>

                  {qrCard}
                </div>
              </div>
            );
          }

          return (
            <div
              className={
                qrCard ? 'grid items-start gap-5 lg:grid-cols-[1fr_235px]' : 'space-y-5'
              }
            >
              <div className="min-w-0">
                {view === 'rooms' ? (
                  <div className="space-y-5">
            {/* บอร์ดเช็คสถานะรายห้องเรียนแบบเห็นครบทั้ง 35 ห้องในหน้าเดียว */}
            <section className="rounded-3xl border-2 border-slate-900 bg-white p-4 block-shadow sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-slate-900 pb-3.5">
                <div>
                  <h2 className="text-base font-black text-slate-900 sm:text-lg">
                    เช็กการใช้สิทธิ์รายห้องเรียน ({classrooms.length} ห้อง)
                  </h2>
                  <p className="mt-0.5 text-xs font-bold text-slate-600">
                    ส่งครบ 100% แล้ว {roomStats.complete} ห้อง • ยังไม่ครบ {roomStats.pending} ห้อง
                    {roomStats.zero > 0 ? ` (ยังไม่โหวตเลย ${roomStats.zero} ห้อง)` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRoomFilter('all')}
                    className={`rounded-full border-2 border-slate-900 px-3 py-1 text-xs font-black transition ${
                      roomFilter === 'all'
                        ? 'bg-[#EC4899] text-white block-shadow-sm'
                        : 'bg-white text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    ทั้งหมด ({classrooms.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoomFilter('pending')}
                    className={`rounded-full border-2 border-slate-900 px-3 py-1 text-xs font-black transition ${
                      roomFilter === 'pending'
                        ? 'bg-[#EC4899] text-white block-shadow-sm'
                        : 'bg-[#FFF3BF] text-slate-900 hover:bg-[#FFE066]'
                    }`}
                  >
                    เร่งส่ง ({roomStats.pending})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoomFilter('complete')}
                    className={`rounded-full border-2 border-slate-900 px-3 py-1 text-xs font-black transition ${
                      roomFilter === 'complete'
                        ? 'bg-[#EC4899] text-white block-shadow-sm'
                        : 'bg-[#D4FF2A] text-slate-900 hover:bg-[#C3F514]'
                    }`}
                  >
                    ครบ 100% ({roomStats.complete})
                  </button>
                </div>
              </div>

              {classrooms.length === 0 ? (
                <div className="mt-4 rounded-2xl border-2 border-dashed border-slate-900 p-8 text-center text-sm font-bold text-slate-600">
                  ยังไม่มีข้อมูลรายชื่อนักเรียนหรือห้องเรียนในงานนี้
                </div>
              ) : visibleClassrooms.length === 0 ? (
                <div className="mt-4 rounded-2xl border-2 border-dashed border-slate-900 p-8 text-center text-sm font-bold text-slate-600">
                  ไม่มีห้องเรียนในหมวดที่เลือก
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7">
                  {visibleClassrooms.map((c) => {
                    const pct = Number(c.turnout_percent || 0);
                    return (
                      <div
                        key={c.classroom}
                        className={`rounded-xl border-2 border-slate-900 p-2.5 block-shadow-sm ${roomCardTone(pct)}`}
                      >
                        <div className="flex items-baseline justify-between gap-1">
                          <span className="truncate text-sm font-black text-slate-900">
                            {c.classroom}
                          </span>
                          <span className="shrink-0 text-xs font-black tabular-nums text-slate-900">
                            {pct >= 100 ? '100%' : `${pct.toFixed(0)}%`}
                          </span>
                        </div>

                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full border border-slate-900 bg-white">
                          <div
                            className={`h-full transition-all duration-500 ${roomBarTone(pct)}`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>

                        <div className="mt-1.5 flex items-center justify-between gap-1 text-[11px] font-bold tabular-nums text-slate-800">
                          <span>
                            {c.voted_count}/{c.total_students}
                          </span>
                          {c.not_voted_count > 0 ? (
                            <span className="rounded bg-white/80 px-1 text-[10px] font-black text-rose-800">
                              ขาด {c.not_voted_count}
                            </span>
                          ) : (
                            <span className="rounded bg-white/80 px-1 text-[10px] font-black text-emerald-800">
                              ครบ
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* กราฟเปรียบเทียบรายระดับชั้นและรายห้องเรียน */}
            {classrooms.length > 0 && (
              <section className="rounded-3xl border-2 border-slate-900 bg-white p-4 block-shadow sm:p-5">
                <h3 className="mb-3 text-sm font-black text-slate-900 sm:text-base">
                  กราฟสรุปการใช้สิทธิ์แยกตามระดับชั้นและห้องเรียน
                </h3>
                <ClassroomTurnoutChart classrooms={classrooms} variant="vibrant" />
              </section>
            )}
          </div>
        ) : (
          /* แท่นรับรางวัลอันดับ 1-3 + อันดับ 4-10 พร้อมรูป + อันดับ 11+ แบบรายการ */
          <RankingBoard items={data.scores} theme="light" variant="vibrant" />
        )}
              </div>

              {qrCard && <div className="lg:sticky lg:top-6">{qrCard}</div>}
            </div>
          );
        })()}
      </div>
    </div>
  );
}
