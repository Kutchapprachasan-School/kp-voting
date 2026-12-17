type Props = {
  schoolName?: string;
  logoUrl?: string | null;
  compact?: boolean;
  variant?: 'default' | 'vibrant';
};

export default function SchoolBrand({
  schoolName = process.env.NEXT_PUBLIC_SCHOOL_NAME || 'โรงเรียนวิทยาคม',
  logoUrl = null,
  compact = false,
  variant = 'default',
}: Props) {
  const isVibrant = variant === 'vibrant';

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl ${
          isVibrant
            ? `border-2 border-slate-900 block-shadow-sm ${logoUrl ? 'bg-white' : 'bg-[#FFB800]'}`
            : `border shadow-xs ${
                logoUrl
                  ? 'border-slate-200 bg-white'
                  : 'border-amber-200/80 bg-gradient-to-b from-amber-50 to-amber-100/70'
              }`
        } ${compact ? 'h-9 w-9' : 'h-10 w-10'}`}
      >
        {logoUrl ? (
          <img
            src={logoUrl}
            alt={schoolName}
            className="h-full w-full object-contain p-0.5"
          />
        ) : (
          <svg
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className={compact ? 'h-5 w-5' : 'h-6 w-6'}
          >
            <path
              d="M16 3.5L26 7.2V14.8C26 21.1 21.7 26.2 16 28.5C10.3 26.2 6 21.1 6 14.8V7.2L16 3.5Z"
              fill="#1E3A8A"
              stroke={isVibrant ? '#0F172A' : '#D97706'}
              strokeWidth="1.6"
            />
            <path
              d="M11 13.2C12.8 12.2 14.7 12.2 16 13.1C17.3 12.2 19.2 12.2 21 13.2V20.2C19.2 19.3 17.3 19.3 16 20.1C14.7 19.3 12.8 19.3 11 20.2V13.2Z"
              fill="#FEF3C7"
            />
            <circle cx="16" cy="9.5" r="1.5" fill="#FBBF24" />
          </svg>
        )}
      </div>
      <div className="min-w-0 leading-tight">
        <p
          className={`truncate text-sm tracking-tight text-slate-900 ${
            isVibrant ? 'font-extrabold' : 'font-bold'
          }`}
        >
          ระบบโหวตออนไลน์
        </p>
        <p
          className={`truncate text-[11px] ${
            isVibrant ? 'font-semibold text-slate-600' : 'font-medium text-slate-500'
          }`}
        >
          {schoolName}
        </p>
      </div>
    </div>
  );
}
