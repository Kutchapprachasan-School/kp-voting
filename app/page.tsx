import Link from 'next/link';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getAppSettings } from '@/lib/app-settings';
import SchoolBrand from '@/components/SchoolBrand';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [{ data: events }, settings] = await Promise.all([
    supabaseAdmin
      .from('events')
      .select('id, title, slug, is_open')
      .order('is_open', { ascending: false })
      .order('created_at', { ascending: false }),
    getAppSettings(),
  ]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <SchoolBrand schoolName={settings.schoolName} logoUrl={settings.logoUrl} compact />
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-slate-500" />
            ผู้ดูแลระบบ
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-4 py-7">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            เลือกรายการประกวดที่ต้องการร่วมโหวต
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            แตะเลือกรายการด้านล่างเพื่อเข้าสู่หน้าลงคะแนนเสียงด้วยรหัสนักเรียน
          </p>
        </div>

        {(events ?? []).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            ยังไม่มีรายการประกวดในระบบ
          </div>
        ) : (
          <div className="space-y-3">
            {(events ?? []).map((ev) => (
              <Link
                key={ev.id}
                href={`/vote/${ev.slug}`}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-blue-300 hover:shadow-sm"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900 group-hover:text-blue-700 sm:text-base">
                    {ev.title}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                    /vote/{ev.slug}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                      ev.is_open
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-100 text-slate-500'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        ev.is_open ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                    />
                    {ev.is_open ? 'เปิดโหวต' : 'ปิดแล้ว'}
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
