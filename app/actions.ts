'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase-admin';
import {
  clearAdminSessionCookie,
  isAdminAuthenticated,
  setAdminSessionCookie,
  verifyAdminPin,
} from '@/lib/admin-auth';
import { getEventClosesAt, setEventClosesAt } from '@/lib/event-timer';

// 1. ส่งผลโหวตผ่าน RPC cast_vote
export async function submitVoteAction(input: {
  eventId: string;
  candidateId: string;
  studentId: string;
  verifyCode?: string;
}) {
  const studentId = input.studentId.trim();
  const verifyCode = input.verifyCode?.trim() || null;

  if (!studentId) {
    return { success: false, error: 'กรุณากรอกรหัสนักเรียน' };
  }

  // ตรวจเวลาปิดโหวตอัตโนมัติ (ถ้าครบกำหนดแล้วให้ปิดรับโหวตทันที)
  const closesAt = await getEventClosesAt(input.eventId);
  if (closesAt && Date.now() >= Date.parse(closesAt)) {
    await supabaseAdmin.from('events').update({ is_open: false }).eq('id', input.eventId);
    await setEventClosesAt(input.eventId, null).catch(() => {});
    revalidatePath('/', 'layout');
    return { success: false, error: 'หมดเวลาการโหวตแล้ว ระบบปิดรับโหวตอัตโนมัติ' };
  }

  const { data, error } = await supabaseAdmin.rpc('cast_vote', {
    p_event_id: input.eventId,
    p_candidate_id: input.candidateId,
    p_student_id: studentId,
    p_verify_code: verifyCode,
  });

  if (error) {
    return { success: false, error: 'เกิดข้อผิดพลาดในการเชื่อมต่อระบบ กรุณาลองใหม่' };
  }

  revalidatePath('/scoreboard');
  return data as { success: boolean; message?: string; error?: string };
}

// ตรวจสอบสิทธิ์ผู้ดูแลระบบ (ใช้ Session Cookie เป็นหลัก, รองรับ legacy pin สำรอง)
async function assertAdmin(pin?: string) {
  if (await isAdminAuthenticated()) return;
  if (pin && verifyAdminPin(pin)) return;
  throw new Error('กรุณาเข้าสู่ระบบผู้ดูแลระบบก่อนดำเนินการ');
}

// เข้าสู่ระบบผู้ดูแลระบบ (สร้าง HttpOnly Session Cookie)
export async function adminLoginAction(pin: string) {
  const cleanPin = pin.trim();
  if (!cleanPin || !verifyAdminPin(cleanPin)) {
    return { success: false as const, error: 'รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง' };
  }
  await setAdminSessionCookie();
  revalidatePath('/admin');
  return { success: true as const };
}

// ออกจากระบบผู้ดูแลระบบ
export async function adminLogoutAction() {
  await clearAdminSessionCookie();
  revalidatePath('/admin');
  return { success: true as const };
}

// เปิด/ปิดการแสดงผลคะแนนสด (Scoreboard) ให้สาธารณะดูได้
export async function toggleScoreboardVisibilityAction(
  pin: string,
  eventId: string,
  showScoreboard: boolean
) {
  try {
    await assertAdmin(pin);
    const { error } = await supabaseAdmin
      .from('events')
      .update({ show_scoreboard: showScoreboard })
      .eq('id', eventId);

    if (error) {
      if (error.message?.includes('show_scoreboard')) {
        return {
          success: false as const,
          error: 'ยังไม่มีคอลัมน์ show_scoreboard ในฐานข้อมูล กรุณารันคำสั่ง ALTER TABLE ใน Supabase SQL Editor',
        };
      }
      throw error;
    }

    revalidatePath('/', 'layout');
    return { success: true as const };
  } catch (err) {
    return { success: false as const, error: (err as Error).message };
  }
}

// 2. เปิด/ปิดรับโหวต
export async function toggleEventStatusAction(pin: string, eventId: string, isOpen: boolean) {
  try {
    await assertAdmin(pin);
    const { error } = await supabaseAdmin
      .from('events')
      .update({ is_open: isOpen })
      .eq('id', eventId);

    if (error) throw error;
    if (!isOpen) {
      await setEventClosesAt(eventId, null).catch(() => {});
    }
    revalidatePath('/', 'layout');
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// 2b. ตั้งเวลาหรือยกเลิกการนับถอยหลังปิดรับโหวตอัตโนมัติ
export async function setEventCountdownAction(
  pin: string,
  eventId: string,
  closesAtIso: string | null
) {
  try {
    await assertAdmin(pin);

    if (!closesAtIso) {
      await setEventClosesAt(eventId, null);
      revalidatePath('/', 'layout');
      return { success: true as const, closesAt: null };
    }

    const parsedMs = Date.parse(closesAtIso);
    if (Number.isNaN(parsedMs) || parsedMs <= Date.now()) {
      return {
        success: false as const,
        error: 'กรุณากำหนดเวลาปิดรับโหวตให้อยู่ในอนาคต',
      };
    }

    const normalizedIso = new Date(parsedMs).toISOString();
    await setEventClosesAt(eventId, normalizedIso);

    // เปิดรับโหวตอัตโนมัติหากงานยังปิดอยู่เมื่อตั้งเวลานับถอยหลัง
    await supabaseAdmin.from('events').update({ is_open: true }).eq('id', eventId);

    revalidatePath('/', 'layout');
    return { success: true as const, closesAt: normalizedIso };
  } catch (err) {
    return { success: false as const, error: (err as Error).message };
  }
}

// 3. นำเข้ารายชื่อผู้เข้าประกวด (Upsert ตามหมายเลขผู้เข้าประกวด)
export async function importCandidatesAction(
  pin: string,
  eventId: string,
  rows: { candidate_no: number; name: string; detail?: string; image_url?: string }[]
) {
  try {
    await assertAdmin(pin);
    if (!rows.length) return { success: false, error: 'ไม่พบข้อมูลในไฟล์' };

    const payload = rows.map((r) => ({
      event_id: eventId,
      candidate_no: Number(r.candidate_no),
      name: r.name.trim(),
      detail: r.detail?.trim() || null,
      image_url: r.image_url?.trim() || null,
    }));

    const { error } = await supabaseAdmin
      .from('candidates')
      .upsert(payload, { onConflict: 'event_id,candidate_no' });

    if (error) throw error;
    revalidatePath('/', 'layout');
    return { success: true, count: payload.length };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// 4. นำเข้ารายชื่อนักเรียนผู้มีสิทธิ์โหวต (ไม่เขียนทับสถานะ has_voted ของคนที่โหวตแล้ว)
export async function importVotersAction(
  pin: string,
  eventId: string,
  rows: { student_id: string; verify_code?: string; classroom?: string }[]
) {
  try {
    await assertAdmin(pin);
    if (!rows.length) return { success: false, error: 'ไม่พบข้อมูลในไฟล์' };

    // กรองรหัสซ้ำในไฟล์เดียวกันก่อนส่งเข้าฐานข้อมูล
    const uniqueMap = new Map<
      string,
      { event_id: string; student_id: string; verify_code: string | null; classroom: string | null }
    >();
    for (const r of rows) {
      const sid = r.student_id.trim();
      if (!sid) continue;
      uniqueMap.set(sid, {
        event_id: eventId,
        student_id: sid,
        verify_code: r.verify_code?.trim() || null,
        classroom: r.classroom?.trim() || null,
      });
    }

    const payload = Array.from(uniqueMap.values());
    const CHUNK_SIZE = 500;

    // แบ่งส่งทีละ 500 แถว เพื่อรองรับโรงเรียนที่มีนักเรียนหลักพันคน
    for (let i = 0; i < payload.length; i += CHUNK_SIZE) {
      const chunk = payload.slice(i, i + CHUNK_SIZE);
      const { error } = await supabaseAdmin
        .from('eligible_voters')
        .upsert(chunk, { onConflict: 'event_id,student_id' });
      if (error) throw error;
    }

    revalidatePath('/admin');
    revalidatePath('/scoreboard');
    return { success: true, count: payload.length };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// 5. อัปโหลดรูปผู้เข้าประกวดขึ้น Supabase Storage และอัปเดตลิงก์ลงตาราง candidates
export async function uploadCandidateImageAction(formData: FormData) {
  try {
    const pin = String(formData.get('pin') || '');
    const eventId = String(formData.get('eventId') || '');
    const candidateId = String(formData.get('candidateId') || '');
    const candidateNo = String(formData.get('candidateNo') || '');
    const file = formData.get('file') as File | null;

    await assertAdmin(pin);
    if (!file || !candidateId) {
      return { success: false, error: 'ข้อมูลไฟล์ไม่ครบถ้วน' };
    }

    const arrayBuffer = await file.arrayBuffer();
    const filePath = `${eventId}/candidate-${candidateNo}.webp`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from('candidates')
      .upload(filePath, Buffer.from(arrayBuffer), {
        contentType: 'image/webp',
        upsert: true, // อัปโหลดทับรูปเดิมได้ทันที
      });

    if (uploadError) throw uploadError;

    const { data: urlData } = supabaseAdmin.storage.from('candidates').getPublicUrl(filePath);
    // เติม timestamp ต่อท้ายเพื่อกันเบราว์เซอร์จำแคชรูปเก่าเมื่อมีการเปลี่ยนรูป
    const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

    const { error: dbError } = await supabaseAdmin
      .from('candidates')
      .update({ image_url: publicUrl })
      .eq('id', candidateId);

    if (dbError) throw dbError;

    revalidatePath('/', 'layout');
    return { success: true, imageUrl: publicUrl };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// 6. สร้างงานประกวดใหม่
export async function createEventAction(pin: string, input: { title: string; slug: string }) {
  try {
    await assertAdmin(pin);
    const title = input.title.trim();
    // แปลง slug ให้เหลือเฉพาะ a-z, 0-9 และขีดกลาง (ลิงก์สั้นช่วยให้ QR Code ไม่หนาและสแกนติดไวในระยะไกล)
    const cleanSlug = input.slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!title) return { success: false, error: 'กรุณาระบุชื่องานประกวด' };

    const finalSlug = cleanSlug || `event-${Date.now().toString(36).slice(-5)}`;

    const { data, error } = await supabaseAdmin
      .from('events')
      .insert({ title, slug: finalSlug, is_open: false })
      .select('id, slug')
      .single();

    if (error) {
      if (error.code === '23505') {
        return { success: false, error: 'รหัสลิงก์ (Slug) นี้ถูกใช้งานแล้ว กรุณาเปลี่ยนชื่อใหม่' };
      }
      throw error;
    }

    revalidatePath('/');
    revalidatePath('/admin');
    return { success: true, eventId: data.id, slug: data.slug };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// 7. คัดลอกรายชื่อนักเรียนจากงานอื่นมาใส่ในงานปัจจุบัน
export async function copyVotersAction(pin: string, sourceEventId: string, targetEventId: string) {
  try {
    await assertAdmin(pin);
    if (!sourceEventId || sourceEventId === targetEventId) {
      return { success: false, error: 'กรุณาเลือกงานต้นทางที่ต้องการคัดลอกรายชื่อ' };
    }

    const { data, error } = await supabaseAdmin.rpc('copy_voters_between_events', {
      p_source_event_id: sourceEventId,
      p_target_event_id: targetEventId,
    });

    if (error) throw error;
    revalidatePath('/admin');
    return { success: true, count: Number(data ?? 0) };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export type ScoreReportRow = {
  candidate_no: number;
  name: string;
  detail: string;
  total_votes: number;
};

export type ClassroomTurnoutRow = {
  classroom: string;
  total_students: number;
  voted_count: number;
  not_voted_count: number;
  turnout_percent: number;
};

// 8. ดึงข้อมูลผลคะแนนและสถิติรายห้องเรียนสำหรับส่งออก Excel
export async function getEventExportDataAction(pin: string, eventId: string) {
  try {
    await assertAdmin(pin);

    const [eventRes, scoresRes, classroomRes] = await Promise.all([
      supabaseAdmin
        .from('events')
        .select('id, title, slug, is_open')
        .eq('id', eventId)
        .single(),
      supabaseAdmin.rpc('get_event_score_report', { p_event_id: eventId }),
      supabaseAdmin.rpc('get_classroom_turnout', { p_event_id: eventId }),
    ]);

    if (eventRes.error || !eventRes.data) {
      return { success: false as const, error: 'ไม่พบข้อมูลงานประกวด' };
    }
    if (scoresRes.error) throw scoresRes.error;
    if (classroomRes.error) throw classroomRes.error;

    const scores: ScoreReportRow[] = (scoresRes.data ?? []).map((row: Record<string, unknown>) => ({
      candidate_no: Number(row.candidate_no),
      name: String(row.name ?? ''),
      detail: String(row.detail ?? ''),
      total_votes: Number(row.total_votes ?? 0),
    }));

    const classrooms: ClassroomTurnoutRow[] = (classroomRes.data ?? []).map(
      (row: Record<string, unknown>) => ({
        classroom: String(row.classroom ?? 'ไม่ระบุห้องเรียน'),
        total_students: Number(row.total_students ?? 0),
        voted_count: Number(row.voted_count ?? 0),
        not_voted_count: Number(row.not_voted_count ?? 0),
        turnout_percent: Number(row.turnout_percent ?? 0),
      })
    );

    return {
      success: true as const,
      data: {
        event: eventRes.data,
        scores,
        classrooms,
        exportedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    return { success: false as const, error: (err as Error).message };
  }
}

// Helper แปลง public URL ของรูปภาพให้เป็น path ภายใน bucket "candidates"
function extractStoragePath(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null;
  const marker = '/storage/v1/object/public/candidates/';
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return null;
  return imageUrl.slice(idx + marker.length).split('?')[0];
}

// 9. แก้ไขข้อมูลผู้เข้าประกวดรายคน
export async function updateCandidateAction(
  pin: string,
  input: {
    eventId: string;
    eventSlug: string;
    candidateId: string;
    candidateNo: number;
    name: string;
    detail?: string;
  }
) {
  try {
    await assertAdmin(pin);
    const name = input.name.trim();
    if (!name || Number.isNaN(input.candidateNo) || input.candidateNo <= 0) {
      return { success: false, error: 'กรุณาระบุหมายเลขและชื่อผู้เข้าประกวดให้ถูกต้อง' };
    }

    const { error } = await supabaseAdmin
      .from('candidates')
      .update({
        candidate_no: Number(input.candidateNo),
        name,
        detail: input.detail?.trim() || null,
      })
      .eq('id', input.candidateId)
      .eq('event_id', input.eventId);

    if (error) {
      if (error.code === '23505') {
        return {
          success: false,
          error: `หมายเลข ${input.candidateNo} ซ้ำกับผู้เข้าประกวดคนอื่นในงานนี้`,
        };
      }
      throw error;
    }

    revalidatePath('/admin');
    revalidatePath(`/vote/${input.eventSlug}`);
    revalidatePath(`/scoreboard/${input.eventSlug}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// 10. ลบผู้เข้าประกวดรายคนอย่างปลอดภัย (คืนสิทธิ์ผู้โหวตหากมีคะแนนทดสอบเมื่อปิดโหวตแล้ว)
export async function deleteCandidateAction(
  pin: string,
  input: { eventId: string; eventSlug: string; candidateId: string; forceWithVotes?: boolean }
) {
  try {
    await assertAdmin(pin);

    const { data: event } = await supabaseAdmin
      .from('events')
      .select('is_open')
      .eq('id', input.eventId)
      .single();

    const { count: voteCount } = await supabaseAdmin
      .from('votes')
      .select('id', { count: 'exact', head: true })
      .eq('candidate_id', input.candidateId);

    if ((voteCount ?? 0) > 0) {
      if (event?.is_open) {
        return {
          success: false,
          error: `ผู้เข้าประกวดนี้มีคะแนนโหวตแล้ว ${voteCount} คะแนน กรุณาปิดรับโหวตก่อนลบรายชื่อ`,
        };
      }
      if (!input.forceWithVotes) {
        return {
          success: false,
          error: `ผู้เข้าประกวดนี้มีคะแนนโหวตแล้ว ${voteCount} คะแนน กรุณายืนยันการลบคะแนนของเบอร์นี้`,
        };
      }

      // คืนสิทธิ์ให้นักเรียนที่โหวตเบอร์นี้กลับมาโหวตใหม่ได้
      const { data: affectedVotes } = await supabaseAdmin
        .from('votes')
        .select('voter_id')
        .eq('candidate_id', input.candidateId);

      const voterIds = (affectedVotes ?? []).map((v) => String(v.voter_id)).filter(Boolean);
      if (voterIds.length > 0) {
        await supabaseAdmin
          .from('eligible_voters')
          .update({ has_voted: false, voted_at: null })
          .in('id', voterIds);
      }
    }

    const { data: candidate } = await supabaseAdmin
      .from('candidates')
      .select('image_url')
      .eq('id', input.candidateId)
      .eq('event_id', input.eventId)
      .single();

    const { error } = await supabaseAdmin
      .from('candidates')
      .delete()
      .eq('id', input.candidateId)
      .eq('event_id', input.eventId);

    if (error) throw error;

    const storagePath = extractStoragePath(candidate?.image_url);
    if (storagePath) {
      await supabaseAdmin.storage.from('candidates').remove([storagePath]);
    }

    revalidatePath('/admin');
    revalidatePath(`/vote/${input.eventSlug}`);
    revalidatePath(`/scoreboard/${input.eventSlug}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// 10b. ล้างรายชื่อผู้เข้าประกวดทั้งหมดในงาน
export async function deleteAllCandidatesAction(
  pin: string,
  input: { eventId: string; eventSlug: string; forceWithVotes?: boolean }
) {
  try {
    await assertAdmin(pin);

    const [{ data: event }, { count: voteCount }] = await Promise.all([
      supabaseAdmin.from('events').select('is_open').eq('id', input.eventId).single(),
      supabaseAdmin
        .from('votes')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', input.eventId),
    ]);

    if ((voteCount ?? 0) > 0) {
      if (event?.is_open) {
        return {
          success: false as const,
          error: `งานนี้มีคะแนนโหวตแล้ว ${voteCount} คะแนน กรุณาปิดรับโหวตก่อนล้างรายชื่อผู้เข้าประกวด`,
        };
      }
      if (!input.forceWithVotes) {
        return {
          success: false as const,
          error: `งานนี้มีคะแนนโหวตแล้ว ${voteCount} คะแนน กรุณายืนยันการล้างคะแนนและผู้เข้าประกวด`,
        };
      }

      await supabaseAdmin
        .from('eligible_voters')
        .update({ has_voted: false, voted_at: null })
        .eq('event_id', input.eventId)
        .eq('has_voted', true);
    }

    const { data: files } = await supabaseAdmin.storage
      .from('candidates')
      .list(input.eventId, { limit: 1000 });

    if (files && files.length > 0) {
      const paths = files.map((f) => `${input.eventId}/${f.name}`);
      await supabaseAdmin.storage.from('candidates').remove(paths);
    }

    const { error } = await supabaseAdmin
      .from('candidates')
      .delete()
      .eq('event_id', input.eventId);

    if (error) throw error;

    revalidatePath('/admin');
    revalidatePath(`/vote/${input.eventSlug}`);
    revalidatePath(`/scoreboard/${input.eventSlug}`);
    return { success: true as const };
  } catch (err) {
    return { success: false as const, error: (err as Error).message };
  }
}

// 11. ล้างคะแนนทดสอบและคืนสิทธิ์ผู้โหวตทั้งหมดของงาน
export async function resetEventVotesAction(
  pin: string,
  input: { eventId: string; eventSlug: string; confirmText: string }
) {
  try {
    await assertAdmin(pin);
    if (input.confirmText.trim().toUpperCase() !== 'RESET') {
      return { success: false, error: 'กรุณาพิมพ์คำว่า RESET ให้ถูกต้องเพื่อยืนยัน' };
    }

    const { data, error } = await supabaseAdmin.rpc('reset_event_votes', {
      p_event_id: input.eventId,
    });

    if (error) throw error;
    const result = data as {
      success: boolean;
      error?: string;
      deleted_votes?: number;
      reset_voters?: number;
    };

    if (!result.success) {
      return { success: false, error: result.error || 'ไม่สามารถล้างคะแนนได้' };
    }

    revalidatePath('/admin');
    revalidatePath(`/vote/${input.eventSlug}`);
    revalidatePath(`/scoreboard/${input.eventSlug}`);
    return {
      success: true,
      deletedVotes: result.deleted_votes ?? 0,
      resetVoters: result.reset_voters ?? 0,
    };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// 12. ลบงานประกวดพร้อมล้างไฟล์รูปใน Storage ทั้งโฟลเดอร์
export async function deleteEventAction(
  pin: string,
  input: { eventId: string; confirmSlug: string }
) {
  try {
    await assertAdmin(pin);

    const { data: event } = await supabaseAdmin
      .from('events')
      .select('id, slug, is_open')
      .eq('id', input.eventId)
      .single();

    if (!event) return { success: false, error: 'ไม่พบงานประกวดนี้' };
    if (event.is_open) {
      return { success: false, error: 'กรุณาปิดรับโหวตงานนี้ก่อนลบงานประกวด' };
    }
    if (input.confirmSlug.trim() !== event.slug) {
      return {
        success: false,
        error: `กรุณาพิมพ์รหัสลิงก์ "${event.slug}" ให้ตรงกันเพื่อยืนยันการลบ`,
      };
    }

    const { data: files } = await supabaseAdmin.storage
      .from('candidates')
      .list(event.id, { limit: 1000 });

    if (files && files.length > 0) {
      const paths = files.map((f) => `${event.id}/${f.name}`);
      await supabaseAdmin.storage.from('candidates').remove(paths);
    }

    const { error } = await supabaseAdmin.from('events').delete().eq('id', event.id);
    if (error) throw error;
    await setEventClosesAt(event.id, null).catch(() => {});

    revalidatePath('/');
    revalidatePath('/admin');
    revalidatePath(`/vote/${event.slug}`);
    revalidatePath(`/scoreboard/${event.slug}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export type VoterRecord = {
  id: string;
  student_id: string;
  verify_code: string | null;
  classroom: string | null;
  has_voted: boolean;
  voted_at: string | null;
};

// 13. ค้นหาสถานะรหัสนักเรียน หรือห้องเรียน
export async function lookupVoterAction(pin: string, eventId: string, query: string) {
  try {
    await assertAdmin(pin);
    const cleanQuery = query.trim().replace(/[%_,()]/g, '');
    if (!cleanQuery) {
      return { success: false as const, error: 'กรุณากรอกรหัสนักเรียนหรือชื่อห้องเรียนที่ต้องการค้นหา' };
    }

    const { data, error } = await supabaseAdmin
      .from('eligible_voters')
      .select('id, student_id, verify_code, classroom, has_voted, voted_at')
      .eq('event_id', eventId)
      .or(`student_id.ilike.%${cleanQuery}%,classroom.ilike.%${cleanQuery}%`)
      .order('student_id', { ascending: true })
      .limit(20);

    if (error) throw error;

    return {
      success: true as const,
      voters: (data ?? []) as VoterRecord[],
    };
  } catch (err) {
    return { success: false as const, error: (err as Error).message };
  }
}

// 13b. ลบรายชื่อนักเรียนรายคน
export async function deleteSingleVoterAction(
  pin: string,
  input: { eventId: string; voterId: string }
) {
  try {
    await assertAdmin(pin);

    const [{ data: event }, { data: voter }] = await Promise.all([
      supabaseAdmin.from('events').select('is_open').eq('id', input.eventId).single(),
      supabaseAdmin
        .from('eligible_voters')
        .select('id, student_id, has_voted')
        .eq('id', input.voterId)
        .eq('event_id', input.eventId)
        .single(),
    ]);

    if (!voter) {
      return { success: false as const, error: 'ไม่พบรายชื่อนักเรียนนี้ในระบบ' };
    }

    if (voter.has_voted && event?.is_open) {
      return {
        success: false as const,
        error: `รหัส ${voter.student_id} ใช้สิทธิ์โหวตแล้ว กรุณาปิดรับโหวตก่อนลบรายชื่อ`,
      };
    }

    const { error } = await supabaseAdmin
      .from('eligible_voters')
      .delete()
      .eq('id', input.voterId)
      .eq('event_id', input.eventId);

    if (error) throw error;

    revalidatePath('/admin');
    revalidatePath('/scoreboard');
    return { success: true as const, studentId: voter.student_id };
  } catch (err) {
    return { success: false as const, error: (err as Error).message };
  }
}

// 13c. ลบรายชื่อนักเรียนยกห้องเรียน
export async function deleteVotersByClassroomAction(
  pin: string,
  input: { eventId: string; classroom: string }
) {
  try {
    await assertAdmin(pin);
    const classroom = input.classroom.trim();
    if (!classroom) {
      return { success: false as const, error: 'กรุณาเลือกห้องเรียนที่ต้องการลบ' };
    }

    const isUnassigned = classroom === 'ไม่ระบุห้องเรียน';
    const { data: event } = await supabaseAdmin
      .from('events')
      .select('is_open')
      .eq('id', input.eventId)
      .single();

    const votedQuery = supabaseAdmin
      .from('eligible_voters')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', input.eventId)
      .eq('has_voted', true);

    const { count: votedCount } = isUnassigned
      ? await votedQuery.or('classroom.is.null,classroom.eq.')
      : await votedQuery.eq('classroom', classroom);

    if ((votedCount ?? 0) > 0 && event?.is_open) {
      return {
        success: false as const,
        error: `ห้อง ${classroom} มีนักเรียนโหวตแล้ว ${votedCount} คน กรุณาปิดรับโหวตก่อนลบรายชื่อ`,
      };
    }

    const deleteQuery = supabaseAdmin
      .from('eligible_voters')
      .delete({ count: 'exact' })
      .eq('event_id', input.eventId);

    const { count: deletedCount, error } = isUnassigned
      ? await deleteQuery.or('classroom.is.null,classroom.eq.')
      : await deleteQuery.eq('classroom', classroom);

    if (error) throw error;

    revalidatePath('/admin');
    revalidatePath('/scoreboard');
    return { success: true as const, count: deletedCount ?? 0 };
  } catch (err) {
    return { success: false as const, error: (err as Error).message };
  }
}

// 13d. ล้างรายชื่อนักเรียนทั้งหมดในงาน
export async function deleteAllVotersAction(pin: string, input: { eventId: string }) {
  try {
    await assertAdmin(pin);

    const [{ data: event }, { count: votedCount }] = await Promise.all([
      supabaseAdmin.from('events').select('is_open').eq('id', input.eventId).single(),
      supabaseAdmin
        .from('eligible_voters')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', input.eventId)
        .eq('has_voted', true),
    ]);

    if ((votedCount ?? 0) > 0 && event?.is_open) {
      return {
        success: false as const,
        error: `มีนักเรียนโหวตแล้ว ${votedCount} คน กรุณาปิดรับโหวตก่อนล้างรายชื่อนักเรียนทั้งหมด`,
      };
    }

    const { count: deletedCount, error } = await supabaseAdmin
      .from('eligible_voters')
      .delete({ count: 'exact' })
      .eq('event_id', input.eventId);

    if (error) throw error;

    revalidatePath('/admin');
    revalidatePath('/scoreboard');
    return { success: true as const, count: deletedCount ?? 0 };
  } catch (err) {
    return { success: false as const, error: (err as Error).message };
  }
}

// 14. เพิ่มนักเรียนตกหล่นรายคนเข้าสู่งานประกวดปัจจุบัน
export async function addSingleVoterAction(
  pin: string,
  input: {
    eventId: string;
    studentId: string;
    verifyCode?: string;
    classroom?: string;
  }
) {
  try {
    await assertAdmin(pin);
    const studentId = input.studentId.trim();
    if (!studentId) {
      return { success: false as const, error: 'กรุณากรอกรหัสนักเรียน' };
    }

    const { data, error } = await supabaseAdmin
      .from('eligible_voters')
      .insert({
        event_id: input.eventId,
        student_id: studentId,
        verify_code: input.verifyCode?.trim() || null,
        classroom: input.classroom?.trim() || null,
        has_voted: false,
      })
      .select('id, student_id, verify_code, classroom, has_voted, voted_at')
      .single();

    if (error) {
      if (error.code === '23505') {
        return {
          success: false as const,
          error: `รหัสนักเรียน "${studentId}" มีรายชื่ออยู่ในงานนี้แล้ว`,
        };
      }
      throw error;
    }

    revalidatePath('/admin');
    return { success: true as const, voter: data as VoterRecord };
  } catch (err) {
    return { success: false as const, error: (err as Error).message };
  }
}

// 15. แก้ไขรหัสยืนยัน (verify_code) หรือห้องเรียนรายคน (ไม่แตะต้องสถานะ has_voted)
export async function updateSingleVoterAction(
  pin: string,
  input: {
    eventId: string;
    voterId: string;
    verifyCode?: string;
    classroom?: string;
  }
) {
  try {
    await assertAdmin(pin);

    const { data, error } = await supabaseAdmin
      .from('eligible_voters')
      .update({
        verify_code: input.verifyCode?.trim() || null,
        classroom: input.classroom?.trim() || null,
      })
      .eq('id', input.voterId)
      .eq('event_id', input.eventId)
      .select('id, student_id, verify_code, classroom, has_voted, voted_at')
      .single();

    if (error) throw error;

    revalidatePath('/admin');
    return { success: true as const, voter: data as VoterRecord };
  } catch (err) {
    return { success: false as const, error: (err as Error).message };
  }
}

// 16. เพิ่มผู้เข้าประกวดรายคนจากหน้า Admin
export async function addSingleCandidateAction(
  pin: string,
  input: {
    eventId: string;
    eventSlug: string;
    candidateNo: number;
    name: string;
    detail?: string;
  }
) {
  try {
    await assertAdmin(pin);
    const name = input.name.trim();
    if (!name || Number.isNaN(input.candidateNo) || input.candidateNo <= 0) {
      return { success: false as const, error: 'กรุณาระบุหมายเลขและชื่อผู้เข้าประกวดให้ถูกต้อง' };
    }

    const { data, error } = await supabaseAdmin
      .from('candidates')
      .insert({
        event_id: input.eventId,
        candidate_no: Number(input.candidateNo),
        name,
        detail: input.detail?.trim() || null,
      })
      .select('id, candidate_no, name, detail, image_url')
      .single();

    if (error) {
      if (error.code === '23505') {
        return {
          success: false as const,
          error: `หมายเลข ${input.candidateNo} ถูกใช้งานแล้วในงานนี้`,
        };
      }
      throw error;
    }

    revalidatePath('/admin');
    revalidatePath(`/vote/${input.eventSlug}`);
    revalidatePath(`/scoreboard/${input.eventSlug}`);
    return {
      success: true as const,
      candidate: {
        id: String(data.id),
        candidate_no: Number(data.candidate_no),
        name: String(data.name),
        detail: data.detail ? String(data.detail) : null,
        image_url: data.image_url ? String(data.image_url) : null,
        total_votes: 0,
      },
    };
  } catch (err) {
    return { success: false as const, error: (err as Error).message };
  }
}

// 17. อัปเดตชื่อโรงเรียน
export async function updateSchoolNameAction(pin: string, schoolName: string) {
  try {
    await assertAdmin(pin);
    const cleanName = schoolName.trim();
    if (!cleanName) {
      return { success: false as const, error: 'กรุณาระบุชื่อโรงเรียน' };
    }

    const { error } = await supabaseAdmin.from('app_settings').upsert(
      {
        id: 1,
        school_name: cleanName,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    if (error) throw error;

    revalidatePath('/', 'layout');
    return { success: true as const, schoolName: cleanName };
  } catch (err) {
    return { success: false as const, error: (err as Error).message };
  }
}

// 18. อัปโหลดโลโก้โรงเรียนขึ้น Storage (branding/school-logo.webp)
export async function uploadSchoolLogoAction(formData: FormData) {
  try {
    const pin = String(formData.get('pin') || '');
    const file = formData.get('file') as File | null;

    await assertAdmin(pin);
    if (!file) {
      return { success: false as const, error: 'กรุณาเลือกไฟล์รูปโลโก้' };
    }

    const arrayBuffer = await file.arrayBuffer();
    const filePath = 'branding/school-logo.webp';

    const { error: uploadError } = await supabaseAdmin.storage
      .from('candidates')
      .upload(filePath, Buffer.from(arrayBuffer), {
        contentType: 'image/webp',
        upsert: true,
      });

    if (uploadError) throw uploadError;

    const { data: urlData } = supabaseAdmin.storage.from('candidates').getPublicUrl(filePath);
    const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

    const { error: dbError } = await supabaseAdmin.from('app_settings').upsert(
      {
        id: 1,
        logo_url: publicUrl,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    if (dbError) throw dbError;

    revalidatePath('/', 'layout');
    return { success: true as const, logoUrl: publicUrl };
  } catch (err) {
    return { success: false as const, error: (err as Error).message };
  }
}
