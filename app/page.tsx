import Link from 'next/link';
import { ChevronRight, ShieldCheck, Sparkles } from 'lucide-react';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getAppSettings } from '@/lib/app-settings';
import { syncEventExpiration } from '@/lib/event-timer';
import SchoolBrand from '@/components/SchoolBrand';

export const dynamic = 'force-dynamic';

const EVENT_ACCENTS = [
  'bg-[#D4FF2A]',
  'bg-[#F472B6]',
  'bg-[#22D3EE]',
  'bg-[#FFB800]',
] as const;

export default async function HomePage() {
  const [{ data: rawEvents }, settings] = await Promise.all([
    supabaseAdmin
      .from('events')
      .select('id, title, slug, is_open')
      .order('is_open', { ascending: false })
      .order('created_at', { ascending: false }),
    getAppSettings(),
  ]);

  const events = await Promise.all(
    (rawEvents ?? []).map(async (ev) => {
      if (!ev.is_open) return ev;
      const timer = await syncEventExpiration(ev);
      return { ...ev, is_open: timer.isOpen };
    })
  );

  return (
    <div className="bg-vibrant-dots min-h-screen text-slate-900">
      <header className="sticky top-0 z-10 border-b-2 border-slate-900 bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <SchoolBrand
            schoolName={settings.schoolName}
            logoUrl={settings.logoUrl}
            compact
            variant="vibrant"
          />
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-900 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-900 block-shadow-sm transition hover:bg-[#FFF3BF] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            ผู้ดูแลระบบ
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-4 py-7">
        <div className="relative overflow-hidden rounded-2xl border-2 border-slate-900 bg-[#6D28D9] p-5 text-white block-shadow">
          <Sparkles className="pointer-events-none absolute right-3 top-3 h-6 w-6 text-[#D4FF2A]" />
          <p className="inline-block rounded-lg border-2 border-slate-900 bg-[#D4FF2A] px-2.5 py-0.5 text-[11px] font-black tracking-wide text-slate-900">
            SCHOOL VOTING
          </p>
          <h1 className="mt-2.5 text-xl font-black tracking-tight sm:text-2xl">
            เลือกรายการประกวดที่ต้องการร่วมโหวต
          </h1>
          <p className="mt-1 text-xs font-medium text-violet-100 sm:text-sm">
            แตะเลือกรายการด้านล่างเพื่อเข้าสู่หน้าลงคะแนนเสียงด้วยรหัสนักเรียน
          </p>
        </div>

        {(events ?? []).length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-900 bg-white p-10 text-center text-sm font-bold text-slate-600 block-shadow-sm">
            ยังไม่มีรายการประกวดในระบบ
          </div>
        ) : (
          <div className="space-y-3.5">
            {(events ?? []).map((ev, idx) => {
              const accent = EVENT_ACCENTS[idx % EVENT_ACCENTS.length];
              return (
                <Link
                  key={ev.id}
                  href={`/vote/${ev.slug}`}
                  className="group flex items-center justify-between gap-3 rounded-2xl border-2 border-slate-900 bg-white p-4 block-shadow transition hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-slate-900 text-sm font-black text-slate-900 ${accent}`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-slate-900 group-hover:text-[#6D28D9] sm:text-base">
                        {ev.title}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] font-semibold text-slate-500">
                        /vote/{ev.slug}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border-2 border-slate-900 px-3 py-1 text-xs font-extrabold ${
                        ev.is_open
                          ? 'bg-[#D4FF2A] text-slate-900'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full border border-slate-900 ${
                          ev.is_open ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                      />
                      {ev.is_open ? 'เปิดโหวต' : 'ปิดแล้ว'}
                    </span>
                    <ChevronRight className="h-5 w-5 text-slate-900 transition group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
