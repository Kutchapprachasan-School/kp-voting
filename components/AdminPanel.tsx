'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Home,
  LogOut,
  Menu,
  Plus,
  Settings,
  Trophy,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  adminLogoutAction,
  copyVotersAction,
  createEventAction,
  importCandidatesAction,
  importVotersAction,
  setEventCountdownAction,
  toggleEventStatusAction,
  toggleScoreboardVisibilityAction,
  type ClassroomTurnoutRow,
} from '@/app/actions';
import type { AppSettings } from '@/lib/app-settings';
import SchoolBrand from './SchoolBrand';
import EventQrCard from './EventQrCard';
import ExportExcelButton from './ExportExcelButton';
import VoterHelpDesk from './VoterHelpDesk';
import CandidateManager, { type ManagedCandidate } from './CandidateManager';
import SchoolSettingsCard from './SchoolSettingsCard';
import EventDangerZone from './EventDangerZone';
import AdminStatsView from './AdminStatsView';
import ClassroomTurnoutChart from './ClassroomTurnoutChart';

type AdminSection = 'overview' | 'events' | 'candidates' | 'voters' | 'stats' | 'settings';

const VALID_SECTIONS: AdminSection[] = [
  'overview',
  'events',
  'candidates',
  'voters',
  'stats',
  'settings',
];

const SECTION_TITLES: Record<AdminSection, string> = {
  overview: 'ภาพรวมระบบ (Overview)',
  events: 'จัดการงานประกวด (Events)',
  candidates: 'จัดการผู้เข้าประกวด (Candidates)',
  voters: 'รายชื่อนักเรียนและนำเข้าข้อมูล (Voters)',
  stats: 'สถิติและผลคะแนน (Statistics)',
  settings: 'ตั้งค่าข้อมูลโรงเรียน (Settings)',
};

type EventItem = {
  id: string;
  title: string;
  slug: string;
  is_open: boolean;
  show_scoreboard: boolean;
  closesAt?: string | null;
};
type CandidateRow = { candidate_no: number; name: string; detail?: string; image_url?: string };
type VoterRow = { student_id: string; verify_code?: string; classroom?: string };

type Props = {
  events: EventItem[];
  activeEvent: EventItem | null;
  candidates: ManagedCandidate[];
  classrooms: ClassroomTurnoutRow[];
  schoolSettings: AppSettings;
  initialSection?: string;
  stats: {
    candidateCount: number;
    totalVoters: number;
    votedCount: number;
    totalVotes: number;
  };
};

export default function AdminPanel({
  events,
  activeEvent,
  candidates,
  classrooms,
  schoolSettings: initialSchoolSettings,
  initialSection,
  stats,
}: Props) {
  const router = useRouter();
  const pin = '';
  const [schoolSettings, setSchoolSettings] = useState<AppSettings>(initialSchoolSettings);
  const [isOpen, setIsOpen] = useState(activeEvent?.is_open ?? false);
  const [showScoreboard, setShowScoreboard] = useState(activeEvent?.show_scoreboard ?? false);
  const [closesAt, setClosesAt] = useState<string | null>(activeEvent?.closesAt ?? null);
  const [customCloseAt, setCustomCloseAt] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [tab, setTab] = useState<'candidates' | 'voters'>('candidates');
  const [activeNav, setActiveNav] = useState<AdminSection>(() =>
    VALID_SECTIONS.includes(initialSection as AdminSection)
      ? (initialSection as AdminSection)
      : 'overview'
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [eventToolsOpen, setEventToolsOpen] = useState(false);

  // State สร้างงานประกวดใหม่
  const [showCreateForm, setShowCreateForm] = useState(events.length === 0);
  const [newTitle, setNewTitle] = useState('');
  const [newSlug, setNewSlug] = useState('');

  // State คัดลอกรายชื่อนักเรียนข้ามงาน
  const [copySourceId, setCopySourceId] = useState('');

  // State พรีวิว Excel & Drag-drop
  const [candidatePreview, setCandidatePreview] = useState<CandidateRow[]>([]);
  const [voterPreview, setVoterPreview] = useState<VoterRow[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const otherEvents = events.filter((e) => e.id !== activeEvent?.id);

  useEffect(() => {
    if (!closesAt || !isOpen) return;
    setNowMs(Date.now());
    const tick = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (now >= Date.parse(closesAt)) {
        setIsOpen(false);
        setClosesAt(null);
        setStatusMsg('ครบกำหนดเวลาแล้ว ระบบปิดรับโหวตอัตโนมัติ');
        router.refresh();
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [closesAt, isOpen, router]);

  const countdownText = (() => {
    if (!closesAt || !isOpen) return null;
    const diff = Math.max(0, Date.parse(closesAt) - nowMs);
    const totalSec = Math.ceil(diff / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  })();
  const notVotedCount = Math.max(0, stats.totalVoters - stats.votedCount);
  const turnoutPercent =
    stats.totalVoters > 0
      ? Number(((stats.votedCount / stats.totalVoters) * 100).toFixed(1))
      : 0;

  async function processExcelFile(file: File) {
    setStatusMsg(null);
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, string>>(firstSheet, {
      raw: false,
      defval: '',
    });

    if (tab === 'candidates') {
      const parsed: CandidateRow[] = rawRows
        .map((r) => ({
          candidate_no: Number(r.candidate_no),
          name: String(r.name || '').trim(),
          detail: String(r.detail || '').trim(),
          image_url: String(r.image_url || '').trim(),
        }))
        .filter((r) => !Number.isNaN(r.candidate_no) && r.name.length > 0);
      setCandidatePreview(parsed);
    } else {
      const parsed: VoterRow[] = rawRows
        .map((r) => ({
          student_id: String(r.student_id || '').trim(),
          verify_code: String(r.verify_code || '').trim(),
          classroom: String(r.classroom || '').trim(),
        }))
        .filter((r) => r.student_id.length > 0);
      setVoterPreview(parsed);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) await processExcelFile(file);
  }

  async function handleFileDrop(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await processExcelFile(file);
  }

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);

    const res = await createEventAction(pin, { title: newTitle, slug: newSlug });
    setBusy(false);

    if (!res.success || !res.eventId) {
      setStatusMsg(`ผิดพลาด: ${res.error}`);
      return;
    }

    setNewTitle('');
    setNewSlug('');
    setShowCreateForm(false);
    router.push(`/admin?eventId=${res.eventId}`);
  }

  async function handleCopyVoters() {
    if (!activeEvent) return;
    if (!copySourceId) return setStatusMsg('กรุณาเลือกงานต้นทางที่ต้องการดึงรายชื่อนักเรียน');

    setBusy(true);
    const res = await copyVotersAction(pin, copySourceId, activeEvent.id);
    setBusy(false);

    if (res.success) {
      setStatusMsg(`คัดลอกรายชื่อนักเรียนเพิ่มสำเร็จ ${res.count} คน`);
      router.refresh();
    } else {
      setStatusMsg(`ผิดพลาด: ${res.error}`);
    }
  }

  async function handleUpload() {
    if (!activeEvent) return;
    setBusy(true);
    setStatusMsg(null);

    if (tab === 'candidates') {
      const res = await importCandidatesAction(pin, activeEvent.id, candidatePreview);
      setStatusMsg(
        res.success ? `นำเข้าผู้เข้าประกวดสำเร็จ ${res.count} รายการ` : `ผิดพลาด: ${res.error}`
      );
      if (res.success) {
        setCandidatePreview([]);
        router.refresh();
      }
    } else {
      const res = await importVotersAction(pin, activeEvent.id, voterPreview);
      setStatusMsg(
        res.success ? `นำเข้ารายชื่อนักเรียนสำเร็จ ${res.count} คน` : `ผิดพลาด: ${res.error}`
      );
      if (res.success) {
        setVoterPreview([]);
        router.refresh();
      }
    }
    setBusy(false);
  }

  async function handleToggleOpen() {
    if (!activeEvent) return;
    setBusy(true);
    const nextState = !isOpen;
    const res = await toggleEventStatusAction(pin, activeEvent.id, nextState);
    if (res.success) {
      setIsOpen(nextState);
      if (!nextState) setClosesAt(null);
      setStatusMsg(nextState ? 'เปิดรับโหวตเรียบร้อยแล้ว' : 'ปิดรับโหวตเรียบร้อยแล้ว');
      router.refresh();
    } else {
      setStatusMsg(`ผิดพลาด: ${res.error}`);
    }
    setBusy(false);
  }

  async function handleSetCountdown(targetIso: string | null, label?: string) {
    if (!activeEvent) return;
    setBusy(true);
    setStatusMsg(null);
    const res = await setEventCountdownAction(pin, activeEvent.id, targetIso);
    setBusy(false);
    if (!res.success) {
      setStatusMsg(`ผิดพลาด: ${res.error}`);
      return;
    }
    setClosesAt(res.closesAt);
    if (res.closesAt) {
      setIsOpen(true);
      setStatusMsg(label ? `ตั้งเวลาปิดรับโหวตอัตโนมัติ (${label}) และเปิดรับโหวตแล้ว` : 'ตั้งเวลาปิดรับโหวตอัตโนมัติเรียบร้อยแล้ว');
    } else {
      setStatusMsg('ยกเลิกการตั้งเวลาปิดรับโหวตอัตโนมัติแล้ว');
    }
    router.refresh();
  }

  async function handleToggleScoreboard() {
    if (!activeEvent) return;
    setBusy(true);
    const nextState = !showScoreboard;
    const res = await toggleScoreboardVisibilityAction(pin, activeEvent.id, nextState);
    if (res.success) {
      setShowScoreboard(nextState);
      setStatusMsg(
        nextState
          ? 'เปิดให้นักเรียนดูผลคะแนนสด/อันดับแล้ว'
          : 'ซ่อนผลคะแนนสดแล้ว (เห็นได้เฉพาะผู้ดูแลระบบ)'
      );
      router.refresh();
    } else {
      setStatusMsg(`ผิดพลาด: ${res.error}`);
    }
    setBusy(false);
  }

  async function handleLogout() {
    await adminLogoutAction();
    router.refresh();
  }

  function handleDownloadTemplate(format: 'xlsx' | 'csv') {
    const isCandidateTab = tab === 'candidates';
    const sampleRows = isCandidateTab
      ? [
          { candidate_no: '1', name: 'นายธนภัทร ใจดี', detail: 'ม.6/2', image_url: '' },
          { candidate_no: '2', name: 'นางสาวพัชราภรณ์ สุขใจ', detail: 'ม.5/1', image_url: '' },
        ]
      : [
          { student_id: '15423', verify_code: '12345', classroom: 'ม.6/1' },
          { student_id: '15424', verify_code: '67890', classroom: 'ม.6/1' },
        ];

    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const baseName = isCandidateTab ? 'template-candidates' : 'template-voters';

    if (format === 'xlsx') {
      ws['!cols'] = isCandidateTab
        ? [{ wch: 14 }, { wch: 28 }, { wch: 16 }, { wch: 32 }]
        : [{ wch: 16 }, { wch: 16 }, { wch: 16 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, isCandidateTab ? 'candidates' : 'voters');
      XLSX.writeFile(wb, `${baseName}.xlsx`);
      return;
    }

    const csvText = '\uFEFF' + XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${baseName}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function goToSection(navKey: AdminSection, switchTab?: 'candidates' | 'voters') {
    setActiveNav(navKey);
    if (switchTab) setTab(switchTab);
    setSidebarOpen(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('section', navKey);
      if (activeEvent?.id) url.searchParams.set('eventId', activeEvent.id);
      window.history.replaceState({}, '', url.toString());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  const activeList = tab === 'candidates' ? candidatePreview : voterPreview;

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="min-w-0">
            <SchoolBrand
              schoolName={schoolSettings.schoolName}
              logoUrl={schoolSettings.logoUrl}
            />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="ปิดแถบเมนู"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="เมนูผู้ดูแลระบบ" className="space-y-1">
          <button
            type="button"
            onClick={() => goToSection('overview')}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              activeNav === 'overview'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Home className="h-4 w-4 shrink-0" />
            ภาพรวม
          </button>

          <button
            type="button"
            onClick={() => goToSection('events')}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              activeNav === 'events'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Trophy className="h-4 w-4 shrink-0" />
            งานประกวด
          </button>

          <button
            type="button"
            onClick={() => goToSection('candidates')}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              activeNav === 'candidates'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <UserCheck className="h-4 w-4 shrink-0" />
            ผู้สมัคร
          </button>

          <button
            type="button"
            onClick={() => goToSection('voters', 'voters')}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              activeNav === 'voters'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Users className="h-4 w-4 shrink-0" />
            รายชื่อนักเรียน
          </button>

          <button
            type="button"
            onClick={() => goToSection('stats')}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              activeNav === 'stats'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="h-4 w-4 shrink-0" />
            สถิติ
          </button>

          <button
            type="button"
            onClick={() => goToSection('settings')}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              activeNav === 'settings'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            ตั้งค่า
          </button>
        </nav>
      </div>

      <div className="space-y-1 border-t border-slate-100 pt-3">
        <Link
          href="/"
          className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
        >
          <span>หน้าโหวตนักเรียน</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>ออกจากระบบ</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50/70 text-slate-900">
      {/* แถบเมนูซ้าย Desktop */}
      <aside className="hidden w-56 shrink-0 border-r border-slate-200/80 bg-white lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* แถบเมนูซ้าย Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 h-full w-60 border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* พื้นที่ทำงานหลัก */}
      <main id="overview-top" className="min-w-0 flex-1 p-4 sm:p-6 lg:p-7">
        <div className="mx-auto max-w-7xl space-y-5">
          {/* แถวหัวข้อหน้าปัจจุบัน + เลือกงานประกวด */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="เปิดเมนูผู้ดูแลระบบ"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-2xl">
                {SECTION_TITLES[activeNav]}
              </h1>
            </div>

            {activeNav !== 'settings' && (
              <div className="flex max-w-full flex-wrap items-center gap-2">
                <select
                  id="event-selector"
                  aria-label="เลือกงานประกวด"
                  value={activeEvent?.id ?? ''}
                  onChange={(e) =>
                    router.push(`/admin?eventId=${e.target.value}&section=${activeNav}`)
                  }
                  className="max-w-full min-w-0 truncate rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 shadow-xs outline-none focus:border-blue-500 sm:max-w-xs sm:text-sm"
                >
                  {events.length === 0 ? (
                    <option value="">ยังไม่มีงานประกวด</option>
                  ) : (
                    events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))
                  )}
                </select>

                {activeEvent && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                        isOpen
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isOpen ? 'animate-pulse bg-emerald-500' : 'bg-rose-500'
                        }`}
                      />
                      {isOpen ? 'เปิดรับโหวต' : 'ปิดรับโหวต'}
                    </span>
                    {countdownText && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold tabular-nums text-amber-800">
                        <Clock className="h-3 w-3" />
                        ปิดใน {countdownText}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {statusMsg && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-800 sm:text-sm">
              {statusMsg}
            </div>
          )}

          {/* หน้า: ตั้งค่า (ไม่จำเป็นต้องมีงานประกวด) */}
          {activeNav === 'settings' ? (
            <SchoolSettingsCard
              pin={pin}
              settings={schoolSettings}
              onUpdated={(next) => setSchoolSettings(next)}
            />
          ) : activeNav === 'events' ? (
            <div className="space-y-5">
              <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                      ควบคุมงานประกวดปัจจุบัน
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      เปิด-ปิดรับโหวต ควบคุมการแสดงอันดับสด ส่งออกผล และสร้างงานประกวดใหม่
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCreateForm((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {showCreateForm ? 'ปิดฟอร์ม' : 'สร้างงานประกวดใหม่'}
                  </button>
                </div>

                {showCreateForm && (
                  <form
                    onSubmit={handleCreateEvent}
                    className="grid gap-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 sm:grid-cols-3"
                  >
                    <input
                      type="text"
                      required
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="ชื่องาน เช่น ประกวดร้องเพลงสากล"
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    />
                    <input
                      type="text"
                      value={newSlug}
                      onChange={(e) => setNewSlug(e.target.value)}
                      placeholder="รหัสลิงก์ภาษาอังกฤษ เช่น singing-2569"
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-indigo-500"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                    >
                      บันทึกและสลับไปงานนี้
                    </button>
                  </form>
                )}

                {activeEvent && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleToggleOpen}
                      className={`rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs transition disabled:opacity-60 ${
                        isOpen
                          ? 'bg-rose-600 hover:bg-rose-700'
                          : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      {isOpen ? 'ปิดรับโหวตงานนี้' : 'เปิดรับโหวตงานนี้'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleToggleScoreboard}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-xs transition disabled:opacity-60 ${
                        showScoreboard
                          ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {showScoreboard ? (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span>กำลังแสดงอันดับสด</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>ซ่อนอันดับสดอยู่</span>
                        </>
                      )}
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setEventToolsOpen((prev) => !prev)}
                        aria-expanded={eventToolsOpen}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
                      >
                        <span>เครื่องมือ</span>
                        <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                      </button>

                      {eventToolsOpen && (
                        <div className="absolute left-0 top-11 z-20 w-56 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg sm:left-auto sm:right-0">
                          <ExportExcelButton
                            pin={pin}
                            eventId={activeEvent.id}
                            eventSlug={activeEvent.slug}
                            onStatus={(msg) => {
                              setEventToolsOpen(false);
                              setStatusMsg(msg || null);
                            }}
                            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-60"
                          />
                          <a
                            href={`/scoreboard/${activeEvent.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => setEventToolsOpen(false)}
                            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                          >
                            <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                            <span>เปิดจอ Live Scoreboard</span>
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>

              {activeEvent && (
                <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 sm:text-base">
                        <Clock className="h-4 w-4 text-blue-600" />
                        ตั้งเวลานับถอยหลังปิดรับโหวตอัตโนมัติ
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        เมื่อครบกำหนด ระบบจะปิดรับโหวตอัตโนมัติและแสดงเวลานับถอยหลังในหน้า Live Scoreboard
                      </p>
                    </div>

                    {countdownText && (
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-extrabold tabular-nums text-amber-900">
                          <Clock className="h-3.5 w-3.5" />
                          เหลือ {countdownText}
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleSetCountdown(null)}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                        >
                          ยกเลิกเวลา
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-600">ตั้งเวลาด่วน:</span>
                    {[5, 10, 15, 30, 60].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleSetCountdown(
                            new Date(Date.now() + mins * 60_000).toISOString(),
                            `${mins} นาที`
                          )
                        }
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-blue-300 hover:bg-blue-50 disabled:opacity-50"
                      >
                        +{mins} นาที
                      </button>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!customCloseAt) return;
                      handleSetCountdown(new Date(customCloseAt).toISOString());
                    }}
                    className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3"
                  >
                    <label
                      htmlFor="custom-close-at"
                      className="text-xs font-semibold text-slate-600"
                    >
                      หรือกำหนดวันเวลาปิดเอง:
                    </label>
                    <input
                      id="custom-close-at"
                      type="datetime-local"
                      value={customCloseAt}
                      onChange={(e) => setCustomCloseAt(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      disabled={busy || !customCloseAt}
                      className="rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                    >
                      ตั้งเวลาปิด
                    </button>
                  </form>
                </section>
              )}

              {activeEvent && (
                <EventDangerZone
                  pin={pin}
                  eventId={activeEvent.id}
                  eventTitle={activeEvent.title}
                  eventSlug={activeEvent.slug}
                  isOpen={isOpen}
                  onStatus={(msg) => setStatusMsg(msg)}
                />
              )}
            </div>
          ) : !activeEvent ? (
            <div className="space-y-3 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              <p>ยังไม่มีงานประกวด กรุณาสร้างงานประกวดใหม่ก่อนเริ่มใช้งาน</p>
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(true);
                  goToSection('events');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                ไปหน้าสร้างงานประกวด
              </button>
            </div>
          ) : activeNav === 'overview' ? (
            <div className="space-y-5">
              {/* แถว KPI 4 การ์ด */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="flex items-start justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <div>
                    <p className="text-xs font-medium text-slate-500">ผู้เข้าประกวด</p>
                    <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                      {stats.candidateCount.toLocaleString()}{' '}
                      <span className="text-sm font-semibold text-slate-600">รายการ</span>
                    </p>
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-slate-500">
                    <UserCheck className="h-4 w-4" />
                  </div>
                </div>

                <div className="flex items-start justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <div>
                    <p className="text-xs font-medium text-slate-500">ผู้มีสิทธิ์โหวตทั้งหมด</p>
                    <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                      {stats.totalVoters.toLocaleString()}{' '}
                      <span className="text-sm font-semibold text-slate-600">คน</span>
                    </p>
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-slate-500">
                    <Users className="h-4 w-4" />
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-slate-500">มาใช้สิทธิ์แล้ว</p>
                      <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                        {stats.votedCount.toLocaleString()}{' '}
                        <span className="text-sm font-semibold text-slate-700">
                          คน ({turnoutPercent}%)
                        </span>
                      </p>
                    </div>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200/80 bg-emerald-50 text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${Math.min(100, turnoutPercent)}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    ยังไม่ใช้สิทธิ์ {notVotedCount.toLocaleString()} คน
                  </p>
                </div>

                <div className="flex items-start justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <div>
                    <p className="text-xs font-medium text-slate-500">คะแนนโหวตรวม</p>
                    <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                      {stats.totalVotes.toLocaleString()}{' '}
                      <span className="text-sm font-semibold text-slate-600">คะแนน</span>
                    </p>
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-slate-500">
                    <BarChart3 className="h-4 w-4" />
                  </div>
                </div>
              </div>

              {/* QR Code + สรุปการโหวตรายห้อง */}
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs xl:col-span-5">
                  <EventQrCard
                    eventTitle={activeEvent.title}
                    eventSlug={activeEvent.slug}
                    embedded
                  />
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs xl:col-span-7">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        การโหวตรายห้องเรียน ({classrooms.length} ห้อง)
                      </h2>
                      <p className="text-xs text-slate-500">
                        แสดงความคืบหน้าการใช้สิทธิ์แยกตามห้อง
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => goToSection('stats')}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      ดูสถิติและอันดับ →
                    </button>
                  </div>

                  {classrooms.length === 0 ? (
                    <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                      ยังไม่มีข้อมูลรายชื่อนักเรียนในงานนี้
                    </div>
                  ) : (
                    <div className="mt-4">
                      <ClassroomTurnoutChart classrooms={classrooms} compact />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : activeNav === 'candidates' ? (
            <CandidateManager
              pin={pin}
              eventId={activeEvent.id}
              eventSlug={activeEvent.slug}
              isOpen={isOpen}
              initialCandidates={candidates}
              onRequestImport={() => goToSection('voters', 'candidates')}
            />
          ) : activeNav === 'voters' ? (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              <div
                id="import-section"
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs xl:col-span-5"
              >
                <div className="space-y-3">
                  <h2 className="text-sm font-bold text-slate-900">Import Excel / CSV</h2>

                  <div className="flex gap-4 border-b border-slate-200 text-xs">
                    <button
                      type="button"
                      onClick={() => setTab('candidates')}
                      className={`-mb-px border-b-2 pb-2 font-semibold transition ${
                        tab === 'candidates'
                          ? 'border-blue-600 text-blue-600'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      1. อัปโหลดผู้เข้าประกวด
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('voters')}
                      className={`-mb-px border-b-2 pb-2 font-semibold transition ${
                        tab === 'voters'
                          ? 'border-blue-600 text-blue-600'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      2. รายชื่อนักเรียน ({stats.totalVoters.toLocaleString()} คน)
                    </button>
                  </div>

                  {tab === 'voters' && otherEvents.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-emerald-50 p-2.5">
                      <select
                        value={copySourceId}
                        onChange={(e) => setCopySourceId(e.target.value)}
                        aria-label="เลือกงานต้นทางสำหรับดึงรายชื่อนักเรียน"
                        className="min-w-0 flex-1 rounded-lg border border-emerald-200 bg-white px-2 py-1 text-[11px]"
                      >
                        <option value="">ดึงรายชื่อนักเรียนจากงานอื่น...</option>
                        {otherEvents.map((ev) => (
                          <option key={ev.id} value={ev.id}>
                            {ev.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busy || !copySourceId}
                        onClick={handleCopyVoters}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        ดึงรายชื่อ
                      </button>
                    </div>
                  )}

                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleFileDrop}
                    className={`flex min-h-[150px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition ${
                      isDragging
                        ? 'border-blue-500 bg-blue-50/70'
                        : 'border-slate-200 bg-slate-50/70 hover:border-blue-400 hover:bg-slate-50'
                    }`}
                  >
                    <Upload className="h-6 w-6 text-slate-400" />
                    <p className="mt-2 text-xs font-semibold text-slate-700">
                      ลากไฟล์ Excel (.xlsx) หรือคลิกเพื่ออัปโหลดรายชื่อ
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-emerald-700">
                      อัปโหลดแล้ว {stats.candidateCount} คน / นักเรียน{' '}
                      {stats.totalVoters.toLocaleString()} คน
                    </p>
                    <p className="mt-1.5 text-[10px] text-slate-400">
                      {tab === 'candidates'
                        ? 'คอลัมน์: candidate_no, name, detail, image_url'
                        : 'คอลัมน์: student_id, verify_code, classroom'}
                    </p>
                    <input
                      key={tab}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11px] text-slate-500">ดาวน์โหลดไฟล์ตัวอย่าง:</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDownloadTemplate('xlsx')}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <Download className="h-3 w-3 text-emerald-600" />
                        เทมเพลต .xlsx
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadTemplate('csv')}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <Download className="h-3 w-3 text-blue-600" />
                        เทมเพลต .csv
                      </button>
                    </div>
                  </div>
                </div>

                {activeList.length > 0 && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2">
                    <span className="text-xs font-semibold text-blue-800">
                      อ่านได้ {activeList.length} รายการ
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleUpload}
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      {busy ? 'กำลังนำเข้า...' : 'ยืนยันนำเข้า'}
                    </button>
                  </div>
                )}
              </div>

              <div className="xl:col-span-7">
                <VoterHelpDesk
                  pin={pin}
                  eventId={activeEvent.id}
                  classrooms={classrooms}
                  totalVoters={stats.totalVoters}
                  isOpen={isOpen}
                />
              </div>
            </div>
          ) : activeNav === 'stats' ? (
            <AdminStatsView
              eventSlug={activeEvent.slug}
              candidates={candidates}
              classrooms={classrooms}
              totalVoters={stats.totalVoters}
              votedCount={stats.votedCount}
            />
          ) : null}
        </div>
      </main>
    </div>
  );
}
