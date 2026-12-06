import { useState } from 'react'
import { CheckCircle2, Upload, AlertCircle } from 'lucide-react'

export function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-600">{hint}</span>}
    </label>
  )
}

export function FileField({ label, name, accept, required, hint }) {
  const [nom, setNom] = useState('')
  return (
    <div>
      <span className="label">{label}</span>
      <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-4 transition hover:border-night-600 focus-within:border-night-600">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white text-night ring-1 ring-slate-200"><Upload className="h-5 w-5" /></span>
        <span className="min-w-0 text-sm">
          <span className="block truncate font-semibold">{nom || 'Choisir un fichier'}</span>
          <span className="text-slate-600">{hint}</span>
        </span>
        <input type="file" name={name} accept={accept} required={required} className="sr-only"
          onChange={(ev) => {
            const f = ev.target.files?.[0]
            if (f && f.size > 5 * 1024 * 1024) { ev.target.value = ''; setNom(''); alertSize(); return }
            setNom(f?.name || '')
          }} />
      </label>
    </div>
  )
}
function alertSize() {
  // Message discret plutôt qu'une alerte bloquante
  const el = document.createElement('div')
  el.textContent = 'Fichier trop lourd : 5 Mo maximum.'
  el.className = 'fixed bottom-4 left-1/2 z-[60] -translate-x-1/2 rounded-xl bg-night px-4 py-3 text-sm font-semibold text-white shadow-lg'
  document.body.appendChild(el)
  setTimeout(() => el.remove(), 3000)
}

export function SuccessBox({ title, children }) {
  return (
    <div className="rounded-2xl bg-brand-50 p-6 text-center ring-1 ring-brand/30" role="status">
      <CheckCircle2 className="mx-auto h-14 w-14 text-brand" />
      <p className="mt-3 text-xl font-extrabold text-brand-600">{title}</p>
      <div className="mt-2 text-[15px] text-slate-600">{children}</div>
    </div>
  )
}

export function ErrorBox({ message }) {
  if (!message) return null
  return (
    <p className="flex items-start gap-2 rounded-xl bg-rouge-50 p-3 text-sm font-medium text-rouge-700" role="alert">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{message}
    </p>
  )
}
