'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, ImagePlus, Save } from 'lucide-react';
import { updateSchoolNameAction, uploadSchoolLogoAction } from '@/app/actions';
import type { AppSettings } from '@/lib/app-settings';

type Props = {
  pin: string;
  settings: AppSettings;
  onUpdated: (next: AppSettings) => void;
};

async function compressLogoToWebP(file: File, maxWidth = 400): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('แปลงรูปโลโก้ไม่สำเร็จ'))),
      'image/webp',
      0.85
    );
  });
}

export default function SchoolSettingsCard({ pin, settings, onUpdated }: Props) {
  const router = useRouter();
  const [schoolName, setSchoolName] = useState(settings.schoolName);
  const [logoUrl, setLogoUrl] = useState<string | null>(settings.logoUrl);
  const [savingName, setSavingName] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (!pin) {
      setMsg({ type: 'err', text: 'กรุณากรอก Admin PIN ด้านบนก่อนบันทึกชื่อโรงเรียน' });
      return;
    }

    setSavingName(true);
    setMsg(null);
    const res = await updateSchoolNameAction(pin, schoolName);
    setSavingName(false);

    if (!res.success) {
      setMsg({ type: 'err', text: res.error });
      return;
    }

    setSchoolName(res.schoolName);
    onUpdated({ schoolName: res.schoolName, logoUrl });
    setMsg({ type: 'ok', text: 'บันทึกชื่อโรงเรียนเรียบร้อยแล้ว' });
    router.refresh();
  }

  async function handleLogoChange(file?: File) {
    if (!file) return;
    if (!pin) {
      setMsg({ type: 'err', text: 'กรุณากรอก Admin PIN ด้านบนก่อนอัปโหลดโลโก้' });
      return;
    }

    setUploadingLogo(true);
    setMsg(null);
    try {
      const webpBlob = await compressLogoToWebP(file);
      const formData = new FormData();
      formData.append('pin', pin);
      formData.append('file', new File([webpBlob], 'school-logo.webp', { type: 'image/webp' }));

      const res = await uploadSchoolLogoAction(formData);
      if (!res.success) {
        setMsg({ type: 'err', text: res.error });
        return;
      }

      setLogoUrl(res.logoUrl);
      onUpdated({ schoolName, logoUrl: res.logoUrl });
      setMsg({ type: 'ok', text: 'อัปโหลดโลโก้โรงเรียนเรียบร้อยแล้ว' });
      router.refresh();
    } catch (err) {
      setMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setUploadingLogo(false);
    }
  }

  return (
    <section
      id="settings-section"
      className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
    >
      <div>
        <h2 className="text-sm font-bold text-slate-900 sm:text-base">
          ตั้งค่าข้อมูลโรงเรียน (ชื่อและโลโก้โรงเรียน)
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          แสดงบนแถบหัวเว็บหน้าโหวตของนักเรียนและแผงควบคุมผู้ดูแลระบบ (ย่อรูปเป็น WebP อัตโนมัติ)
        </p>
      </div>

      {msg && (
        <div
          className={`rounded-xl px-3.5 py-2 text-xs font-medium ${
            msg.type === 'ok'
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {msg.text}
        </div>
      )}

      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        {/* อัปโหลดโลโก้โรงเรียน */}
        <div className="flex items-center gap-3.5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-1">
            {logoUrl ? (
              <img src={logoUrl} alt={schoolName} className="h-full w-full object-contain" />
            ) : (
              <Building2 className="h-7 w-7 text-slate-400" />
            )}
          </div>
          <div className="space-y-1">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
              <ImagePlus className="h-3.5 w-3.5 text-blue-600" />
              <span>{uploadingLogo ? 'กำลังอัปโหลด...' : logoUrl ? 'เปลี่ยนโลโก้' : 'อัปโหลดโลโก้'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploadingLogo}
                onChange={(e) => handleLogoChange(e.target.files?.[0])}
                className="hidden"
              />
            </label>
            <p className="text-[11px] text-slate-400">PNG / JPG / WebP (แนะนำพื้นหลังโปร่งใส)</p>
          </div>
        </div>

        {/* แก้ไขชื่อโรงเรียน */}
        <form onSubmit={handleSaveName} className="flex flex-1 flex-wrap items-center gap-2">
          <input
            type="text"
            required
            value={schoolName}
            onChange={(e) => setSchoolName(e.target.value)}
            placeholder="ระบุชื่อโรงเรียน เช่น โรงเรียนกุดจับประชาสรรค์"
            aria-label="ชื่อโรงเรียน"
            className="min-w-[220px] flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
          <button
            type="submit"
            disabled={savingName || !schoolName.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 sm:text-sm"
          >
            <Save className="h-3.5 w-3.5" />
            {savingName ? 'กำลังบันทึก...' : 'บันทึกชื่อโรงเรียน'}
          </button>
        </form>
      </div>
    </section>
  );
}
