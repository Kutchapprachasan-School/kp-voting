'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Eye, EyeOff, Lock, LogIn } from 'lucide-react';
import { adminLoginAction } from '@/app/actions';
import SchoolBrand from '@/components/SchoolBrand';

type Props = {
  schoolName?: string;
  logoUrl?: string | null;
};

export default function AdminLoginForm({ schoolName, logoUrl }: Props) {
  const router = useRouter();
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pin.trim()) {
      setError('กรุณากรอกรหัสผ่านผู้ดูแลระบบ');
      return;
    }

    setLoading(true);
    setError(null);
    const res = await adminLoginAction(pin);
    setLoading(false);

    if (!res.success) {
      setError(res.error);
      return;
    }

    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-slate-900">
      <div className="w-full max-w-sm space-y-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
        <div className="flex flex-col items-center gap-3 text-center">
          <SchoolBrand schoolName={schoolName} logoUrl={logoUrl} />
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              เข้าสู่ระบบผู้ดูแลระบบ
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              กรุณากรอกรหัสผ่าน (Admin PIN) เพื่อเข้าจัดการระบบโหวต
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-admin-pin"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              รหัสผ่านผู้ดูแลระบบ (Admin PIN)
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-admin-pin"
                type={showPin ? 'text' : 'password'}
                autoFocus
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="กรอกรหัสผ่าน"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-10 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 sm:text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:text-slate-600"
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {loading ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
          </button>
        </form>

        <div className="border-t border-slate-100 pt-4 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            กลับไปหน้าโหวตนักเรียน
          </Link>
        </div>
      </div>
    </div>
  );
}
