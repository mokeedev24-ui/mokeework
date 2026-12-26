// Bloc « lien à partager » : lien court + Copier + WhatsApp + Facebook + autres applis (+ QR code)
import { useEffect, useState } from 'react'
import { Copy, Check, Link2, Share2, QrCode, Download } from 'lucide-react'
import QRCode from 'qrcode'
import { WhatsAppIcon } from './Icons'
import { toast } from './ui'
import { waLink, waIntent, estAndroid } from '../lib/utils'

const sansHttps = (l) => l.replace(/^https?:\/\//, '')

export async function copierTexte(texte) {
  try { await navigator.clipboard.writeText(texte); return true } catch { /* ancien navigateur */ }
  try {
    const t = document.createElement('textarea'); t.value = texte; t.style.position = 'fixed'; t.style.opacity = '0'
    document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok
  } catch { return false }
}

function IconeFacebook({ className = 'h-4 w-4' }) {
  return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8v3h2.6V21h2.9z" /></svg>
}

/**
 * lien : adresse complète (https://…), message : texte d'accompagnement pour WhatsApp / partage
 * qr : affiche un QR code téléchargeable ; compact : version courte pour les listes
 */
export function BlocPartage({ titre, aide, lien, message, qr = false, compact = false, nomFichier = 'mokeework-qr' }) {
  const [copie, setCopie] = useState(false)
  const [code, setCode] = useState('')
  const [voirQr, setVoirQr] = useState(false)
  useEffect(() => { if (qr || voirQr) QRCode.toDataURL(lien, { width: 600, margin: 1, color: { dark: '#0B2545' } }).then(setCode).catch(() => {}) }, [lien, qr, voirQr])
  const texte = message ? `${message}\n${lien}` : lien
  async function copier() {
    const ok = await copierTexte(lien)
    if (ok) { setCopie(true); toast('Lien copié : colle-le dans WhatsApp, Facebook, TikTok, Instagram…'); setTimeout(() => setCopie(false), 2500) }
    else toast('Copie impossible : appuie longuement sur le lien pour le copier', 'err')
  }
  async function autres() {
    try { await navigator.share({ title: 'MokeeWork', text: message || '', url: lien }) } catch { copier() }
  }
  const peutPartager = typeof navigator !== 'undefined' && Boolean(navigator.share)

  return (
    <div className={compact ? 'space-y-2' : 'card space-y-3 p-5'}>
      {titre && <h2 className={`flex items-center gap-2 font-extrabold text-night ${compact ? 'text-sm' : 'text-lg'}`}><Link2 className="h-5 w-5 text-cta" /> {titre}</h2>}
      {aide && <p className="text-sm text-slate-600">{aide}</p>}
      <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-1.5 pl-3 ring-1 ring-slate-200">
        <span className="min-w-0 flex-1 truncate font-mono text-sm font-semibold text-night" title={lien}>{sansHttps(lien)}</span>
        <button type="button" onClick={copier} className={`btn shrink-0 !px-3 !py-2 text-sm ${copie ? 'bg-brand text-white' : 'bg-night text-white hover:bg-night-800'}`}>{copie ? <><Check className="h-4 w-4" /> Copié</> : <><Copy className="h-4 w-4" /> Copier</>}</button>
      </div>
      <div className={`grid grid-cols-3 gap-2`}>
        {estAndroid() ? <>
          <a href={waIntent(texte)} className="btn-wa !px-2 !py-2 text-sm"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>
          <a href={waIntent(texte, true)} className="btn !px-2 !py-2 text-sm text-white" style={{ background: '#128C7E' }}><WhatsAppIcon className="h-4 w-4" /> WA Business</a>
        </> : <a href={waLink('', texte)} target="_blank" rel="noopener noreferrer" className="btn-wa !px-2 !py-2 text-sm"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>}
        <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(lien)}`} target="_blank" rel="noopener noreferrer" className="btn !px-2 !py-2 text-sm text-white" style={{ background: '#1877F2' }}><IconeFacebook /> Facebook</a>
        <button type="button" onClick={async () => { const ok = await copierTexte(texte); toast(ok ? 'Lien copié : colle-le dans ta vidéo ou ta bio TikTok.' : 'Appuie longuement sur le lien pour le copier', ok ? undefined : 'err'); window.open('https://www.tiktok.com/', '_blank', 'noopener') }} className="btn !px-2 !py-2 text-sm bg-black text-white">TikTok</button>
        {peutPartager && <button type="button" onClick={autres} className="btn-ghost !px-2 !py-2 text-sm"><Share2 className="h-4 w-4" /> Autres</button>}
      </div>
      {!qr && !compact && <button type="button" onClick={() => setVoirQr(!voirQr)} className="text-sm font-semibold text-cta"><QrCode className="mr-1 inline h-4 w-4" />{voirQr ? 'Cacher le QR code' : 'Afficher le QR code'}</button>}
      {(qr || voirQr) && code && (
        <div className="flex items-center gap-4 rounded-xl bg-slate-50 p-3">
          <img src={code} alt={`QR code vers ${sansHttps(lien)}`} className="h-28 w-28 rounded-lg bg-white p-1 ring-1 ring-slate-200" />
          <div className="min-w-0 space-y-2 text-sm text-slate-600">
            <p>Imprime-le ou mets-le sur tes affiches : on le scanne avec l'appareil photo du téléphone.</p>
            <a href={code} download={`${nomFichier}.png`} className="btn-ghost !px-3 !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Télécharger</a>
          </div>
        </div>
      )}
      {!compact && <p className="text-xs text-slate-500">TikTok, Instagram : copie le lien et colle-le dans ta bio, ta story ou ta publication.</p>}
    </div>
  )
}
