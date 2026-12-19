import { UnitId } from '../game/types';

export function UnitIcon({ unitId, className = 'h-9 w-9' }: { unitId: UnitId; className?: string }) {
  if (unitId === 'ironblade') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path d="M31 7l3 3-13 18-4-3L31 7z" fill="#e2e8f0" stroke="#334155" strokeWidth="1.5" />
        <rect x="14" y="25" width="9" height="3" transform="rotate(-38 14 25)" fill="#d97706" />
        <path d="M13 21a9 9 0 0118 0v4l-7-1-3-3-8 4v-4z" fill="#2563eb" stroke="#1e3a8a" strokeWidth="1.5" />
        <path d="M17 12q5-6 11-1" fill="none" stroke="#dbeafe" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M24 23h13v10q-1 7-6.5 10Q25 40 24 33V23z" fill="#1d4ed8" stroke="#cbd5e1" strokeWidth="2" />
        <path d="M30.5 25v15M26 30.5h9" stroke="#e2e8f0" strokeWidth="2" />
      </svg>
    );
  }
  if (unitId === 'swiftshot') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path d="M29 8L17 24l12 16" fill="none" stroke="#e5e7eb" strokeWidth="1.5" />
        <path d="M29 8q12 16 0 32" fill="none" stroke="#92400e" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M12 24h26" stroke="#fde68a" strokeWidth="2" />
        <path d="M36 20.5L43 24l-7 3.5z" fill="#e2e8f0" />
        <path d="M12 24l-4-3.5 3 3.5-3 3.5z" fill="#86efac" />
        <path d="M10 21q2-12 12-10-4 6-1 14-8 1-11-4z" fill="#15803d" stroke="#14532d" strokeWidth="1.5" />
      </svg>
    );
  }
  if (unitId === 'pikeguard') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path d="M7 40L37 10" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
        <path d="M34 10l9-5-5 9-4-4z" fill="#f1f5f9" stroke="#334155" strokeWidth="1.2" />
        <path d="M33 14l-2 8 6-4z" fill="#dc2626" />
        <path d="M10 23q2-12 13-11 6 1 7 7l-6-2q-5 0-9 5z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
        <path d="M13 24a7 7 0 0114 0v6h-5v-4h-4v6h-5v-8z" fill="#d97706" stroke="#78350f" strokeWidth="1.4" />
        <circle cx="31" cy="31" r="9.5" fill="#78350f" stroke="#d97706" strokeWidth="2.5" />
        <circle cx="31" cy="31" r="4.2" fill="#dc2626" />
      </svg>
    );
  }
  if (unitId === 'boulderbreaker') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path d="M27 31L13 13" stroke="#92400e" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M7 11l4-5 7 1 3 5-3 6-7 1-4-4z" fill="#94a3b8" stroke="#334155" strokeWidth="1.5" />
        <path d="M14 31l16-14 8 14" fill="none" stroke="#a16632" strokeWidth="4" strokeLinejoin="round" />
        <rect x="8" y="29" width="32" height="5" rx="1" fill="#7c4a21" stroke="#451a03" strokeWidth="1.5" />
        <circle cx="15" cy="36" r="6" fill="#334155" stroke="#451a03" strokeWidth="2" />
        <circle cx="33" cy="36" r="6" fill="#334155" stroke="#451a03" strokeWidth="2" />
        <circle cx="15" cy="36" r="2" fill="#cbd5e1" />
        <circle cx="33" cy="36" r="2" fill="#cbd5e1" />
      </svg>
    );
  }
  if (unitId === 'thunderhoof') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path d="M6 25l36-9" stroke="#e2e8f0" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M30 19l-6 8 11-5z" fill="#7c3aed" />
        <path d="M12 40l4-13 6-11 7 1 8 6-2 5-8-2-3 14z" fill="#7c4724" stroke="#451a03" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M22 16q-6 3-7 9" fill="none" stroke="#1e130c" strokeWidth="3" strokeLinecap="round" />
        <path d="M19 10q-8-3-10 4 6-2 10 0z" fill="#7c3aed" />
        <circle cx="29" cy="21" r="1.4" fill="#0f172a" />
        <rect x="11" y="31" width="12" height="7" rx="2" fill="#6d28d9" stroke="#ddd6fe" strokeWidth="1" />
      </svg>
    );
  }
  if (unitId === 'aegiswall') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <rect x="10" y="9" width="20" height="31" rx="3" fill="#475569" stroke="#d97706" strokeWidth="2.5" />
        <path d="M15 18h10v8l-5 5-5-5z" fill="#eab308" />
        <path d="M33 20l4-9 5 2-4 9" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.5" />
        <path d="M36 21l-5 15" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (unitId === 'shadowblade') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path d="M10 19q4-11 16-10 6 4 6 12l-18 2z" fill="#334155" stroke="#0f172a" strokeWidth="1.5" />
        <path d="M16 17q-10 3-11 9 7-1 14-4z" fill="#475569" />
        <rect x="22" y="15" width="5" height="2.4" rx="1" fill="#f8fafc" />
        <path d="M9 37q8-3 14-12l-4-2q-5 8-10 14z" fill="#e2e8f0" stroke="#334155" strokeWidth="1.2" />
        <path d="M39 37q-8-3-14-12l4-2q5 8 10 14z" fill="#e2e8f0" stroke="#334155" strokeWidth="1.2" />
      </svg>
    );
  }
  if (unitId === 'frostcaster') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path d="M27 41l4-27" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
        <path d="M32 6l6 8-6 8-6-8z" fill="#67e8f9" stroke="#0284c7" strokeWidth="1.8" />
        <path d="M9 37l4-19q4-10 13-7l-4 7 4 19z" fill="#06b6d4" stroke="#0e7490" strokeWidth="1.5" />
        <path d="M17 19h5" stroke="#e0f2fe" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (unitId === 'cinderbrew') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path d="M24 9q6 5 2 10-8-2-2-10z" fill="#fde047" />
        <path d="M24 6q10 8 4 15-10 0-8-9 2-3 4-6z" fill="#f97316" opacity="0.85" />
        <circle cx="24" cy="29" r="11" fill="#c2410c" stroke="#451a03" strokeWidth="2" />
        <circle cx="20" cy="26" r="3" fill="#fed7aa" opacity="0.7" />
        <rect x="21" y="16" width="6" height="4" rx="1" fill="#78350f" />
      </svg>
    );
  }
  if (unitId === 'miner') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path d="M12 39L32 16" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M21 10q11-3 18 9l-5 2q-4-7-12-6z" fill="#cbd5e1" stroke="#334155" strokeWidth="1.5" />
        <path d="M9 28a11 11 0 0122 0v3H9z" fill="#eab308" stroke="#78350f" strokeWidth="1.5" />
        <circle cx="20" cy="22" r="3.6" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.4" />
        <path d="M29 33l6-3 5 4-3 6-7-1z" fill="#fbbf24" stroke="#92400e" strokeWidth="1.4" />
      </svg>
    );
  }
  if (unitId === 'warlord') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path d="M14 21Q8 10 15 6q0 6 5 12z" fill="#f5f5f4" stroke="#44403c" strokeWidth="1.4" />
        <path d="M34 21Q40 10 33 6q0 6-5 12z" fill="#f5f5f4" stroke="#44403c" strokeWidth="1.4" />
        <path d="M13 24a11 11 0 0122 0v9l-5-3-6 4-6-4-5 3z" fill="#7f1d1d" stroke="#1c1917" strokeWidth="1.8" />
        <rect x="18" y="23" width="4" height="2.4" rx="1" fill="#fca5a5" />
        <rect x="26" y="23" width="4" height="2.4" rx="1" fill="#fca5a5" />
        <path d="M31 39l8-18" stroke="#44403c" strokeWidth="4.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (unitId === 'arcanist') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path d="M12 39l6-22 6-8 6 8 6 22z" fill="#4c1d95" stroke="#c084fc" strokeWidth="1.6" />
        <path d="M24 9l-5 8h10l-5-8z" fill="#a855f7" />
        <circle cx="24" cy="21" r="4" fill="#1e1b4b" />
        <circle cx="24" cy="21" r="2" fill="#e879f9" />
        <path d="M35 41V13" stroke="#e9d5ff" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="35" cy="11" r="4.5" fill="#d946ef" stroke="#fae8ff" strokeWidth="1.4" />
      </svg>
    );
  }
  if (unitId === 'necromancer') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path d="M11 40l7-24q6-9 12 0l7 24z" fill="#134e4a" stroke="#5eead4" strokeWidth="1.4" />
        <circle cx="24" cy="20" r="6" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.4" />
        <circle cx="22" cy="19.5" r="1.4" fill="#10b981" />
        <circle cx="26" cy="19.5" r="1.4" fill="#10b981" />
        <path d="M34 40V14" stroke="#57534e" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="34" cy="11" r="4.5" fill="#34d399" stroke="#ecfdf5" strokeWidth="1.4" />
      </svg>
    );
  }
  if (unitId === 'iron_golem') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path d="M10 17l7-8h14l7 8-3 18H13z" fill="#475569" stroke="#1e293b" strokeWidth="2" />
        <path d="M17 16h14v12H17z" fill="#334155" />
        <circle cx="24" cy="22" r="4.8" fill="#a855f7" stroke="#f5d0fe" strokeWidth="1.6" />
        <path d="M14 14h20" stroke="#c084fc" strokeWidth="2" strokeLinecap="round" />
        <rect x="7" y="19" width="7" height="17" rx="2" fill="#64748b" stroke="#1e293b" strokeWidth="1.6" />
        <rect x="34" y="19" width="7" height="17" rx="2" fill="#64748b" stroke="#1e293b" strokeWidth="1.6" />
      </svg>
    );
  }
  if (unitId === 'storm_caller') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path d="M12 39l6-22 6-7 6 7 6 22z" fill="#1e3a8a" stroke="#7dd3fc" strokeWidth="1.5" />
        <path d="M26 7l-7 12h6l-3 10 9-14h-6l3-8z" fill="#fde047" stroke="#38bdf8" strokeWidth="1.2" />
        <path d="M35 40V14" stroke="#bae6fd" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="35" cy="11" r="4" fill="#38bdf8" stroke="#f0f9ff" strokeWidth="1.4" />
      </svg>
    );
  }
  // sunherald
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d="M24 8v34" stroke="#ca8a04" strokeWidth="3" strokeLinecap="round" />
      <rect x="14" y="15" width="20" height="19" rx="2" fill="#fef08a" stroke="#eab308" strokeWidth="2" />
      <circle cx="24" cy="24.5" r="5" fill="#eab308" />
      <circle cx="24" cy="9" r="4.5" fill="#fde047" stroke="#eab308" strokeWidth="1.5" />
      <path d="M10 14l6 4M38 14l-6 4" stroke="#eab308" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
