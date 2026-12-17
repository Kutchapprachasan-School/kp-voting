'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Check, Home, Menu, Search, ShieldCheck, X } from 'lucide-react';
import { submitVoteAction } from '@/app/actions';
import SchoolBrand from '@/components/SchoolBrand';

type Candidate = {
  id: string;
  candidate_no: number;
  name: string;
  detail: string | null;
  image_url: string | null;
};

type Props = {
  eventId: string;
  eventTitle: string;
  eventSlug?: string;
  isOpen: boolean;
  showScoreboard?: boolean;
  candidates: Candidate[];
  schoolName?: string;
  logoUrl?: string | null;
};

const ALL_FILTER = '__all__';
const NO_DETAIL_FILTER = '__none__';

const BADGE_PALETTE = [
  'bg-[#D4FF2A] text-slate-900',
  'bg-[#F472B6] text-slate-900',
  'bg-[#22D3EE] text-slate-900',
  'bg-[#C4B5FD] text-slate-900',
] as const;

const FILTER_RING_PALETTE = [
  'border-[#FFB800] hover:bg-[#FFF8DB]',
  'border-[#22D3EE] hover:bg-[#ECFEFF]',
  'border-[#A855F7] hover:bg-[#F5F3FF]',
  'border-[#F472B6] hover:bg-[#FDF2F8]',
] as const;

export default function VotingBoard({
  eventId,
  eventTitle,
  eventSlug,
  isOpen,
  showScoreboard = false,
  candidates,
  schoolName,
  logoUrl,
}: Props) {
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [studentId, setStudentId] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [votedSuccess, setVotedSuccess] = useState<Candidate | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [detailFilter, setDetailFilter] = useState<string>(ALL_FILTER);

  // สร้างตัวกรองจากค่า detail จริงของผู้เข้าประกวด (เช่น ห้องเรียน) เรียงแบบตัวเลขธรรมชาติ
  const filterOptions = useMemo(() => {
    const counts = new Map<string, number>();
    let noDetail = 0;
    for (const c of candidates) {
      const d = c.detail?.trim();
      if (d) counts.set(d, (counts.get(d) ?? 0) + 1);
      else noDetail++;
    }
    const options = Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0], 'th', { numeric: true }))
      .map(([value, count]) => ({ value, label: value, count }));
    if (noDetail > 0) {
      options.push({ value: NO_DETAIL_FILTER, label: 'ไม่ระบุ', count: noDetail });
    }
    return options;
  }, [candidates]);

  const visibleCandidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return candidates.filter((c) => {
      const d = c.detail?.trim() ?? '';
      if (detailFilter === NO_DETAIL_FILTER && d) return false;
      if (detailFilter !== ALL_FILTER && detailFilter !== NO_DETAIL_FILTER && d !== detailFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        d.toLowerCase().includes(q) ||
        String(c.candidate_no) === q.replace(/^เบอร์\s*/, '')
      );
    });
  }, [candidates, query, detailFilter]);

  const isFiltering = query.trim() !== '' || detailFilter !== ALL_FILTER;

  function clearFilters() {
    setQuery('');
    setDetailFilter(ALL_FILTER);
  }

  async function handleConfirmVote(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;

    setLoading(true);
    setError(null);

    const res = await submitVoteAction({
      eventId,
      candidateId: selected.id,
      studentId,
      verifyCode,
    });

    setLoading(false);

    if (!res.success) {
      setError(res.error || 'ไม่สามารถบันทึกผลโหวตได้');
      return;
    }

    setVotedSuccess(selected);
    setSelected(null);
    setStudentId('');
    setVerifyCode('');
  }

  return (
    <div className="bg-vibrant-dots min-h-screen pb-14 text-slate-900">
      {/* แถบหัวเว็บพร้อมโลโก้โรงเรียนและเมนูนำทาง */}
      <header className="sticky top-0 z-20 flex h-16 items-center border-b-2 border-slate-900 bg-white">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4">
          <Link href="/" className="min-w-0">
            <SchoolBrand schoolName={schoolName} logoUrl={logoUrl} compact variant="vibrant" />
          </Link>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'ปิดเมนู' : 'เปิดเมนูนำทาง'}
              aria-expanded={menuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-900 bg-white text-slate-900 block-shadow-sm transition hover:bg-[#FFF3BF] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              {menuOpen ? <X className="h-4 w-4 stroke-[2.5]" /> : <Menu className="h-4 w-4 stroke-[2.5]" />}
            </button>

            {menuOpen && (
              <nav
                aria-label="เมนูนำทาง"
                className="absolute right-0 top-12 z-30 w-56 max-w-[calc(100vw-2rem)] rounded-2xl border-2 border-slate-900 bg-white p-1.5 block-shadow"
              >
                <Link
                  href="/"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 transition hover:bg-[#D4FF2A]"
                >
                  <Home className="h-4 w-4" />
                  รายการประกวดทั้งหมด
                </Link>
                {eventSlug && showScoreboard && (
                  <Link
                    href={`/scoreboard/${eventSlug}`}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 transition hover:bg-[#22D3EE]"
                  >
                    <BarChart3 className="h-4 w-4" />
                    ดูผลคะแนนสด
                  </Link>
                )}
                <Link
                  href="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 transition hover:bg-[#F472B6]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  สำหรับผู้ดูแลระบบ
                </Link>
              </nav>
            )}
          </div>
        </div>
      </header>

      {/* ส่วนหัวชื่องานประกวดแบบบล็อกสี Electric Violet คอนทราสต์สูง */}
      <div className="mx-auto max-w-3xl px-4 pt-5 pb-3">
        <div className="relative overflow-hidden rounded-2xl border-2 border-slate-900 bg-[#6D28D9] p-4 text-white block-shadow sm:p-5">
          {/* ประกายตกแต่ง */}
          <svg
            aria-hidden="true"
            viewBox="0 0 32 32"
            className="pointer-events-none absolute right-3 top-3 h-7 w-7 text-[#D4FF2A]"
            fill="currentColor"
          >
            <path d="M16 2L18.8 11.2L28 14L18.8 16.8L16 26L13.2 16.8L4 14L13.2 11.2L16 2Z" />
          </svg>

          <div className="flex flex-wrap items-center gap-2 pr-8">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border-2 border-slate-900 px-3 py-0.5 text-[11px] font-black ${
                isOpen ? 'bg-[#D4FF2A] text-slate-900' : 'bg-[#FB7185] text-slate-950'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full border border-slate-900 ${
                  isOpen ? 'bg-emerald-500' : 'bg-rose-900'
                }`}
              />
              {isOpen ? 'เปิดรับโหวต' : 'ปิดรับโหวต'}
            </span>
          </div>

          <h1 className="mt-2.5 text-lg font-black tracking-tight sm:text-2xl">{eventTitle}</h1>
          <p className="mt-1 text-xs font-medium text-violet-100 sm:text-sm">
            เลือกผู้เข้าประกวดที่ต้องการ แล้วกรอกรหัสนักเรียนเพื่อยืนยัน
          </p>
        </div>
      </div>

      {/* ตัวกรองและค้นหาผู้เข้าประกวด (คงค้างใต้หัวเว็บเมื่อเลื่อนหน้า) */}
      {candidates.length > 1 && (
        <div className="sticky top-16 z-10 border-b-2 border-slate-900 bg-[#FFFDF7]/95 backdrop-blur-sm">
          <div className="mx-auto max-w-3xl space-y-2.5 px-4 py-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-700" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาชื่อ หรือหมายเลขผู้เข้าประกวด"
                aria-label="ค้นหาผู้เข้าประกวด"
                className="w-full rounded-xl border-2 border-slate-900 bg-white py-2.5 pl-10 pr-10 text-base font-semibold text-slate-900 block-shadow-sm outline-none transition placeholder:font-medium placeholder:text-slate-400 focus:bg-[#FFFDF0] sm:text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="ล้างคำค้นหา"
                  className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg border border-slate-900 bg-slate-100 text-slate-900 hover:bg-[#D4FF2A]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {filterOptions.length > 1 && (
              <div
                role="tablist"
                aria-label="กรองตามรายละเอียด"
                className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={detailFilter === ALL_FILTER}
                  onClick={() => setDetailFilter(ALL_FILTER)}
                  className={`shrink-0 rounded-full border-2 border-slate-900 px-3.5 py-1.5 text-xs font-extrabold transition ${
                    detailFilter === ALL_FILTER
                      ? 'bg-[#EC4899] text-white block-shadow-sm'
                      : 'bg-white text-slate-900 hover:bg-[#FFF3BF]'
                  }`}
                >
                  ทั้งหมด ({candidates.length})
                </button>
                {filterOptions.map((opt, idx) => {
                  const isActive = detailFilter === opt.value;
                  const ring = FILTER_RING_PALETTE[idx % FILTER_RING_PALETTE.length];
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setDetailFilter(opt.value)}
                      className={`shrink-0 rounded-full border-2 px-3.5 py-1.5 text-xs font-extrabold transition ${
                        isActive
                          ? 'border-slate-900 bg-[#EC4899] text-white block-shadow-sm'
                          : `bg-white text-slate-900 ${ring}`
                      }`}
                    >
                      {opt.label} ({opt.count})
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-3xl px-4 pt-4">
        {isFiltering && candidates.length > 0 && (
          <p className="mb-3 inline-block rounded-lg border-2 border-slate-900 bg-[#FFF3BF] px-2.5 py-1 text-xs font-extrabold text-slate-900" aria-live="polite">
            พบ {visibleCandidates.length} จาก {candidates.length} รายการ
          </p>
        )}

        {candidates.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-900 bg-white p-10 text-center text-sm font-bold text-slate-600 block-shadow-sm">
            ยังไม่มีรายชื่อผู้เข้าประกวดในระบบ
          </div>
        ) : visibleCandidates.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-900 bg-white p-10 text-center block-shadow-sm">
            <p className="text-sm font-bold text-slate-700">ไม่พบผู้เข้าประกวดที่ตรงกับที่ค้นหา</p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 rounded-xl border-2 border-slate-900 bg-[#D4FF2A] px-4 py-2 text-xs font-extrabold text-slate-900 block-shadow-sm transition hover:bg-[#C3F514] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              ล้างตัวกรองทั้งหมด
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4">
            {visibleCandidates.map((c, idx) => {
              const badgeColor = BADGE_PALETTE[idx % BADGE_PALETTE.length];
              return (
                <article
                  key={c.id}
                  className="flex flex-col overflow-hidden rounded-2xl border-2 border-slate-900 bg-white block-shadow transition hover:-translate-y-0.5"
                >
                  <div className="p-2 pb-0">
                    <div className="relative aspect-[4/4.5] overflow-hidden rounded-xl border-2 border-slate-900 bg-slate-100">
                      {c.image_url ? (
                        <img
                          src={c.image_url}
                          alt={c.name}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-2xl font-black text-slate-400">
                          #{c.candidate_no}
                        </div>
                      )}
                      <span
                        className={`absolute left-1.5 top-1.5 rounded-lg border-2 border-slate-900 px-2 py-0.5 text-[11px] font-black shadow-[2px_2px_0_0_#0F172A] ${badgeColor}`}
                      >
                        #{String(c.candidate_no).padStart(2, '0')}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-3">
                    <div className="text-center">
                      <h2 className="line-clamp-2 text-xs font-black leading-snug text-slate-900 sm:text-sm">
                        {c.name}
                      </h2>
                      {c.detail && (
                        <p className="mt-0.5 truncate text-[11px] font-bold text-slate-600 sm:text-xs">
                          {c.detail}
                        </p>
                      )}
                    </div>

                    {isOpen && (
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setSelected(c);
                        }}
                        className="mt-2.5 w-full rounded-xl border-2 border-slate-900 bg-[#D4FF2A] py-2 text-xs font-black text-slate-900 block-shadow-sm transition hover:bg-[#C3F514] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none sm:text-sm"
                      >
                        โหวตเบอร์ {c.candidate_no}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal ยืนยันการโหวต */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-vote-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-sm overflow-hidden rounded-2xl border-2 border-slate-900 bg-white block-shadow-lg">
            <div className="border-b-2 border-slate-900 bg-[#6D28D9] px-5 py-4 text-white">
              <h3 id="confirm-vote-title" className="text-base font-black">
                ยืนยันการโหวต
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-violet-100 sm:text-sm">
                คุณกำลังเลือก{' '}
                <span className="inline-block rounded-md border border-slate-900 bg-[#D4FF2A] px-2 py-0.5 font-black text-slate-900">
                  หมายเลข {selected.candidate_no} — {selected.name}
                </span>
              </p>
            </div>

            <form onSubmit={handleConfirmVote} className="space-y-3 p-5 sm:p-6">
              <div>
                <label
                  htmlFor="vote-student-id"
                  className="mb-1 block text-xs font-extrabold text-slate-900"
                >
                  รหัสนักเรียน
                </label>
                <input
                  id="vote-student-id"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  required
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="เช่น 15423"
                  className="w-full rounded-xl border-2 border-slate-900 bg-white px-3.5 py-2.5 text-base font-bold text-slate-900 outline-none transition focus:bg-[#FFFDF0]"
                />
              </div>

              <div>
                <label
                  htmlFor="vote-verify-code"
                  className="mb-1 block text-xs font-extrabold text-slate-900"
                >
                  รหัสยืนยัน
                </label>
                <input
                  id="vote-verify-code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="เช่น 12345 (เว้นว่างได้หากไม่ตั้งค่า)"
                  className="w-full rounded-xl border-2 border-slate-900 bg-white px-3.5 py-2.5 text-base font-bold text-slate-900 outline-none transition focus:bg-[#FFFDF0]"
                />
              </div>

              {error && (
                <div className="rounded-xl border-2 border-slate-900 bg-[#FFE4E6] px-3 py-2 text-xs font-extrabold text-rose-900">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-xl border-2 border-slate-900 bg-white py-2.5 text-sm font-extrabold text-slate-900 transition hover:bg-slate-100"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-xl border-2 border-slate-900 bg-[#D4FF2A] py-2.5 text-sm font-black text-slate-900 block-shadow-sm transition hover:bg-[#C3F514] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
                >
                  {loading ? 'กำลังบันทึก...' : 'ยืนยันโหวต'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal แจ้งผลสำเร็จ + ส่งต่อให้เพื่อน */}
      {votedSuccess && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vote-success-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-sm rounded-2xl border-2 border-slate-900 bg-white p-6 text-center block-shadow-lg">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-slate-900 bg-[#D4FF2A] text-slate-900 block-shadow-sm">
              <Check className="h-7 w-7 stroke-[3]" />
            </div>
            <h3 id="vote-success-title" className="mt-4 text-lg font-black text-slate-900">
              บันทึกผลโหวตสำเร็จ
            </h3>
            <p className="mt-1.5 text-sm font-bold text-slate-700">
              ขอบคุณที่ใช้สิทธิ์โหวตให้หมายเลข {votedSuccess.candidate_no}
            </p>
            <p className="text-sm font-semibold text-slate-500">({votedSuccess.name})</p>
            <button
              type="button"
              onClick={() => setVotedSuccess(null)}
              className="mt-5 w-full rounded-xl border-2 border-slate-900 bg-[#6D28D9] py-2.5 text-sm font-black text-white block-shadow-sm transition hover:bg-[#5B21B6] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              ส่งต่อให้เพื่อนโหวต
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
