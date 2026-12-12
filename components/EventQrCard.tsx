'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download } from 'lucide-react';

type Props = {
  eventTitle: string;
  eventSlug: string;
  embedded?: boolean;
};

export default function EventQrCard({ eventTitle, eventSlug, embedded = false }: Props) {
  const [voteUrl, setVoteUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const origin = window.location.origin;
    const vUrl = `${origin}/vote/${eventSlug}`;
    setVoteUrl(vUrl);

    QRCode.toDataURL(vUrl, {
      width: 600,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    }).then(setQrDataUrl);
  }, [eventSlug]);

  async function handleDownloadPoster() {
    if (!voteUrl) return;

    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 1240;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, canvas.width, 220);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 30px "Noto Sans Thai", "Inter", sans-serif';
    ctx.fillText('สแกน QR CODE เพื่อร่วมโหวตออนไลน์', canvas.width / 2, 82);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px "Noto Sans Thai", "Inter", sans-serif';
    const shortTitle = eventTitle.length > 34 ? `${eventTitle.slice(0, 34)}...` : eventTitle;
    ctx.fillText(shortTitle, canvas.width / 2, 160);

    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, voteUrl, {
      width: 720,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    });
    ctx.drawImage(qrCanvas, (canvas.width - 720) / 2, 275);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px "Noto Sans Thai", "Inter", sans-serif';
    ctx.fillText('ใช้รหัสนักเรียนในการยืนยันสิทธิ์ (1 คน / 1 โหวต)', canvas.width / 2, 1080);

    ctx.fillStyle = '#64748b';
    ctx.font = '26px "Inter", monospace';
    ctx.fillText(voteUrl, canvas.width / 2, 1145);

    const link = document.createElement('a');
    link.download = `qr-vote-${eventSlug}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  async function handleCopy() {
    if (!voteUrl) return;
    await navigator.clipboard.writeText(voteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div
      className={
        embedded
          ? 'flex flex-col items-center justify-between text-center'
          : 'flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white p-5 text-center shadow-xs'
      }
    >
      <h2 className="w-full text-left text-sm font-bold text-slate-900">
        QR Code สำหรับสแกนโหวต (มือถือนักเรียน)
      </h2>

      <div className="mt-4 flex flex-col items-center">
        <div className="h-40 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-xs">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Code ${eventTitle}`}
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              กำลังสร้าง QR...
            </div>
          )}
        </div>

        <p className="mt-3 line-clamp-1 max-w-full text-xs font-bold text-slate-900">
          {eventTitle}
        </p>
        <p className="mt-0.5 max-w-full truncate font-mono text-[11px] text-slate-500">
          {voteUrl || `/vote/${eventSlug}`}
        </p>
      </div>

      <div className="mt-4 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={handleDownloadPoster}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">ดาวน์โหลดภาพ QR Code (PNG)</span>
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>คัดลอกลิงก์แล้ว</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 shrink-0" />
              <span>คัดลอกลิงก์โหวต</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
