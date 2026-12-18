'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronDown,
  FileSpreadsheet,
  ImagePlus,
  Images,
  Medal,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  User,
} from 'lucide-react';
import {
  addSingleCandidateAction,
  deleteAllCandidatesAction,
  deleteCandidateAction,
  updateCandidateAction,
  uploadCandidateImageAction,
} from '@/app/actions';

export type ManagedCandidate = {
  id: string;
  candidate_no: number;
  name: string;
  detail: string | null;
  image_url: string | null;
  total_votes: number;
};

type Props = {
  pin: string;
  eventId: string;
  eventSlug: string;
  isOpen: boolean;
  initialCandidates: ManagedCandidate[];
  onRequestImport?: () => void;
};

function extractCandidateNoFromFilename(filename: string): number | null {
  const stem = filename.replace(/\.[^.]+$/, '');
  const match = stem.match(/\d+/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isInteger(num) && num > 0 ? num : null;
}

async function compressToWebP(file: File, maxWidth = 800): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('แปลงรูปไม่สำเร็จ'))),
      'image/webp',
      0.82
    );
  });
}

export default function CandidateManager({
  pin,
  eventId,
  eventSlug,
  isOpen,
  initialCandidates,
  onRequestImport,
}: Props) {
  const router = useRouter();
  const bulkInputRef = useRef<HTMLInputElement>(null);
  const [candidates, setCandidates] = useState(initialCandidates);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [bulkProgress, setBulkProgress] = useState<{ current: number; total: number } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Modal แก้ไขผู้เข้าประกวด
  const [editing, setEditing] = useState<ManagedCandidate | null>(null);
  const [editNo, setEditNo] = useState('');
  const [editName, setEditName] = useState('');
  const [editDetail, setEditDetail] = useState('');

  // Modal เพิ่มผู้เข้าประกวดรายคน
  const [showAddModal, setShowAddModal] = useState(false);
  const [addNo, setAddNo] = useState('');
  const [addName, setAddName] = useState('');
  const [addDetail, setAddDetail] = useState('');
  const [addingSingle, setAddingSingle] = useState(false);

  useEffect(() => {
    setCandidates(initialCandidates);
  }, [initialCandidates]);

  // คำนวณอันดับคะแนนจริง (แสดงอันดับเฉพาะเมื่อมีผลโหวต > 0)
  const rankById = useMemo(() => {
    const map = new Map<string, number>();
    const sorted = [...candidates].sort(
      (a, b) => b.total_votes - a.total_votes || a.candidate_no - b.candidate_no
    );
    sorted.forEach((c, idx) => {
      if (c.total_votes > 0) {
        map.set(c.id, idx + 1);
      }
    });
    return map;
  }, [candidates]);

  function openAddModal() {
    const nextNo =
      candidates.length > 0
        ? Math.max(...candidates.map((c) => c.candidate_no)) + 1
        : 1;
    setMsg(null);
    setAddNo(String(nextNo));
    setAddName('');
    setAddDetail('');
    setShowAddModal(true);
  }

  async function handleAddSingle(e: React.FormEvent) {
    e.preventDefault();
    setAddingSingle(true);
    const res = await addSingleCandidateAction(pin, {
      eventId,
      eventSlug,
      candidateNo: Number(addNo),
      name: addName,
      detail: addDetail,
    });
    setAddingSingle(false);

    if (!res.success) {
      setMsg({ type: 'err', text: res.error || 'เพิ่มผู้เข้าประกวดไม่สำเร็จ' });
      return;
    }

    setCandidates((prev) =>
      [...prev, res.candidate].sort((a, b) => a.candidate_no - b.candidate_no)
    );
    setShowAddModal(false);
    setMsg({ type: 'ok', text: `เพิ่มผู้เข้าประกวดหมายเลข ${addNo} เรียบร้อยแล้ว` });
    router.refresh();
  }

  function openEditModal(c: ManagedCandidate) {
    setMsg(null);
    setEditing(c);
    setEditNo(String(c.candidate_no));
    setEditName(c.name);
    setEditDetail(c.detail ?? '');
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusyId(editing.id);
    const res = await updateCandidateAction(pin, {
      eventId,
      eventSlug,
      candidateId: editing.id,
      candidateNo: Number(editNo),
      name: editName,
      detail: editDetail,
    });
    setBusyId(null);

    if (!res.success) {
      setMsg({ type: 'err', text: res.error || 'แก้ไขข้อมูลไม่สำเร็จ' });
      return;
    }

    setCandidates((prev) =>
      prev
        .map((c) =>
          c.id === editing.id
            ? {
                ...c,
                candidate_no: Number(editNo),
                name: editName.trim(),
                detail: editDetail.trim() || null,
              }
            : c
        )
        .sort((a, b) => a.candidate_no - b.candidate_no)
    );
    setEditing(null);
    setMsg({ type: 'ok', text: `อัปเดตข้อมูลหมายเลข ${editNo} เรียบร้อยแล้ว` });
    router.refresh();
  }

  async function handleDelete(c: ManagedCandidate) {
    if (c.total_votes > 0 && isOpen) {
      setMsg({
        type: 'err',
        text: `หมายเลข ${c.candidate_no} มีคะแนนโหวตแล้ว ${c.total_votes} คะแนน กรุณาปิดรับโหวตก่อนลบรายชื่อ`,
      });
      return;
    }

    const promptText =
      c.total_votes > 0
        ? `หมายเลข ${c.candidate_no} — ${c.name} มีคะแนนโหวต ${c.total_votes} คะแนน\nหากลบ ระบบจะลบคะแนนของเบอร์นี้และคืนสิทธิ์ให้นักเรียนที่โหวตเบอร์นี้ด้วย ยืนยันหรือไม่?`
        : `ยืนยันการลบผู้เข้าประกวด "หมายเลข ${c.candidate_no} — ${c.name}" หรือไม่?`;

    if (!window.confirm(promptText)) return;

    setBusyId(c.id);
    setMsg(null);

    const res = await deleteCandidateAction(pin, {
      eventId,
      eventSlug,
      candidateId: c.id,
      forceWithVotes: c.total_votes > 0,
    });
    setBusyId(null);

    if (!res.success) {
      setMsg({ type: 'err', text: res.error || 'ลบไม่สำเร็จ' });
      return;
    }

    setCandidates((prev) => prev.filter((item) => item.id !== c.id));
    setMsg({ type: 'ok', text: `ลบหมายเลข ${c.candidate_no} (${c.name}) เรียบร้อยแล้ว` });
    router.refresh();
  }

  async function handleDeleteAllCandidates() {
    if (!candidates.length) return;
    const totalVotes = candidates.reduce((sum, c) => sum + c.total_votes, 0);
    if (totalVotes > 0 && isOpen) {
      setMsg({
        type: 'err',
        text: `งานนี้มีคะแนนโหวตแล้ว ${totalVotes} คะแนน กรุณาปิดรับโหวตก่อนล้างรายชื่อผู้เข้าประกวดทั้งหมด`,
      });
      return;
    }

    const promptText =
      totalVotes > 0
        ? `ยืนยันลบรายชื่อผู้เข้าประกวดทั้งหมด (${candidates.length} รายการ) หรือไม่?\nคะแนนโหวต ${totalVotes} คะแนนจะถูกล้างและคืนสิทธิ์ให้นักเรียนทุกคน`
        : `ยืนยันลบรายชื่อผู้เข้าประกวดทั้งหมด (${candidates.length} รายการ) และรูปภาพทั้งหมดหรือไม่?`;

    if (!window.confirm(promptText)) return;

    setBusyId('__all__');
    setMsg(null);
    const res = await deleteAllCandidatesAction(pin, {
      eventId,
      eventSlug,
      forceWithVotes: totalVotes > 0,
    });
    setBusyId(null);

    if (!res.success) {
      setMsg({ type: 'err', text: res.error || 'ล้างรายชื่อไม่สำเร็จ' });
      return;
    }

    setCandidates([]);
    setMsg({ type: 'ok', text: 'ล้างรายชื่อผู้เข้าประกวดทั้งหมดเรียบร้อยแล้ว' });
    router.refresh();
  }

  async function uploadSingleCandidatePhoto(
    c: ManagedCandidate,
    file: File
  ): Promise<{ ok: true; imageUrl: string } | { ok: false; error: string }> {
    const webpBlob = await compressToWebP(file);
    const formData = new FormData();
    formData.append('pin', pin);
    formData.append('eventId', eventId);
    formData.append('candidateId', c.id);
    formData.append('candidateNo', String(c.candidate_no));
    formData.append(
      'file',
      new File([webpBlob], `c-${c.candidate_no}.webp`, { type: 'image/webp' })
    );

    const res = await uploadCandidateImageAction(formData);
    if (!res.success || !res.imageUrl) {
      return { ok: false, error: res.error || 'อัปโหลดไม่สำเร็จ' };
    }
    return { ok: true, imageUrl: res.imageUrl };
  }

  async function handleSelectImage(c: ManagedCandidate, file?: File) {
    if (!file) return;
    setUploadingId(c.id);
    setMsg(null);
    try {
      const result = await uploadSingleCandidatePhoto(c, file);
      if (!result.ok) {
        setMsg({ type: 'err', text: `เบอร์ ${c.candidate_no} ผิดพลาด: ${result.error}` });
      } else {
        setCandidates((prev) =>
          prev.map((item) => (item.id === c.id ? { ...item, image_url: result.imageUrl } : item))
        );
        setMsg({ type: 'ok', text: `อัปโหลดรูปหมายเลข ${c.candidate_no} สำเร็จ` });
      }
    } catch (err) {
      setMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setUploadingId(null);
    }
  }

  async function handleBulkImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!fileList.length) return;

    const byNo = new Map<number, ManagedCandidate>();
    for (const c of candidates) {
      byNo.set(c.candidate_no, c);
    }

    const matched: { file: File; candidate: ManagedCandidate }[] = [];
    const unmatched: string[] = [];

    for (const file of fileList) {
      const no = extractCandidateNoFromFilename(file.name);
      const target = no ? byNo.get(no) : undefined;
      if (target) {
        matched.push({ file, candidate: target });
      } else {
        unmatched.push(file.name);
      }
    }

    if (!matched.length) {
      setMsg({
        type: 'err',
        text: `ไม่พบไฟล์ที่ตรงกับหมายเลขผู้สมัคร (${unmatched.slice(0, 5).join(', ')}) — กรุณาตั้งชื่อไฟล์ให้มีเลขเบอร์ เช่น 1.jpg, 02.png, เบอร์3.jpg`,
      });
      return;
    }

    setMsg(null);
    setBulkProgress({ current: 0, total: matched.length });

    let succeeded = 0;
    const failed: string[] = [];

    for (let i = 0; i < matched.length; i++) {
      const { file, candidate } = matched[i];
      setBulkProgress({ current: i + 1, total: matched.length });
      setUploadingId(candidate.id);
      try {
        const result = await uploadSingleCandidatePhoto(candidate, file);
        if (result.ok) {
          succeeded++;
          setCandidates((prev) =>
            prev.map((item) =>
              item.id === candidate.id ? { ...item, image_url: result.imageUrl } : item
            )
          );
        } else {
          failed.push(`#${candidate.candidate_no} (${result.error})`);
        }
      } catch (err) {
        failed.push(`#${candidate.candidate_no} (${(err as Error).message})`);
      } finally {
        setUploadingId(null);
      }
    }

    setBulkProgress(null);

    const parts = [`อัปโหลดสำเร็จ ${succeeded}/${matched.length} รูป`];
    if (unmatched.length) parts.push(`ข้ามไฟล์ไม่ตรงเบอร์ ${unmatched.length} ไฟล์ (${unmatched.slice(0, 3).join(', ')})`);
    if (failed.length) parts.push(`ล้มเหลว ${failed.length} ไฟล์: ${failed.slice(0, 2).join(', ')}`);

    setMsg({
      type: succeeded > 0 && !failed.length ? 'ok' : 'err',
      text: parts.join(' • '),
    });
    router.refresh();
  }

  return (
    <section
      id="candidates-section"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 sm:text-base">
            จัดการผู้เข้าประกวดและรูปภาพ ({candidates.length} รายการ)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            อัปโหลดทีละรูปหรือหลายรูปพร้อมกัน (ตั้งชื่อไฟล์ให้มีเลขเบอร์ เช่น 1.jpg, 02.png, เบอร์3.jpg) ระบบย่อเป็น WebP อัตโนมัติ
          </p>
        </div>

        <div className="relative flex flex-wrap items-center gap-2">
          <input
            ref={bulkInputRef}
            type="file"
            accept="image/*"
            multiple
            disabled={bulkProgress !== null || !candidates.length}
            onChange={handleBulkImageUpload}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => {
              setToolsOpen(false);
              openAddModal();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" />
            เพิ่มผู้เข้าประกวด
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setToolsOpen((prev) => !prev)}
              aria-expanded={toolsOpen}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <span>
                {bulkProgress
                  ? `กำลังอัปโหลด ${bulkProgress.current}/${bulkProgress.total}`
                  : 'เครื่องมือ'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
            </button>

            {toolsOpen && (
              <div className="absolute right-0 top-11 z-20 w-52 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg">
                <button
                  type="button"
                  disabled={bulkProgress !== null || !candidates.length}
                  onClick={() => {
                    setToolsOpen(false);
                    bulkInputRef.current?.click();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Images className="h-3.5 w-3.5 text-blue-600" />
                  <span>อัปโหลดหลายรูป (WebP)</span>
                </button>
                {onRequestImport && (
                  <button
                    type="button"
                    onClick={() => {
                      setToolsOpen(false);
                      onRequestImport();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                    <span>นำเข้าจาก Excel</span>
                  </button>
                )}
                {candidates.length > 0 && (
                  <button
                    type="button"
                    disabled={busyId === '__all__'}
                    onClick={() => {
                      setToolsOpen(false);
                      handleDeleteAllCandidates();
                    }}
                    className="mt-1 flex w-full items-center gap-2 border-t border-slate-100 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{busyId === '__all__' ? 'กำลังล้าง...' : 'ล้างผู้สมัครทั้งหมด'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {bulkProgress && (
        <div className="mt-3 space-y-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-blue-800">
            <span>กำลังย่อรูป WebP และอัปโหลดอัตโนมัติ...</span>
            <span className="tabular-nums">
              {bulkProgress.current} / {bulkProgress.total}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-blue-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{
                width: `${Math.round((bulkProgress.current / bulkProgress.total) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {msg && (
        <div
          className={`mt-3 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
            msg.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {candidates.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          ยังไม่มีรายชื่อผู้เข้าประกวด กด &ldquo;+ เพิ่มผู้เข้าประกวด&rdquo; หรือนำเข้าจาก Excel ด้านบน
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {candidates.map((c) => {
            const rank = rankById.get(c.id);
            return (
              <div
                key={c.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-3 transition hover:border-slate-300"
              >
                <div className="flex gap-3">
                  {/* รูปแนวตั้งฝั่งซ้าย */}
                  <label className="relative block h-24 w-20 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-slate-100 transition hover:opacity-90">
                    {c.image_url ? (
                      <img
                        src={c.image_url}
                        alt={c.name}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-1 border border-dashed border-slate-300 rounded-lg text-[10px] font-semibold text-slate-500 hover:border-blue-400 hover:text-blue-600">
                        <ImagePlus className="h-4 w-4" />
                        <span>อัปโหลดรูป</span>
                      </div>
                    )}
                    <span
                      className={`absolute left-1.5 top-1.5 rounded-md px-1.5 py-0.5 text-[10px] font-bold shadow-xs ${
                        rank === 1
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-white/90 text-slate-700'
                      }`}
                    >
                      #{c.candidate_no}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingId === c.id}
                      onChange={(e) => handleSelectImage(c, e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>

                  {/* ข้อมูลและคะแนนฝั่งขวา */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="line-clamp-2 text-xs font-bold leading-snug text-slate-900">
                      หมายเลข {c.candidate_no} — {c.name}
                    </h3>
                    <p className="flex items-center gap-1 truncate text-[11px] text-slate-500">
                      <User className="h-3 w-3 shrink-0 text-slate-400" />
                      <span className="truncate">{c.detail || '-'}</span>
                    </p>
                    <div className="pt-0.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          rank === 1
                            ? 'bg-amber-100 text-amber-800'
                            : rank === 2
                              ? 'bg-slate-200/80 text-slate-700'
                              : rank === 3
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {rank && rank <= 3 ? (
                          <Medal className="h-3 w-3 shrink-0" strokeWidth={2.3} />
                        ) : (
                          <Star className="h-3 w-3 fill-emerald-500 text-emerald-600" />
                        )}
                        {c.total_votes.toLocaleString()} คะแนน
                        {rank === 1
                          ? ' (ทอง)'
                          : rank === 2
                            ? ' (เงิน)'
                            : rank === 3
                              ? ' (ทองแดง)'
                              : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {/* แถวปุ่มดำเนินการแบบกระชับ: ปุ่มหลักเปลี่ยนรูป + เมนู ⋯ */}
                <div className="relative flex items-center gap-1.5 border-t border-slate-100 pt-2.5">
                  <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50">
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${uploadingId === c.id ? 'animate-spin text-blue-600' : 'text-slate-500'}`}
                    />
                    <span>{uploadingId === c.id ? 'กำลังอัปโหลด...' : 'เปลี่ยนรูป'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingId === c.id}
                      onChange={(e) => handleSelectImage(c, e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuId((prev) => (prev === c.id ? null : c.id))
                      }
                      aria-label={`จัดการหมายเลข ${c.candidate_no}`}
                      aria-expanded={openMenuId === c.id}
                      className="flex h-8 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>

                    {openMenuId === c.id && (
                      <div className="absolute right-0 bottom-10 z-20 w-40 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            openEditModal(c);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5 text-slate-500" />
                          <span>แก้ไขข้อมูล</span>
                        </button>

                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() => {
                            setOpenMenuId(null);
                            handleDelete(c);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{busyId === c.id ? 'กำลังลบ...' : 'ลบผู้สมัคร'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal เพิ่มผู้เข้าประกวดรายคน */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-candidate-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <h3 id="add-candidate-title" className="text-base font-bold text-slate-900">
              เพิ่มผู้เข้าประกวดใหม่
            </h3>
            <form onSubmit={handleAddSingle} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">หมายเลข</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={addNo}
                  onChange={(e) => setAddNo(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  ชื่อผู้เข้าประกวด
                </label>
                <input
                  type="text"
                  required
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                  placeholder="เช่น นายธนภัทร ใจดี"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  รายละเอียด (เช่น ห้องเรียน)
                </label>
                <input
                  type="text"
                  value={addDetail}
                  onChange={(e) => setAddDetail(e.target.value)}
                  placeholder="เช่น ม.6/2"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 rounded-xl border border-slate-200 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={addingSingle}
                  className="flex-1 rounded-xl bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {addingSingle ? 'กำลังบันทึก...' : 'เพิ่มผู้เข้าประกวด'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal แก้ไขผู้เข้าประกวด */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-candidate-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <h3 id="edit-candidate-title" className="text-base font-bold text-slate-900">
              แก้ไขข้อมูลผู้เข้าประกวด
            </h3>
            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">หมายเลข</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editNo}
                  onChange={(e) => setEditNo(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  ชื่อผู้เข้าประกวด
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  รายละเอียด (เช่น ห้องเรียน)
                </label>
                <input
                  type="text"
                  value={editDetail}
                  onChange={(e) => setEditDetail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="flex-1 rounded-xl border border-slate-200 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={busyId === editing.id}
                  className="flex-1 rounded-xl bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {busyId === editing.id ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
