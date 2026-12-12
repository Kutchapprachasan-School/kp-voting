'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { RotateCcw, Trash2 } from 'lucide-react';
import { deleteEventAction, resetEventVotesAction } from '@/app/actions';

type Props = {
  pin: string;
  eventId: string;
  eventTitle: string;
  eventSlug: string;
  isOpen: boolean;
  onStatus?: (msg: string) => void;
};

export default function EventDangerZone({
  pin,
  eventId,
  eventTitle,
  eventSlug,
  isOpen,
  onStatus,
}: Props) {
  const router = useRouter();
  const [activeAction, setActiveAction] = useState<'reset' | 'delete' | null>(null);
  const [resetInput, setResetInput] = useState('');
  const [deleteInput, setDeleteInput] = useState('');
  const [busy, setBusy] = useState<'reset' | 'delete' | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  function openConfirm(action: 'reset' | 'delete') {
    setLocalError(null);
    setActiveAction((prev) => (prev === action ? null : action));
  }

  async function handleResetVotes() {
    if (!pin) return setLocalError('กรุณากรอก Admin PIN ด้านบนก่อนดำเนินการ');
    setBusy('reset');
    setLocalError(null);

    const res = await resetEventVotesAction(pin, {
      eventId,
      eventSlug,
      confirmText: resetInput,
    });
    setBusy(null);

    if (!res.success) {
      setLocalError(res.error || 'ล้างคะแนนไม่สำเร็จ');
      return;
    }

    setResetInput('');
    setActiveAction(null);
    onStatus?.(
      `ล้างคะแนนทดสอบเรียบร้อย (ลบ ${res.deletedVotes} คะแนน และคืนสิทธิ์นักเรียน ${res.resetVoters} คน)`
    );
    router.refresh();
  }

  async function handleDeleteEvent() {
    if (!pin) return setLocalError('กรุณากรอก Admin PIN ด้านบนก่อนดำเนินการ');
    setBusy('delete');
    setLocalError(null);

    const res = await deleteEventAction(pin, {
      eventId,
      confirmSlug: deleteInput,
    });
    setBusy(null);

    if (!res.success) {
      setLocalError(res.error || 'ลบงานประกวดไม่สำเร็จ');
      return;
    }

    router.push('/admin');
    router.refresh();
  }

  return (
    <section
      id="danger-zone"
      className="space-y-4 rounded-2xl border border-rose-200 bg-rose-50/70 p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-rose-800">
            พื้นที่อันตราย (Danger Zone)
          </h2>
          <p className="mt-0.5 text-xs text-rose-700">
            {isOpen
              ? 'กรุณาปิดรับโหวตก่อนทำรายการ'
              : `ล้างคะแนนทดสอบหรือลบงาน "${eventTitle}" ถาวร (ไม่สามารถย้อนกลับได้)`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isOpen}
            onClick={() => openConfirm('reset')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            ล้างคะแนนทดสอบ (Reset Votes)
          </button>
          <button
            type="button"
            disabled={isOpen}
            onClick={() => openConfirm('delete')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            ลบงานประกวดถาวร
          </button>
        </div>
      </div>

      {localError && (
        <div className="rounded-xl border border-rose-300 bg-rose-100 px-4 py-2 text-xs font-semibold text-rose-800">
          {localError}
        </div>
      )}

      {!isOpen && activeAction === 'reset' && (
        <div className="space-y-3 rounded-xl border border-amber-200 bg-white p-4">
          <p className="text-xs text-slate-700">
            ยืนยันการล้างคะแนนโหวตทั้งหมดของงาน <span className="font-bold">{eventTitle}</span>{' '}
            และคืนสิทธิ์ให้นักเรียนทุกคน (รายชื่อและรูปภาพยังคงอยู่ครบ)
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={resetInput}
              onChange={(e) => setResetInput(e.target.value)}
              placeholder="พิมพ์คำว่า RESET เพื่อยืนยัน"
              className="w-60 rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
            />
            <button
              type="button"
              disabled={busy !== null || resetInput.trim().toUpperCase() !== 'RESET'}
              onClick={handleResetVotes}
              className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy === 'reset' ? 'กำลังล้างคะแนน...' : 'ยืนยันล้างคะแนนทั้งหมด'}
            </button>
            <button
              type="button"
              onClick={() => setActiveAction(null)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}

      {!isOpen && activeAction === 'delete' && (
        <div className="space-y-3 rounded-xl border border-rose-300 bg-white p-4">
          <p className="text-xs text-slate-700">
            ยืนยันการลบงาน <span className="font-bold text-rose-700">{eventTitle}</span>{' '}
            พร้อมผู้เข้าประกวด ไฟล์รูปใน Storage และคะแนนทั้งหมดถาวร
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={deleteInput}
              onChange={(e) => setDeleteInput(e.target.value)}
              placeholder={`พิมพ์ "${eventSlug}" เพื่อยืนยัน`}
              className="w-60 rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
            />
            <button
              type="button"
              disabled={busy !== null || deleteInput.trim() !== eventSlug}
              onClick={handleDeleteEvent}
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy === 'delete' ? 'กำลังลบงานประกวด...' : 'ยืนยันลบงานประกวด'}
            </button>
            <button
              type="button"
              onClick={() => setActiveAction(null)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
