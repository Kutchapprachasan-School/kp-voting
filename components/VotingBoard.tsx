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
    <div className="min-h-screen bg-slate-50 pb-12 text-slate-900">
      {/* แถบหัวเว็บพร้อมโลโก้โรงเรียนและเมนูนำทาง */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="min-w-0">
            <SchoolBrand schoolName={schoolName} logoUrl={logoUrl} compact />
          </Link>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'ปิดเมนู' : 'เปิดเมนูนำทาง'}
              aria-expanded={menuOpen}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            {menuOpen && (
              <nav
                aria-label="เมนูนำทาง"
                className="absolute right-0 top-11 z-30 w-52 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg"
              >
                <Link
                  href="/"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Home className="h-4 w-4 text-slate-500" />
                  รายการประกวดทั้งหมด
                </Link>
                {eventSlug && showScoreboard && (
                  <Link
                    href={`/scoreboard/${eventSlug}`}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <BarChart3 className="h-4 w-4 text-slate-500" />
                    ดูผลคะแนนสด
                  </Link>
                )}
                <Link
                  href="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <ShieldCheck className="h-4 w-4 text-slate-500" />
                  สำหรับผู้ดูแลระบบ
                </Link>
              </nav>
            )}
          </div>
        </div>
      </header>

      {/* ส่วนหัวชื่องานประกวดและสถานะ */}
      <div className="mx-auto max-w-3xl px-4 pt-5 pb-3">
        <h1 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
          {eventTitle}
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
          เลือกผู้เข้าประกวดที่ต้องการ แล้วกรอกรหัสนักเรียนเพื่อยืนยัน
        </p>
        <div className="mt-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              isOpen
                ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700'
                : 'border-rose-200/80 bg-rose-50 text-rose-700'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isOpen ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
            />
            {isOpen ? 'เปิดรับโหวต' : 'ปิดรับโหวต'}
          </span>
        </div>
      </div>

      {/* กริดรายชื่อผู้เข้าประกวด */}
      {/* ตัวกรองและค้นหาผู้เข้าประกวด (คงค้างใต้หัวเว็บเมื่อเลื่อนหน้า) */}
      {candidates.length > 1 && (
        <div className="sticky top-[61px] z-10 border-b border-slate-200/80 bg-slate-50/95 backdrop-blur">
          <div className="mx-auto max-w-3xl space-y-2.5 px-4 py-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาชื่อ หรือหมายเลขผู้เข้าประกวด"
                aria-label="ค้นหาผู้เข้าประกวด"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-9 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 sm:text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="ล้างคำค้นหา"
                  className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {filterOptions.length > 1 && (
              <div
                role="tablist"
                aria-label="กรองตามรายละเอียด"
                className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={detailFilter === ALL_FILTER}
                  onClick={() => setDetailFilter(ALL_FILTER)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    detailFilter === ALL_FILTER
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  ทั้งหมด ({candidates.length})
                </button>
                {filterOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    role="tab"
                    aria-selected={detailFilter === opt.value}
                    onClick={() => setDetailFilter(opt.value)}
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      detailFilter === opt.value
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {opt.label} ({opt.count})
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-3xl px-4 pt-3">
        {isFiltering && candidates.length > 0 && (
          <p className="mb-2.5 text-xs text-slate-500" aria-live="polite">
            พบ {visibleCandidates.length} จาก {candidates.length} รายการ
          </p>
        )}

        {candidates.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            ยังไม่มีรายชื่อผู้เข้าประกวดในระบบ
          </div>
        ) : visibleCandidates.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm text-slate-600">ไม่พบผู้เข้าประกวดที่ตรงกับที่ค้นหา</p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-blue-600 transition hover:bg-slate-50"
            >
              ล้างตัวกรองทั้งหมด
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {visibleCandidates.map((c) => (
              <article
                key={c.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition hover:border-slate-300"
              >
                <div className="relative aspect-[4/4.5] bg-slate-100">
                  {c.image_url ? (
                    <img
                      src={c.image_url}
                      alt={c.name}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-2xl font-bold text-slate-300">
                      #{c.candidate_no}
                    </div>
                  )}
                  <span className="absolute left-2 top-2 rounded-lg border border-amber-200/70 bg-amber-50/95 px-2.5 py-0.5 text-[11px] font-bold text-slate-800 shadow-xs">
                    หมายเลข {c.candidate_no}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3">
                  <div>
                    <h2 className="line-clamp-2 text-xs font-bold leading-snug text-slate-900 sm:text-sm">
                      หมายเลข {c.candidate_no} — {c.name}
                    </h2>
                    {c.detail && (
                      <p className="mt-0.5 truncate text-[11px] text-slate-500 sm:text-xs">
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
                      className="mt-2.5 w-full rounded-xl bg-blue-600 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 active:scale-[0.98] sm:text-sm"
                    >
                      โหวตเบอร์ {c.candidate_no}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {/* Modal ยืนยันการโหวต */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-vote-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <h3 id="confirm-vote-title" className="text-base font-bold text-slate-900">
              ยืนยันการโหวต
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
              คุณกำลังเลือก{' '}
              <span className="font-semibold text-blue-600">
                หมายเลข {selected.candidate_no} — {selected.name}
              </span>
            </p>

            <form onSubmit={handleConfirmVote} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="vote-student-id"
                  className="mb-1 block text-xs font-semibold text-slate-700"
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
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="vote-verify-code"
                  className="mb-1 block text-xs font-semibold text-slate-700"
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
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <Check className="h-7 w-7 stroke-[2.5]" />
            </div>
            <h3 id="vote-success-title" className="mt-4 text-lg font-extrabold text-slate-900">
              บันทึกผลโหวตสำเร็จ
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">
              ขอบคุณที่ใช้สิทธิ์โหวตให้หมายเลข {votedSuccess.candidate_no}
            </p>
            <p className="text-sm font-medium text-slate-500">({votedSuccess.name})</p>
            <button
              type="button"
              onClick={() => setVotedSuccess(null)}
              className="mt-5 w-full rounded-xl bg-slate-800 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-900"
            >
              ส่งต่อให้เพื่อนโหวต
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
