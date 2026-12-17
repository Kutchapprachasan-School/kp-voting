'use client';

import { useMemo } from 'react';
import { Crown, Medal } from 'lucide-react';

export type RankItem = {
  id: string;
  candidate_no: number;
  name: string;
  detail?: string | null;
  image_url: string | null;
  total_votes: number;
};

type Props = {
  items: RankItem[];
  theme?: 'light' | 'dark';
  variant?: 'default' | 'vibrant';
};

const VIBRANT_PODIUM = {
  1: {
    rankLabel: '1ST',
    medalLabel: 'เหรียญทอง',
    block: 'bg-[#FFB800] text-slate-900',
    tagColor: 'text-[#FFB800]',
    minH: 'min-h-[245px] sm:min-h-[325px] lg:min-h-[370px]',
    photo: 'h-24 w-24 sm:h-36 sm:w-36 lg:h-44 lg:w-44',
  },
  2: {
    rankLabel: '2ND',
    medalLabel: 'เหรียญเงิน',
    block: 'bg-[#F472B6] text-slate-900',
    tagColor: 'text-[#EC4899]',
    minH: 'min-h-[215px] sm:min-h-[285px] lg:min-h-[320px]',
    photo: 'h-20 w-20 sm:h-32 sm:w-32 lg:h-36 lg:w-36',
  },
  3: {
    rankLabel: '3RD',
    medalLabel: 'เหรียญทองแดง',
    block: 'bg-[#22D3EE] text-slate-900',
    tagColor: 'text-[#06B6D4]',
    minH: 'min-h-[195px] sm:min-h-[260px] lg:min-h-[290px]',
    photo: 'h-20 w-20 sm:h-28 sm:w-28 lg:h-32 lg:w-32',
  },
} as const;

const VIBRANT_BARS = [
  'bg-[#EC4899]',
  'bg-[#7C3AED]',
  'bg-[#06B6D4]',
  'bg-[#FFB800]',
  'bg-[#84CC16]',
] as const;

const TOKENS = {
  light: {
    title: 'text-slate-900',
    muted: 'text-slate-500',
    card: 'border-slate-200/80 bg-white',
    compactWrap: 'border-slate-200/80 bg-white divide-slate-100',
    bar: 'bg-slate-100',
    rankBadge: 'bg-slate-100 text-slate-600',
    photoBg: 'bg-slate-100',
    photoFallback: 'text-slate-400',
    heading: 'text-slate-500',
    divider: 'border-slate-100',
  },
  dark: {
    title: 'text-white',
    muted: 'text-slate-400',
    card: 'border-slate-800 bg-slate-900/70',
    compactWrap: 'border-slate-800 bg-slate-900/60 divide-slate-800',
    bar: 'bg-slate-800',
    rankBadge: 'bg-slate-800 text-slate-300',
    photoBg: 'bg-slate-800',
    photoFallback: 'text-slate-500',
    heading: 'text-slate-400',
    divider: 'border-slate-800',
  },
} as const;

const PODIUM = {
  1: {
    label: 'เหรียญทอง',
    block: 'from-amber-300 via-yellow-400 to-amber-500 text-amber-950',
    ring: 'ring-amber-400',
    icon: 'text-amber-400',
    height: 'h-32 sm:h-40',
    photo: 'h-20 w-20 sm:h-28 sm:w-28',
  },
  2: {
    label: 'เหรียญเงิน',
    block: 'from-slate-200 via-slate-300 to-slate-400 text-slate-900',
    ring: 'ring-slate-300',
    icon: 'text-slate-400',
    height: 'h-24 sm:h-28',
    photo: 'h-16 w-16 sm:h-24 sm:w-24',
  },
  3: {
    label: 'เหรียญทองแดง',
    block: 'from-orange-300 via-amber-500 to-orange-700 text-white',
    ring: 'ring-orange-400',
    icon: 'text-orange-500',
    height: 'h-20 sm:h-24',
    photo: 'h-16 w-16 sm:h-24 sm:w-24',
  },
} as const;

function pct(votes: number, total: number) {
  return total > 0 ? ((votes / total) * 100).toFixed(1) : '0.0';
}

export default function RankingBoard({ items, theme = 'light', variant = 'default' }: Props) {
  const t = TOKENS[theme];
  const isVibrant = variant === 'vibrant';

  const ranked = useMemo(
    () =>
      [...items].sort(
        (a, b) => b.total_votes - a.total_votes || a.candidate_no - b.candidate_no
      ),
    [items]
  );

  const totalVotes = useMemo(
    () => ranked.reduce((sum, c) => sum + c.total_votes, 0),
    [ranked]
  );
  const maxVotes = Math.max(1, ...ranked.map((c) => c.total_votes));

  // แท่นรับรางวัล: เฉพาะอันดับ 1-3 ที่มีคะแนนโหวต
  const podium = ranked.slice(0, 3).filter((c) => c.total_votes > 0);
  const podiumRankOf = (id: string) => ranked.findIndex((c) => c.id === id) + 1;

  // เรียงแท่น: อันดับ 2 | อันดับ 1 | อันดับ 3
  const podiumSlots = [podium[1], podium[0], podium[2]].filter(Boolean);

  const withPhoto = ranked.map((c, idx) => ({ c, rank: idx + 1 })).filter(
    ({ c, rank }) => rank >= 4 && rank <= 10 && !(podium.length > 0 && rank <= 3) && c
  );
  const compact = ranked
    .map((c, idx) => ({ c, rank: idx + 1 }))
    .filter(({ rank }) => rank >= 11);

  // กรณีอันดับ 1-3 ไม่มีคะแนน (ยังไม่มีผลโหวต) ให้แสดงเป็นรายการปกติพร้อมรูป
  const unvotedTop = ranked
    .map((c, idx) => ({ c, rank: idx + 1 }))
    .filter(({ c, rank }) => rank <= 3 && c.total_votes === 0);

  const photoRows = [...unvotedTop, ...withPhoto];

  if (ranked.length === 0) {
    return (
      <div
        className={
          isVibrant
            ? 'rounded-2xl border-2 border-dashed border-slate-900 bg-white p-10 text-center text-sm font-bold text-slate-600 block-shadow-sm'
            : `rounded-2xl border border-dashed p-10 text-center text-sm ${t.card} ${t.muted}`
        }
      >
        ยังไม่มีรายชื่อผู้เข้าประกวดในระบบ
      </div>
    );
  }

  if (isVibrant) {
    return (
      <div className="space-y-5">
        {/* แท่นรับรางวัล 3D บล็อกสีคอนทราสต์สูง (อันดับ 2 | 1 | 3) */}
        {podiumSlots.length > 0 && (
          <div className="relative overflow-hidden rounded-3xl border-2 border-slate-900 bg-white px-2.5 pt-6 sm:px-6 block-shadow">
            {/* ประกายตกแต่งมุมบน */}
            <svg
              aria-hidden="true"
              viewBox="0 0 28 28"
              className="pointer-events-none absolute left-4 top-4 h-5 w-5 text-[#EC4899] sm:h-6 sm:w-6"
              fill="currentColor"
            >
              <path d="M14 1L16.8 11.2L27 14L16.8 16.8L14 27L11.2 16.8L1 14L11.2 11.2L14 1Z" />
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 28 28"
              className="pointer-events-none absolute right-4 top-4 h-5 w-5 text-[#FFB800] sm:h-6 sm:w-6"
              fill="currentColor"
            >
              <path d="M14 1L16.8 11.2L27 14L16.8 16.8L14 27L11.2 16.8L1 14L11.2 11.2L14 1Z" />
            </svg>

            <div className="flex items-end justify-center gap-2 sm:gap-4">
              {podiumSlots.map((c) => {
                const rank = podiumRankOf(c.id) as 1 | 2 | 3;
                const meta = VIBRANT_PODIUM[rank];
                return (
                  <div
                    key={c.id}
                    className={`flex min-w-0 flex-1 flex-col items-center ${
                      rank === 1 ? 'max-w-[310px]' : 'max-w-[260px]'
                    }`}
                  >
                    {/* ป้ายอันดับเหนือแท่น */}
                    <div className="mb-1.5 flex items-center gap-1">
                      {rank === 1 ? (
                        <Crown
                          className="h-5 w-5 fill-[#FFB800] text-slate-900 sm:h-7 sm:w-7"
                          strokeWidth={2.3}
                        />
                      ) : (
                        <Medal
                          className="h-4 w-4 text-slate-900 sm:h-5 sm:w-5"
                          strokeWidth={2.3}
                        />
                      )}
                      <span
                        className={`text-xl font-black tracking-tight sm:text-3xl ${meta.tagColor}`}
                        style={{
                          WebkitTextStroke: '1.5px #0f172a',
                          textShadow: '2px 2px 0 #0f172a',
                        }}
                      >
                        {meta.rankLabel}
                      </span>
                    </div>

                    {/* ตัวแท่นรับรางวัลแบบบล็อกสีพร้อมรูปและคะแนน */}
                    <div
                      className={`flex w-full flex-col items-center justify-between rounded-t-2xl border-2 border-b-0 border-slate-900 px-2 pb-4 pt-3.5 text-center shadow-[4px_0_0_0_#0F172A] sm:px-3.5 sm:pb-5 sm:pt-4 ${meta.block} ${meta.minH}`}
                      title={`อันดับ ${rank} (${meta.medalLabel})`}
                    >
                      <div className="flex w-full flex-col items-center">
                        <div className="relative">
                          <div
                            className={`overflow-hidden rounded-full border-[3px] border-slate-900 bg-white shadow-[3px_3px_0_0_#0F172A] ${meta.photo}`}
                          >
                            {c.image_url ? (
                              <img
                                src={c.image_url}
                                alt={c.name}
                                className="h-full w-full object-cover object-top"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-lg font-black text-slate-500 sm:text-2xl">
                                #{c.candidate_no}
                              </div>
                            )}
                          </div>
                          <span className="absolute -right-2 -top-1 rounded-lg border-2 border-slate-900 bg-white px-2 py-0.5 text-[11px] font-black text-slate-900 shadow-[2px_2px_0_0_#0F172A] sm:text-xs">
                            #{String(c.candidate_no).padStart(2, '0')}
                          </span>
                        </div>

                        <p className="mt-3 line-clamp-2 w-full text-xs font-black leading-snug text-slate-900 sm:text-base">
                          {c.name}
                        </p>
                        {c.detail && (
                          <p className="mt-0.5 w-full truncate text-[10px] font-bold text-slate-800/80 sm:text-xs">
                            {c.detail}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 inline-flex max-w-full flex-wrap items-center justify-center gap-1 rounded-full border-2 border-slate-900 bg-white px-2.5 py-1 text-[11px] font-black tabular-nums text-slate-900 shadow-[2px_2px_0_0_#0F172A] sm:px-3.5 sm:py-1.5 sm:text-sm">
                        <span>{c.total_votes.toLocaleString()}</span>
                        <span className="font-bold text-slate-600">
                          ({pct(c.total_votes, totalVotes)}%)
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* อันดับ 4-10: แสดงรูป + แถบสีคอนทราสต์สูง */}
        {photoRows.length > 0 && (
          <div className="space-y-2.5">
            {podium.length > 0 && (
              <p className="inline-block rounded-lg border-2 border-slate-900 bg-[#FFF3BF] px-2.5 py-0.5 text-xs font-black text-slate-900">
                อันดับ 4 – 10
              </p>
            )}
            <div className="space-y-2.5">
              {photoRows.map(({ c, rank }, idx) => {
                const barWidth =
                  c.total_votes > 0 ? Math.max(6, Math.round((c.total_votes / maxVotes) * 100)) : 0;
                const barColor = VIBRANT_BARS[idx % VIBRANT_BARS.length];
                return (
                  <div
                    key={c.id}
                    className="flex items-center gap-3 rounded-2xl border-2 border-slate-900 bg-white p-2.5 block-shadow-sm sm:p-3"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-slate-900 bg-[#D4FF2A] text-sm font-black tabular-nums text-slate-900">
                      {rank}
                    </div>
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 border-slate-900 bg-slate-100">
                      {c.image_url ? (
                        <img
                          src={c.image_url}
                          alt={c.name}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs font-black text-slate-500">
                          #{c.candidate_no}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-black text-slate-900">
                          <span className="mr-1.5 font-extrabold text-[#6D28D9]">
                            #{String(c.candidate_no).padStart(2, '0')}
                          </span>
                          {c.name}
                          {c.detail && (
                            <span className="ml-1.5 text-[11px] font-bold text-slate-500">
                              ({c.detail})
                            </span>
                          )}
                        </p>
                        <p className="shrink-0 text-sm font-black tabular-nums text-slate-900">
                          {c.total_votes.toLocaleString()}
                          <span className="ml-1 text-[11px] font-bold text-slate-600">
                            ({pct(c.total_votes, totalVotes)}%)
                          </span>
                        </p>
                      </div>
                      <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full border-2 border-slate-900 bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${barColor}`}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* อันดับ 11 เป็นต้นไป: รายการอย่างเดียว ไม่แสดงรูป */}
        {compact.length > 0 && (
          <div className="space-y-2.5">
            <p className="inline-block rounded-lg border-2 border-slate-900 bg-[#E0F2FE] px-2.5 py-0.5 text-xs font-black text-slate-900">
              อันดับ 11 เป็นต้นไป ({compact.length} รายการ)
            </p>
            <div className="divide-y-2 divide-slate-900 overflow-hidden rounded-2xl border-2 border-slate-900 bg-white block-shadow-sm">
              {compact.map(({ c, rank }) => (
                <div key={c.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="w-7 shrink-0 text-center text-xs font-black tabular-nums text-slate-600">
                    {rank}
                  </span>
                  <p className="min-w-0 flex-1 truncate text-xs font-extrabold text-slate-900 sm:text-sm">
                    <span className="mr-1.5 font-black text-[#6D28D9]">
                      #{String(c.candidate_no).padStart(2, '0')}
                    </span>
                    {c.name}
                    {c.detail && (
                      <span className="ml-1.5 text-[11px] font-bold text-slate-500">
                        ({c.detail})
                      </span>
                    )}
                  </p>
                  <p className="shrink-0 text-xs font-black tabular-nums text-slate-900 sm:text-sm">
                    {c.total_votes.toLocaleString()}
                    <span className="ml-1 text-[10px] font-bold text-slate-600">
                      ({pct(c.total_votes, totalVotes)}%)
                    </span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* แท่นรับรางวัลอันดับ 1-3 */}
      {podiumSlots.length > 0 && (
        <div className={`rounded-3xl border px-3 pt-6 sm:px-6 ${t.card}`}>
          <div className="flex items-end justify-center gap-2 sm:gap-5">
            {podiumSlots.map((c) => {
              const rank = podiumRankOf(c.id) as 1 | 2 | 3;
              const meta = PODIUM[rank];
              return (
                <div
                  key={c.id}
                  className={`flex min-w-0 flex-1 flex-col items-center ${
                    rank === 1 ? 'max-w-[260px]' : 'max-w-[210px]'
                  }`}
                >
                  {rank === 1 ? (
                    <Crown className={`mb-1 h-6 w-6 sm:h-8 sm:w-8 ${meta.icon}`} strokeWidth={2.2} />
                  ) : (
                    <Medal className={`mb-1 h-5 w-5 sm:h-6 sm:w-6 ${meta.icon}`} strokeWidth={2.2} />
                  )}

                  <div
                    className={`shrink-0 overflow-hidden rounded-full ring-4 ${meta.ring} ${meta.photo} ${t.photoBg}`}
                  >
                    {c.image_url ? (
                      <img
                        src={c.image_url}
                        alt={c.name}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div
                        className={`flex h-full items-center justify-center text-lg font-bold ${t.photoFallback}`}
                      >
                        #{c.candidate_no}
                      </div>
                    )}
                  </div>

                  <p
                    className={`mt-2 line-clamp-2 w-full text-center text-xs font-bold leading-snug sm:text-sm ${t.title}`}
                  >
                    <span className={`mr-1 font-semibold ${t.muted}`}>#{c.candidate_no}</span>
                    {c.name}
                  </p>
                  {c.detail && (
                    <p className={`w-full truncate text-center text-[10px] sm:text-xs ${t.muted}`}>
                      {c.detail}
                    </p>
                  )}
                  <p className={`mt-1 text-base font-extrabold tabular-nums sm:text-xl ${t.title}`}>
                    {c.total_votes.toLocaleString()}
                    <span className={`ml-1 text-[10px] font-medium sm:text-xs ${t.muted}`}>
                      ({pct(c.total_votes, totalVotes)}%)
                    </span>
                  </p>

                  {/* แท่นรับรางวัล */}
                  <div
                    className={`mt-2 flex w-full items-start justify-center rounded-t-2xl bg-gradient-to-b pt-2 shadow-inner ${meta.block} ${meta.height}`}
                    title={`อันดับ ${rank} (${meta.label})`}
                  >
                    <div className="text-center leading-none">
                      <span className="block text-3xl font-black sm:text-5xl">{rank}</span>
                      <span className="mt-1 block text-[10px] font-bold sm:text-xs">
                        {meta.label}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* อันดับ 4-10: แสดงรูป */}
      {photoRows.length > 0 && (
        <div className="space-y-2">
          {podium.length > 0 && (
            <p className={`px-1 text-xs font-semibold ${t.heading}`}>อันดับ 4 – 10</p>
          )}
          <div className="space-y-2">
            {photoRows.map(({ c, rank }) => {
              const barWidth =
                c.total_votes > 0 ? Math.max(4, Math.round((c.total_votes / maxVotes) * 100)) : 0;
              return (
                <div
                  key={c.id}
                  className={`flex items-center gap-3 rounded-2xl border p-2.5 sm:p-3 ${t.card}`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold tabular-nums ${t.rankBadge}`}
                  >
                    {rank}
                  </div>
                  <div className={`h-12 w-12 shrink-0 overflow-hidden rounded-xl ${t.photoBg}`}>
                    {c.image_url ? (
                      <img
                        src={c.image_url}
                        alt={c.name}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div
                        className={`flex h-full items-center justify-center text-xs font-bold ${t.photoFallback}`}
                      >
                        #{c.candidate_no}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className={`truncate text-sm font-bold ${t.title}`}>
                        <span className={`mr-1.5 text-xs font-semibold ${t.muted}`}>
                          #{c.candidate_no}
                        </span>
                        {c.name}
                        {c.detail && (
                          <span className={`ml-1.5 text-[11px] font-normal ${t.muted}`}>
                            ({c.detail})
                          </span>
                        )}
                      </p>
                      <p className={`shrink-0 text-sm font-extrabold tabular-nums ${t.title}`}>
                        {c.total_votes.toLocaleString()}
                        <span className={`ml-1 text-[10px] font-medium ${t.muted}`}>
                          ({pct(c.total_votes, totalVotes)}%)
                        </span>
                      </p>
                    </div>
                    <div className={`mt-1.5 h-1.5 w-full overflow-hidden rounded-full ${t.bar}`}>
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-700"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* อันดับ 11 เป็นต้นไป: รายการอย่างเดียว ไม่แสดงรูป */}
      {compact.length > 0 && (
        <div className="space-y-2">
          <p className={`px-1 text-xs font-semibold ${t.heading}`}>
            อันดับ 11 เป็นต้นไป ({compact.length} รายการ)
          </p>
          <div className={`divide-y overflow-hidden rounded-2xl border ${t.compactWrap}`}>
            {compact.map(({ c, rank }) => (
              <div key={c.id} className="flex items-center gap-3 px-3 py-2">
                <span
                  className={`w-7 shrink-0 text-center text-xs font-bold tabular-nums ${t.muted}`}
                >
                  {rank}
                </span>
                <p className={`min-w-0 flex-1 truncate text-xs font-semibold sm:text-sm ${t.title}`}>
                  <span className={`mr-1.5 font-medium ${t.muted}`}>#{c.candidate_no}</span>
                  {c.name}
                  {c.detail && (
                    <span className={`ml-1.5 text-[11px] font-normal ${t.muted}`}>
                      ({c.detail})
                    </span>
                  )}
                </p>
                <p className={`shrink-0 text-xs font-bold tabular-nums sm:text-sm ${t.title}`}>
                  {c.total_votes.toLocaleString()}
                  <span className={`ml-1 text-[10px] font-medium ${t.muted}`}>
                    ({pct(c.total_votes, totalVotes)}%)
                  </span>
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
