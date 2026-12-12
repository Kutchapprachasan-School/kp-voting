'use client';

import { useState } from 'react';
import * as XLSX from 'xlsx';
import { FileSpreadsheet } from 'lucide-react';
import { getEventExportDataAction } from '@/app/actions';

type Props = {
  pin: string;
  eventId: string;
  eventSlug: string;
  onStatus?: (msg: string) => void;
  className?: string;
};

export default function ExportExcelButton({
  pin,
  eventId,
  eventSlug,
  onStatus,
  className,
}: Props) {
  const [exporting, setExporting] = useState(false);

  async function handleExport() {
    if (!pin) {
      onStatus?.('กรุณากรอก Admin PIN ก่อนส่งออกไฟล์ Excel');
      return;
    }

    setExporting(true);
    onStatus?.('');

    try {
      const res = await getEventExportDataAction(pin, eventId);
      if (!res.success) {
        onStatus?.(`ส่งออกไม่สำเร็จ: ${res.error}`);
        return;
      }

      const { event, scores, classrooms, exportedAt } = res.data;

      // 1. Sheet 1: ผลคะแนนโหวต
      const totalVotes = scores.reduce((sum, s) => sum + s.total_votes, 0);
      const scoreSheetRows = scores.map((item, idx) => ({
        อันดับ: idx + 1,
        หมายเลข: item.candidate_no,
        ชื่อผู้เข้าประกวด: item.name,
        รายละเอียด: item.detail || '-',
        คะแนนโหวต: item.total_votes,
        'ร้อยละ (%)': totalVotes > 0 ? Number(((item.total_votes / totalVotes) * 100).toFixed(2)) : 0,
      }));

      scoreSheetRows.push({
        อันดับ: '' as unknown as number,
        หมายเลข: '' as unknown as number,
        ชื่อผู้เข้าประกวด: 'รวมคะแนนทั้งหมด',
        รายละเอียด: `${scores.length} รายการ`,
        คะแนนโหวต: totalVotes,
        'ร้อยละ (%)': totalVotes > 0 ? 100 : 0,
      });

      // 2. Sheet 2: สถิติรายห้องเรียน
      const sortedClassrooms = [...classrooms].sort((a, b) => {
        if (a.classroom === 'ไม่ระบุห้องเรียน') return 1;
        if (b.classroom === 'ไม่ระบุห้องเรียน') return -1;
        return a.classroom.localeCompare(b.classroom, 'th', { numeric: true });
      });

      const sumStudents = sortedClassrooms.reduce((s, r) => s + r.total_students, 0);
      const sumVoted = sortedClassrooms.reduce((s, r) => s + r.voted_count, 0);
      const sumNotVoted = sortedClassrooms.reduce((s, r) => s + r.not_voted_count, 0);
      const overallTurnout = sumStudents > 0 ? Number(((sumVoted / sumStudents) * 100).toFixed(2)) : 0;

      const classroomSheetRows = sortedClassrooms.map((c) => ({
        ห้องเรียน: c.classroom,
        'ผู้มีสิทธิ์ทั้งหมด (คน)': c.total_students,
        'ใช้สิทธิ์แล้ว (คน)': c.voted_count,
        'ยังไม่ใช้สิทธิ์ (คน)': c.not_voted_count,
        'ร้อยละการใช้สิทธิ์ (%)': c.turnout_percent,
      }));

      classroomSheetRows.push({
        ห้องเรียน: 'รวมทั้งโรงเรียน',
        'ผู้มีสิทธิ์ทั้งหมด (คน)': sumStudents,
        'ใช้สิทธิ์แล้ว (คน)': sumVoted,
        'ยังไม่ใช้สิทธิ์ (คน)': sumNotVoted,
        'ร้อยละการใช้สิทธิ์ (%)': overallTurnout,
      });

      // 3. Sheet 3: สรุปภาพรวมงาน
      const exportedThaiTime = new Date(exportedAt).toLocaleString('th-TH', {
        timeZone: 'Asia/Bangkok',
        dateStyle: 'long',
        timeStyle: 'medium',
      });

      const summarySheetRows = [
        { หัวข้อ: 'ชื่องานประกวด', ข้อมูล: event.title },
        { หัวข้อ: 'รหัสลิงก์ (Slug)', ข้อมูล: event.slug },
        { หัวข้อ: 'สถานะการโหวตขณะส่งออก', ข้อมูล: event.is_open ? 'กำลังเปิดรับโหวต' : 'ปิดรับโหวตแล้ว' },
        { หัวข้อ: 'วันเวลาที่ส่งออกรายงาน', ข้อมูล: exportedThaiTime },
        { หัวข้อ: 'จำนวนผู้เข้าประกวด (รายการ)', ข้อมูล: scores.length },
        { หัวข้อ: 'จำนวนผู้มีสิทธิ์โหวตทั้งหมด (คน)', ข้อมูล: sumStudents },
        { หัวข้อ: 'จำนวนผู้มาใช้สิทธิ์แล้ว (คน)', ข้อมูล: sumVoted },
        { หัวข้อ: 'ร้อยละผู้มาใช้สิทธิ์ (%)', ข้อมูล: overallTurnout },
        { หัวข้อ: 'ผลรวมคะแนนโหวตทั้งหมด (คะแนน)', ข้อมูล: totalVotes },
      ];

      const workbook = XLSX.utils.book_new();

      const wsScores = XLSX.utils.json_to_sheet(scoreSheetRows);
      wsScores['!cols'] = [
        { wch: 10 },
        { wch: 12 },
        { wch: 30 },
        { wch: 24 },
        { wch: 15 },
        { wch: 14 },
      ];
      XLSX.utils.book_append_sheet(workbook, wsScores, 'ผลคะแนนโหวต');

      const wsClassrooms = XLSX.utils.json_to_sheet(classroomSheetRows);
      wsClassrooms['!cols'] = [
        { wch: 20 },
        { wch: 22 },
        { wch: 20 },
        { wch: 20 },
        { wch: 22 },
      ];
      XLSX.utils.book_append_sheet(workbook, wsClassrooms, 'สถิติรายห้องเรียน');

      const wsSummary = XLSX.utils.json_to_sheet(summarySheetRows);
      wsSummary['!cols'] = [{ wch: 32 }, { wch: 42 }];
      XLSX.utils.book_append_sheet(workbook, wsSummary, 'สรุปภาพรวมงาน');

      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
      XLSX.writeFile(workbook, `vote-report-${eventSlug}-${stamp}.xlsx`);

      onStatus?.('ส่งออกไฟล์ Excel เรียบร้อยแล้ว');
    } catch (err) {
      onStatus?.(`เกิดข้อผิดพลาดในการสร้างไฟล์: ${(err as Error).message}`);
    } finally {
      setExporting(false);
    }
  }

  return (
    <button
      type="button"
      disabled={exporting}
      onClick={handleExport}
      className={
        className ??
        'inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60'
      }
    >
      <FileSpreadsheet className="h-3.5 w-3.5" />
      {exporting ? 'กำลังสร้างไฟล์...' : 'ส่งออกผลโหวต (.xlsx)'}
    </button>
  );
}
