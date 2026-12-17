'use client';

import { useMemo, useState } from 'react';
import type { ClassroomTurnoutRow } from '@/app/actions';

type Props = {
  classrooms: ClassroomTurnoutRow[];
  compact?: boolean;
  variant?: 'default' | 'vibrant';
};

type Mode = 'percent' | 'count';

function barColor(pct: number) {
  if (pct >= 80) return 'bg-emerald-500';
  if (pct >= 50) return 'bg-blue-500';
  if (pct > 0) return 'bg-amber-500';
  return 'bg-slate-300';
}

// แยกระดับชั้นจากชื่อห้อง เช่น "ม.1/2" -> "ม.1"
function levelOf(classroom: string) {
  const idx = classroom.indexOf('/');
  return (idx > 0 ? classroom.slice(0, idx) : classroom).trim();
}

export default function ClassroomTurnoutChart({
  classrooms,
  compact = false,
  variant = 'default',
}: Props) {
  const [mode, setMode] = useState<Mode>('percent');
  const chartHeight = compact ? 150 : 220;
  const isVibrant = variant === 'vibrant';

  const maxStudents = useMemo(
    () => Math.max(1, ...classrooms.map((c) => c.total_students)),
    [classrooms]
  );

  const levels = useMemo(() => {
    const map = new Map<string, { total: number; voted: number; rooms: number }>();
    for (const c of classrooms) {
      const key = levelOf(c.classroom);
      const cur = map.get(key) ?? { total: 0, voted: 0, rooms: 0 };
      cur.total += c.total_students;
      cur.voted += c.voted_count;
      cur.rooms += 1;
      map.set(key, cur);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0], 'th', { numeric: true }))
      .map(([level, v]) => ({
        level,
        ...v,
        pct: v.total > 0 ? Number(((v.voted / v.total) * 100).toFixed(1)) : 0,
      }));
  }, [classrooms]);

  if (classrooms.length === 0) {
    return (
      <div
        className={
          isVibrant
            ? 'rounded-2xl border-2 border-dashed border-slate-900 bg-white p-6 text-center text-xs font-bold text-slate-600'
            : 'rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500'
        }
      >
        ยังไม่มีข้อมูลรายชื่อนักเรียนในงานนี้
      </div>
    );
  }

  const gridLines = [100, 75, 50, 25, 0];

  return (
    <div className="space-y-3">
      {/* สรุปตามระดับชั้น */}
      {levels.length > 1 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {levels.map((lv) => (
            <div
              key={lv.level}
              className={
                isVibrant
                  ? 'rounded-xl border-2 border-slate-900 bg-white px-3 py-2 block-shadow-sm'
                  : 'rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2'
              }
            >
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-xs font-black text-slate-900">{lv.level}</span>
                <span className="text-[10px] font-bold text-slate-500">{lv.rooms} ห้อง</span>
              </div>
              <p className="mt-0.5 text-sm font-black tabular-nums text-slate-900">
                {lv.pct.toFixed(1)}%
              </p>
              <div
                className={`mt-1 w-full overflow-hidden rounded-full ${
                  isVibrant ? 'h-2 border border-slate-900 bg-slate-100' : 'h-1.5 bg-slate-200'
                }`}
              >
                <div
                  className={`h-full rounded-full ${barColor(lv.pct)}`}
                  style={{ width: `${Math.min(100, lv.pct)}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] font-semibold tabular-nums text-slate-600">
                {lv.voted.toLocaleString()} / {lv.total.toLocaleString()} คน
              </p>
            </div>
          ))}
        </div>
      )}

      {/* ตัวสลับโหมดกราฟ */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className={`inline-flex rounded-xl p-0.5 text-[11px] ${
            isVibrant
              ? 'border-2 border-slate-900 bg-white font-black block-shadow-sm'
              : 'border border-slate-200 bg-white font-semibold'
          }`}
        >
          <button
            type="button"
            onClick={() => setMode('percent')}
            className={`rounded-lg px-3 py-1.5 transition ${
              mode === 'percent'
                ? isVibrant
                  ? 'bg-[#6D28D9] text-white'
                  : 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            ร้อยละการใช้สิทธิ์
          </button>
          <button
            type="button"
            onClick={() => setMode('count')}
            className={`rounded-lg px-3 py-1.5 transition ${
              mode === 'count'
                ? isVibrant
                  ? 'bg-[#6D28D9] text-white'
                  : 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            จำนวนคน
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-500">
          {mode === 'percent' ? (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-emerald-500" /> ≥ 80%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-blue-500" /> 50–79%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-amber-500" /> 1–49%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-slate-300" /> 0%
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-emerald-500" /> ใช้สิทธิ์แล้ว
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-slate-200" /> ยังไม่ใช้สิทธิ์
              </span>
            </>
          )}
        </div>
      </div>

      {/* กราฟแท่งแนวตั้ง (เลื่อนซ้าย-ขวาได้เมื่อมีหลายห้อง) */}
      <div className="flex gap-2">
        {/* แกน Y */}
        <div
          className="flex shrink-0 flex-col justify-between pb-[46px] text-right text-[10px] tabular-nums text-slate-400"
          style={{ height: chartHeight + 46 }}
        >
          {gridLines.map((g) => (
            <span key={g} className="leading-none">
              {mode === 'percent' ? `${g}%` : Math.round((g / 100) * maxStudents)}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1 overflow-x-auto pb-1">
          <div
            className="relative"
            style={{ minWidth: classrooms.length * 34, height: chartHeight + 46 }}
          >
            {/* เส้นกริด */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 flex flex-col justify-between"
              style={{ height: chartHeight }}
            >
              {gridLines.map((g) => (
                <div key={g} className="border-t border-dashed border-slate-200" />
              ))}
            </div>

            <div className="relative flex h-full items-end gap-1">
              {classrooms.map((c) => {
                const pct = Number(c.turnout_percent || 0);
                const tip = `${c.classroom}: ใช้สิทธิ์ ${c.voted_count}/${c.total_students} คน (${pct.toFixed(1)}%)`;

                return (
                  <div
                    key={c.classroom}
                    title={tip}
                    className="group flex min-w-0 flex-1 flex-col items-center justify-end"
                    style={{ height: '100%' }}
                  >
                    {/* พื้นที่แท่งกราฟ */}
                    <div
                      className="relative flex w-full flex-col items-center justify-end"
                      style={{ height: chartHeight }}
                    >
                      {mode === 'percent' ? (
                        <>
                          <span className="mb-0.5 text-[9px] font-bold tabular-nums text-slate-600">
                            {pct >= 100 ? '100' : pct.toFixed(0)}
                          </span>
                          <div
                            className={`w-full max-w-[22px] rounded-t-md transition-all duration-500 group-hover:opacity-80 ${barColor(pct)}`}
                            style={{ height: `${Math.max(pct > 0 ? 2 : 0, (pct / 100) * (chartHeight - 14))}px` }}
                          />
                        </>
                      ) : (
                        <>
                          <span className="mb-0.5 text-[9px] font-bold tabular-nums text-slate-600">
                            {c.voted_count}
                          </span>
                          <div
                            className="flex w-full max-w-[22px] flex-col justify-end overflow-hidden rounded-t-md bg-slate-200 transition-all duration-500 group-hover:opacity-80"
                            style={{
                              height: `${Math.max(2, (c.total_students / maxStudents) * (chartHeight - 14))}px`,
                            }}
                          >
                            <div
                              className="w-full bg-emerald-500"
                              style={{
                                height: `${c.total_students > 0 ? (c.voted_count / c.total_students) * 100 : 0}%`,
                              }}
                            />
                          </div>
                        </>
                      )}
                    </div>

                    {/* ชื่อห้อง (หมุนแนวตั้งให้อ่านง่าย) */}
                    <div className="mt-1 flex h-[40px] w-full items-start justify-center">
                      <span className="rotate-180 text-[10px] font-semibold text-slate-600 [writing-mode:vertical-rl]">
                        {c.classroom}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
