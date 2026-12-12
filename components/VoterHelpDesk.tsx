'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Plus, Search, UserPlus } from 'lucide-react';
import {
  addSingleVoterAction,
  lookupVoterAction,
  updateSingleVoterAction,
  type VoterRecord,
} from '@/app/actions';

type Props = {
  pin: string;
  eventId: string;
};

function formatThaiDateTime(iso: string | null) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('th-TH', {
    timeZone: 'Asia/Bangkok',
    dateStyle: 'short',
    timeStyle: 'medium',
  });
}

export default function VoterHelpDesk({ pin, eventId }: Props) {
  const router = useRouter();

  const [searchTerm, setSearchTerm] = useState('');
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState<VoterRecord[]>([]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editVerifyCode, setEditVerifyCode] = useState('');
  const [editClassroom, setEditClassroom] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [newStudentId, setNewStudentId] = useState('');
  const [newVerifyCode, setNewVerifyCode] = useState('');
  const [newClassroom, setNewClassroom] = useState('');
  const [adding, setAdding] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!pin) {
      setFeedback({ type: 'err', text: 'กรุณากรอก Admin PIN ด้านบนก่อนค้นหา' });
      return;
    }

    setSearching(true);
    setFeedback(null);
    setEditingId(null);

    const res = await lookupVoterAction(pin, eventId, searchTerm);
    setSearching(false);
    setHasSearched(true);

    if (!res.success) {
      setResults([]);
      setFeedback({ type: 'err', text: res.error });
      return;
    }

    setResults(res.voters);
  }

  function startInlineEdit(voter: VoterRecord) {
    setEditingId(voter.id);
    setEditVerifyCode(voter.verify_code ?? '');
    setEditClassroom(voter.classroom ?? '');
    setFeedback(null);
  }

  async function handleSaveInlineEdit(voterId: string) {
    if (!pin) {
      setFeedback({ type: 'err', text: 'กรุณากรอก Admin PIN ด้านบนก่อนบันทึก' });
      return;
    }

    setSavingEdit(true);
    const res = await updateSingleVoterAction(pin, {
      eventId,
      voterId,
      verifyCode: editVerifyCode,
      classroom: editClassroom,
    });
    setSavingEdit(false);

    if (!res.success) {
      setFeedback({ type: 'err', text: res.error });
      return;
    }

    setResults((prev) => prev.map((v) => (v.id === voterId ? res.voter : v)));
    setEditingId(null);
    setFeedback({ type: 'ok', text: `อัปเดตข้อมูลรหัส ${res.voter.student_id} เรียบร้อยแล้ว` });
  }

  async function handleAddStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!pin) {
      setFeedback({ type: 'err', text: 'กรุณากรอก Admin PIN ด้านบนก่อนเพิ่มรายชื่อ' });
      return;
    }

    setAdding(true);
    setFeedback(null);

    const res = await addSingleVoterAction(pin, {
      eventId,
      studentId: newStudentId,
      verifyCode: newVerifyCode,
      classroom: newClassroom,
    });
    setAdding(false);

    if (!res.success) {
      setFeedback({ type: 'err', text: res.error });
      return;
    }

    setFeedback({
      type: 'ok',
      text: `เพิ่มรหัสนักเรียน ${res.voter.student_id} เข้าระบบสำเร็จ สามารถโหวตได้ทันที`,
    });
    setResults([res.voter]);
    setHasSearched(true);
    setSearchTerm(res.voter.student_id);
    setNewStudentId('');
    setNewVerifyCode('');
    setNewClassroom('');
    router.refresh();
  }

  return (
    <div className="flex h-full flex-col justify-between space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
      <div className="space-y-3.5">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            จุดบริการแก้ปัญหาหน้างาน (ตรวจสอบสิทธิ์ / เพิ่มนักเรียนตกหล่น)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            ค้นหาสถานะรหัสนักเรียน แก้ไขรหัสยืนยัน 4 หลัก หรือเพิ่มรายชื่อตกหล่นรายคนได้ทันที
          </p>
        </div>

        {feedback && (
          <div
            className={`rounded-xl px-3.5 py-2 text-xs font-medium ${
              feedback.type === 'ok'
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* ช่องค้นหาสถานะ */}
        <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              inputMode="numeric"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="กรอกรหัสนักเรียน เช่น 15423"
              aria-label="รหัสนักเรียนที่ต้องการค้นหา"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
          <button
            type="submit"
            disabled={searching || !searchTerm.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5 text-slate-500" />
            {searching ? 'กำลังค้นหา...' : 'ตรวจสอบสถานะ'}
          </button>
        </form>

        {/* ผลลัพธ์การค้นหา */}
        {hasSearched && (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
            {results.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-rose-700">
                  ไม่พบรหัสนักเรียน &ldquo;{searchTerm.trim()}&rdquo; ในงานประกวดนี้
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setNewStudentId(searchTerm.trim());
                    setFeedback(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  ดึงรหัสนี้ไปเพิ่มด้านล่าง
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200/80">
                {results.map((v) => {
                  const isEditing = editingId === v.id;
                  return (
                    <div key={v.id} className="py-2 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                          <span className="font-mono font-bold text-slate-900">
                            รหัส: {v.student_id}
                          </span>
                          <span className="text-slate-300">|</span>
                          <span className="text-slate-700">{v.classroom || 'ไม่ระบุห้อง'}</span>
                          <span className="text-slate-300">|</span>
                          <span className="font-mono text-slate-700">
                            รหัสยืนยัน: {v.verify_code || 'ไม่บังคับ'}
                          </span>
                          <span className="text-slate-300">|</span>
                          <span
                            className={`font-semibold ${
                              v.has_voted ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            {v.has_voted
                              ? `โหวตแล้ว (${formatThaiDateTime(v.voted_at)})`
                              : 'ยังไม่ใช้สิทธิ์ (พร้อมโหวต)'}
                          </span>
                        </div>

                        {!v.has_voted && !isEditing && (
                          <button
                            type="button"
                            onClick={() => startInlineEdit(v)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                          >
                            <Pencil className="h-3 w-3" />
                            แก้ไข
                          </button>
                        )}
                      </div>

                      {isEditing && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={10}
                            value={editVerifyCode}
                            onChange={(e) => setEditVerifyCode(e.target.value)}
                            placeholder="รหัสยืนยัน (เว้นว่างได้)"
                            className="w-36 rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs"
                          />
                          <input
                            type="text"
                            value={editClassroom}
                            onChange={(e) => setEditClassroom(e.target.value)}
                            placeholder="ห้องเรียน เช่น ม.4/1"
                            className="w-32 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={() => handleSaveInlineEdit(v.id)}
                            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            {savingEdit ? 'กำลังบันทึก...' : 'บันทึก'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ฟอร์มเพิ่มนักเรียนตกหล่นรายคน */}
      <div className="border-t border-slate-100 pt-4">
        <h3 className="text-xs font-bold text-slate-800">เพิ่มนักเรียนตกหล่นรายคน</h3>
        <form onSubmit={handleAddStudent} className="mt-2.5 grid gap-2 sm:grid-cols-4">
          <input
            type="text"
            inputMode="numeric"
            required
            value={newStudentId}
            onChange={(e) => setNewStudentId(e.target.value)}
            placeholder="รหัสนักเรียน"
            aria-label="รหัสนักเรียน"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-blue-500"
          />
          <input
            type="text"
            inputMode="numeric"
            maxLength={10}
            value={newVerifyCode}
            onChange={(e) => setNewVerifyCode(e.target.value)}
            placeholder="รหัสยืนยัน (DDMM)"
            aria-label="รหัสยืนยัน 4 หลัก"
            className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 outline-none transition focus:border-blue-500"
          />
          <input
            type="text"
            value={newClassroom}
            onChange={(e) => setNewClassroom(e.target.value)}
            placeholder="ห้องเรียน (เช่น ม.4/2)"
            aria-label="ห้องเรียน"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={adding || !newStudentId.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {adding ? 'กำลังเพิ่ม...' : 'เพิ่มสิทธิ์โหวต'}
          </button>
        </form>
      </div>
    </div>
  );
}
