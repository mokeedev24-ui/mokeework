// Logo MokeeWork « Le pont » : deux arches (bleu et vert) forment un M — on relie les gens
export function LogoMark({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#0B2545" />
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="15.25" fill="none" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="1.5" />
      <path d="M14 46V26a9 9 0 0 1 18 0v20" fill="none" stroke="#3B82F6" strokeWidth="7" strokeLinecap="round" />
      <path d="M32 46V26a9 9 0 0 1 18 0v20" fill="none" stroke="#10B981" strokeWidth="7" strokeLinecap="round" />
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
