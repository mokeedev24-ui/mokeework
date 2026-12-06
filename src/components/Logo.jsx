// Logo MokeeWork : icône mallette + marteau, texte blanc sur bleu nuit
export function LogoMark({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="#12264A" />
      <rect x="7" y="15" width="26" height="17" rx="3.5" fill="#fff" />
      <path d="M15 15v-3a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3" fill="none" stroke="#fff" strokeWidth="2.6" />
      <rect x="7" y="21" width="26" height="2" fill="#12264A" />
      <path d="M23.5 27.5l7-7" stroke="#EF4444" strokeWidth="3.2" strokeLinecap="round" />
      <rect x="27" y="14.2" width="8" height="4.6" rx="1.3" transform="rotate(45 31 16.5)" fill="#EF4444" />
      <circle cx="13" cy="27" r="1.6" fill="#10B981" />
    </svg>
  )
}

export default function Logo({ light = true }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className={`text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-night'}`}>
        Mokee<span className={light ? 'text-ciel' : 'text-cta'}>Work</span>
      </span>
    </span>
  )
}
