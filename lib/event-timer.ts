import { supabaseAdmin } from '@/lib/supabase-admin';

const TIMER_BUCKET = 'candidates';

function timerObjectPath(eventId: string) {
  return `config/timer-${eventId}.json`;
}

function isMissingClosesAtError(err: { message?: string } | null | undefined) {
  return Boolean(err?.message?.includes('closes_at'));
}

/**
 * อ่านเวลาปิดรับโหวตอัตโนมัติ (ISO string) จากคอลัมน์ events.closes_at หรือ fallback ใน Storage
 */
export async function getEventClosesAt(eventId: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin
    .from('events')
    .select('closes_at')
    .eq('id', eventId)
    .maybeSingle();

  if (!error) {
    return data?.closes_at ? String(data.closes_at) : null;
  }

  if (!isMissingClosesAtError(error)) {
    return null;
  }

  try {
    const { data: fileData, error: dlError } = await supabaseAdmin.storage
      .from(TIMER_BUCKET)
      .download(timerObjectPath(eventId));
    if (dlError || !fileData) return null;
    const text = await fileData.text();
    const parsed = JSON.parse(text) as { closesAt?: string | null };
    return parsed.closesAt || null;
  } catch {
    return null;
  }
}

/**
 * บันทึกหรือล้างเวลาปิดรับโหวตอัตโนมัติของงานประกวด
 */
export async function setEventClosesAt(eventId: string, closesAt: string | null): Promise<void> {
  const { error } = await supabaseAdmin
    .from('events')
    .update({ closes_at: closesAt })
    .eq('id', eventId);

  if (!error) return;

  if (!isMissingClosesAtError(error)) {
    throw error;
  }

  const path = timerObjectPath(eventId);
  if (!closesAt) {
    await supabaseAdmin.storage.from(TIMER_BUCKET).remove([path]);
    return;
  }

  const payload = Buffer.from(JSON.stringify({ closesAt }), 'utf-8');
  const { error: uploadError } = await supabaseAdmin.storage
    .from(TIMER_BUCKET)
    .upload(path, payload, {
      contentType: 'application/json',
      upsert: true,
    });
  if (uploadError) throw uploadError;
}

/**
 * ตรวจว่าครบกำหนดปิดโหวตหรือยัง หากถึงเวลาแล้วจะปิดรับโหวตในฐานข้อมูลให้อัตโนมัติ
 */
export async function syncEventExpiration(event: {
  id: string;
  is_open: boolean;
}): Promise<{ isOpen: boolean; closesAt: string | null; expiredJustNow: boolean }> {
  const closesAt = await getEventClosesAt(event.id);
  if (!closesAt) {
    return { isOpen: event.is_open, closesAt: null, expiredJustNow: false };
  }

  const targetMs = Date.parse(closesAt);
  if (Number.isNaN(targetMs)) {
    return { isOpen: event.is_open, closesAt: null, expiredJustNow: false };
  }

  if (Date.now() >= targetMs) {
    if (event.is_open) {
      await supabaseAdmin.from('events').update({ is_open: false }).eq('id', event.id);
    }
    await setEventClosesAt(event.id, null).catch(() => {});
    return { isOpen: false, closesAt: null, expiredJustNow: event.is_open };
  }

  return { isOpen: event.is_open, closesAt, expiredJustNow: false };
}
