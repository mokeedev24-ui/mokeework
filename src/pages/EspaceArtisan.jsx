// Outils de l'espace artisan (ajoutés au tableau de bord existant)
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Plus, Trash2, Printer, Share2, Eye, MousePointerClick, ClipboardList, Percent, Star, Tag, QrCode, Target, Loader2, FileText, MapPin } from 'lucide-react'
import QRCode from 'qrcode'
import { Field, ErrorBox } from '../components/FormBits'
import { WhatsAppIcon } from '../components/Icons'
import { Vide, Modal, toast, dateCourte } from '../components/ui'
import { Badge } from '../components/ui'
import { useDB, useMoi } from '../services/db'
import { STATUTS_DEMANDE } from '../services/selectors'
import { enregistrerDevis, supprimerDevis, majProfil } from '../services/api'
import { useMonnaie, formatMontant } from '../lib/monnaie'
import { waLink } from '../lib/utils'
import { SITE } from '../config'

const JOUR = 86400000

// ---------- Agenda ----------
export function Agenda({ demandes }) {
  const aVenir = demandes.filter((d) => ['acceptee', 'en_cours'].includes(d.statut)).sort((a, b) => a.date.localeCompare(b.date))
  const attente = demandes.filter((d) => d.statut === 'en_attente')
  const groupes = aVenir.reduce((g, d) => { (g[d.date] = g[d.date] || []).push(d); return g }, {})
  return (
    <div className="space-y-4">
      {attente.length > 0 && <Link to="/compte?onglet=demandes" className="block rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{attente.length} demande{attente.length > 1 ? 's' : ''} en attente de ta réponse →</Link>}
      {!aVenir.length ? <Vide titre="Aucun rendez-vous prévu" texte="Les demandes que tu acceptes apparaissent ici, jour par jour." /> : Object.entries(groupes).map(([date, liste]) => (
        <div key={date}>
          <p className="mb-2 flex items-center gap-2 font-extrabold"><CalendarDays className="h-5 w-5 text-cta" /> {new Date(date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <ul className="space-y-2">
            {liste.map((d) => (
              <li key={d.id}>
                <Link to={`/demandes/${d.id}`} className="card flex items-center gap-3 p-4">
                  <span className="w-20 shrink-0 text-sm font-extrabold text-cta">{d.creneau || 'Journée'}</span>
                  <span className="min-w-0 flex-1"><b className="block truncate">{d.service}</b><span className="flex items-center gap-1 text-sm text-slate-600"><MapPin className="h-3.5 w-3.5" />{d.clientNom} · {d.quartier}{d.adresse ? `, ${d.adresse}` : ''}</span></span>
                  <Badge s={d.statut} map={STATUTS_DEMANDE} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

// ---------- Devis et factures ----------
export function Devis({ artisan }) {
  const db = useDB()
  const moi = useMoi()
  const [edition, setEdition] = useState(null) // objet en cours d'édition
  const [apercu, setApercu] = useState(null)
  const liste = (db.devis || []).filter((x) => x.userId === moi.id)
  const total = (doc) => doc.lignes.reduce((s, l) => s + Number(l.qte) * Number(l.prix), 0)
  const nouveau = (type) => setEdition({ type, client: '', clientTel: '', devise: artisan?.devise || 'CDF', lignes: [{ desc: '', qte: 1, prix: '' }], note: type === 'devis' ? 'Devis valable 15 jours. Matériel compris sauf mention contraire.' : 'Merci pour votre confiance.' })
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => nouveau('devis')} className="btn-cta"><Plus className="h-5 w-5" /> Nouveau devis</button>
        <button onClick={() => nouveau('facture')} className="btn-ghost"><Plus className="h-5 w-5" /> Nouvelle facture</button>
      </div>
      {!liste.length ? <Vide titre="Aucun devis ni facture" texte="Crée un devis clair pour ton client, puis la facture une fois le travail fini." /> : (
        <ul className="space-y-2">
          {liste.map((x) => (
            <li key={x.id} className="card flex items-center gap-3 p-4">
              <FileText className="h-6 w-6 shrink-0 text-cta" />
              <button onClick={() => setApercu(x)} className="min-w-0 flex-1 text-left"><b className="block">{x.numero} · {x.client}</b><span className="text-sm text-slate-600">{dateCourte(x.date)} · {formatMontant(total(x), x.devise)}</span></button>
              <button onClick={() => setEdition(x)} className="btn-ghost !px-3 !py-1.5 text-xs">Modifier</button>
            </li>
          ))}
        </ul>
      )}
      {edition && <EditeurDevis doc={edition} onClose={() => setEdition(null)} onSaved={(v) => { setEdition(null); setApercu(v) }} />}
      {apercu && <ApercuDevis doc={apercu} artisan={artisan} moi={moi} total={total(apercu)} onClose={() => setApercu(null)} />}
    </div>
  )
}

function EditeurDevis({ doc, onClose, onSaved }) {
  const [d, setD] = useState(doc)
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const majL = (i, k, v) => setD({ ...d, lignes: d.lignes.map((l, j) => (j === i ? { ...l, [k]: v } : l)) })
  const total = d.lignes.reduce((s, l) => s + (Number(l.qte) || 0) * (Number(l.prix) || 0), 0)
  async function sauver() {
    setErreur(''); setEnvoi(true)
    try { const v = await enregistrerDevis(d); toast(`${d.type === 'facture' ? 'Facture' : 'Devis'} enregistré`); onSaved(v) } catch (x) { setErreur(x.message) }
    setEnvoi(false)
  }
  return (
    <Modal titre={d.type === 'facture' ? 'Facture' : 'Devis'} onClose={onClose} large>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Client"><input value={d.client} onChange={(e) => setD({ ...d, client: e.target.value })} className="field" placeholder="Nom du client" /></Field>
          <Field label="WhatsApp du client"><input value={d.clientTel} onChange={(e) => setD({ ...d, clientTel: e.target.value })} type="tel" className="field" placeholder="081 234 5678" /></Field>
        </div>
        <Field label="Devise"><select value={d.devise} onChange={(e) => setD({ ...d, devise: e.target.value })} className="field"><option value="CDF">CDF</option><option value="USD">USD ($)</option></select></Field>
        <div>
          <p className="label">Lignes</p>
          <ul className="space-y-2">
            {d.lignes.map((l, i) => (
              <li key={i} className="grid grid-cols-[minmax(0,1fr)_56px_96px_auto] gap-1.5">
                <input value={l.desc} onChange={(e) => majL(i, 'desc', e.target.value)} className="field !px-2.5 !py-2 text-sm" placeholder="Travail ou matériel" aria-label="Description" />
                <input value={l.qte} onChange={(e) => majL(i, 'qte', e.target.value)} type="number" min={1} className="field !px-2 !py-2 text-sm" aria-label="Quantité" />
                <input value={l.prix} onChange={(e) => majL(i, 'prix', e.target.value)} type="number" min={0} step="any" className="field !px-2 !py-2 text-sm" placeholder="Prix" aria-label="Prix unitaire" />
                <button onClick={() => setD({ ...d, lignes: d.lignes.filter((_, j) => j !== i) })} className="grid h-10 w-9 place-items-center text-rouge" aria-label="Retirer la ligne"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
          <button onClick={() => setD({ ...d, lignes: [...d.lignes, { desc: '', qte: 1, prix: '' }] })} className="btn-ghost mt-2 !py-1.5 text-sm"><Plus className="h-4 w-4" /> Ajouter une ligne</button>
        </div>
        <p className="text-right text-lg font-extrabold">Total : {formatMontant(total, d.devise)}</p>
        <Field label="Note"><textarea value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} rows={2} className="field resize-none" /></Field>
        <ErrorBox message={erreur} />
        <div className="grid grid-cols-2 gap-2">
          {d.id ? <button onClick={async () => { await supprimerDevis(d.id); toast('Supprimé'); onClose() }} className="btn bg-rouge-50 text-rouge-700"><Trash2 className="h-4 w-4" /> Supprimer</button> : <span />}
          <button disabled={envoi} onClick={sauver} className="btn-cta">{envoi && <Loader2 className="h-5 w-5 animate-spin" />} Enregistrer</button>
        </div>
      </div>
    </Modal>
  )
}

function ApercuDevis({ doc, artisan, moi, total, onClose }) {
  const texte = `${doc.type === 'facture' ? 'FACTURE' : 'DEVIS'} ${doc.numero}\n${artisan?.nom || moi.nom} – ${artisan?.metier || ''}\nClient : ${doc.client}\n\n${doc.lignes.map((l) => `• ${l.desc} : ${l.qte} × ${formatMontant(Number(l.prix), doc.devise)}`).join('\n')}\n\nTOTAL : ${formatMontant(total, doc.devise)}\n${doc.note || ''}\n\nMon profil MokeeWork : https://${SITE.domaine}/artisan/${artisan?.id || ''}`
  return (
    <Modal titre={doc.type === 'facture' ? 'Facture' : 'Devis'} onClose={onClose} large>
      <div className="imprimable rounded-2xl border-2 border-dashed border-slate-200 bg-white p-5 text-night">
        <div className="flex items-start justify-between gap-3">
          <div><b className="text-lg">{artisan?.nom || moi.nom}</b><p className="text-sm text-slate-600">{artisan?.metier} · {moi.quartier} · +{moi.telephone}</p></div>
          <div className="text-right"><p className="font-extrabold uppercase">{doc.type}</p><p className="font-mono text-sm">{doc.numero}</p><p className="text-xs text-slate-600">{dateCourte(doc.date)}</p></div>
        </div>
        <p className="mt-3 text-sm"><b>Client :</b> {doc.client}{doc.clientTel && ` · ${doc.clientTel}`}</p>
        <table className="mt-3 w-full text-sm">
          <thead><tr className="border-b border-slate-200 text-left text-slate-600"><th className="py-1.5">Description</th><th className="py-1.5 text-right">Qté</th><th className="py-1.5 text-right">Prix</th><th className="py-1.5 text-right">Total</th></tr></thead>
          <tbody>{doc.lignes.map((l, i) => <tr key={i} className="border-b border-slate-100"><td className="py-1.5">{l.desc}</td><td className="py-1.5 text-right">{l.qte}</td><td className="whitespace-nowrap py-1.5 text-right">{formatMontant(Number(l.prix), doc.devise)}</td><td className="whitespace-nowrap py-1.5 text-right">{formatMontant(Number(l.qte) * Number(l.prix), doc.devise)}</td></tr>)}</tbody>
        </table>
        <p className="mt-3 text-right text-xl font-extrabold">Total : {formatMontant(total, doc.devise)}</p>
        {doc.note && <p className="mt-2 text-sm text-slate-600">{doc.note}</p>}
        <p className="mt-3 text-xs text-slate-500">Document établi via MokeeWork · {SITE.domaine}</p>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button onClick={() => { try { window.print() } catch { /* */ } }} className="btn-ghost"><Printer className="h-5 w-5" /> Imprimer</button>
        <a href={waLink(doc.clientTel || '', texte)} target="_blank" rel="noopener noreferrer" className="btn-wa"><WhatsAppIcon className="h-5 w-5" /> Envoyer</a>
      </div>
    </Modal>
  )
}

// ---------- Statistiques ----------
export function StatsArtisan({ artisan, demandes }) {
  const db = useDB()
  const { fmt, enCDF } = useMonnaie()
  const vues = db.stats?.vuesArtisan?.[artisan.id]?.total || 0
  const clics = db.stats?.clicsWa?.[artisan.id]?.total || 0
  const repondues = demandes.filter((d) => d.statut !== 'en_attente')
  const acceptees = demandes.filter((d) => ['acceptee', 'en_cours', 'terminee'].includes(d.statut))
  const mois = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (5 - i))
    const debut = new Date(d.getFullYear(), d.getMonth(), 1).getTime(), fin = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime()
    const total = demandes.filter((x) => x.statut === 'terminee' && x.historique.at(-1).at >= debut && x.historique.at(-1).at < fin).reduce((s, x) => s + enCDF(x.prixConvenu || 0, x.devise), 0)
    return { label: d.toLocaleDateString('fr-FR', { month: 'short' }), total }
  })
  const max = Math.max(1, ...mois.map((m) => m.total))
  const carte = (Icon, label, valeur) => <div className="card p-4"><Icon className="h-5 w-5 text-cta" /><p className="mt-2 text-2xl font-extrabold leading-none">{valeur}</p><p className="mt-1 text-xs font-semibold text-slate-600">{label}</p></div>
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {carte(Eye, 'Vues de mon profil', vues)}
        {carte(MousePointerClick, 'Clics WhatsApp', clics)}
        {carte(ClipboardList, 'Demandes reçues', demandes.length)}
        {carte(Percent, "Taux d'acceptation", repondues.length ? `${Math.round((acceptees.length / repondues.length) * 100)} %` : '–')}
      </div>
      <div className="card p-5">
        <p className="font-extrabold">Mes gains sur 6 mois</p>
        <div className="mt-4 flex h-36 items-end gap-2">
          {mois.map((m, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-[10px] font-bold text-slate-600">{m.total ? fmt(m.total, 'CDF').replace('≈ ', '') : ''}</span>
              <div className="w-full rounded-t bg-brand" style={{ height: `${(m.total / max) * 96 + (m.total ? 4 : 1)}px` }} />
              <span className="text-xs text-slate-600">{m.label}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-slate-500">Les vues et clics sont comptés sur cet appareil tant que la base de données en ligne n'est pas branchée.</p>
    </div>
  )
}

// ---------- Outils : promo, avis, carte de visite, objectif ----------
export function OutilsArtisan({ artisan, demandes }) {
  const moi = useMoi()
  const { fmt, enCDF } = useMonnaie()
  const [promo, setPromo] = useState(artisan.promo?.texte || '')
  const [qr, setQr] = useState('')
  const [objectif, setObjectif] = useState(moi.objectifGains?.montant || '')
  const lien = `https://${SITE.domaine}/artisan/${artisan.id}`
  useEffect(() => { QRCode.toDataURL(lien, { width: 360, margin: 1, color: { dark: '#0B2545' } }).then(setQr).catch(() => {}) }, [lien])
  const terminees = demandes.filter((d) => d.statut === 'terminee')
  const debutMois = new Date(); debutMois.setDate(1); debutMois.setHours(0, 0, 0, 0)
  const gainsMois = terminees.filter((d) => d.historique.at(-1).at >= debutMois.getTime()).reduce((s, d) => s + enCDF(d.prixConvenu || 0, d.devise), 0)
  const objCDF = moi.objectifGains ? enCDF(moi.objectifGains.montant, moi.objectifGains.devise) : 0
  const pct = objCDF ? Math.min(100, Math.round((gainsMois / objCDF) * 100)) : 0

  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><Tag className="h-5 w-5" /> Ma promotion</h2>
        <p className="text-sm text-slate-600">Affichée en rouge sur ta carte et ton profil. Exemple : « −10 % ce mois », « Déplacement offert à Lemba ».</p>
        <input value={promo} onChange={(e) => setPromo(e.target.value)} maxLength={40} className="field" placeholder="−10 % ce mois" />
        <div className="grid grid-cols-2 gap-2">
          <button onClick={async () => { try { await majProfil({ promo: promo.trim() ? { texte: promo.trim(), depuis: Date.now() } : null }); toast(promo.trim() ? 'Promotion affichée' : 'Promotion retirée') } catch (x) { toast(x.message, 'err') } }} className="btn-cta">Enregistrer</button>
          {artisan.promo && <button onClick={async () => { setPromo(''); await majProfil({ promo: null }); toast('Promotion retirée') }} className="btn-ghost">Retirer</button>}
        </div>
      </div>

      <div className="card space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><Target className="h-5 w-5" /> Mon objectif du mois</h2>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <input value={objectif} onChange={(e) => setObjectif(e.target.value)} type="number" min={0} step="any" className="field" placeholder="Ex : 500000" aria-label="Objectif de gains" />
          <button onClick={async () => { await majProfil({ objectifGains: Number(objectif) > 0 ? { montant: Number(objectif), devise: artisan.devise || 'CDF' } : null }); toast('Objectif enregistré') }} className="btn-cta">OK</button>
        </div>
        {objCDF > 0 && (
          <>
            <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} /></div>
            <p className="text-sm text-slate-700">{fmt(gainsMois, 'CDF')} sur {fmt(objCDF, 'CDF')} · <b>{pct} %</b></p>
          </>
        )}
      </div>

      <div className="card space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><Star className="h-5 w-5" /> Demander un avis</h2>
        <p className="text-sm text-slate-600">Les avis rassurent les nouveaux clients. Envoie un petit message à ceux pour qui tu as terminé un travail.</p>
        {!terminees.length ? <p className="text-sm text-slate-500">Aucun travail terminé pour l'instant.</p> : (
          <ul className="space-y-2">
            {terminees.slice(0, 6).map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3">
                <span className="min-w-0"><b className="block truncate">{d.clientNom}</b><span className="text-xs text-slate-600">{d.service} · {d.avisLaisse ? 'avis déjà laissé ✔' : 'pas encore d’avis'}</span></span>
                {!d.avisLaisse && <a href={waLink(d.clientTel, `Bonjour ${d.clientNom.split(' ')[0]}, merci pour votre confiance ! Si vous êtes satisfait(e) de mon travail (${d.service}), pouvez-vous me laisser un avis sur MokeeWork ? https://${SITE.domaine}/demandes/${d.id}`)} target="_blank" rel="noopener noreferrer" className="btn-wa shrink-0 !px-3 !py-1.5 text-xs"><WhatsAppIcon className="h-3.5 w-3.5" /> Demander</a>}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><QrCode className="h-5 w-5" /> Ma carte de visite</h2>
        <div className="imprimable mx-auto flex max-w-sm items-center gap-4 rounded-2xl bg-night p-4 text-white">
          {qr && <img src={qr} alt="QR code de mon profil" className="h-24 w-24 shrink-0 rounded-lg bg-white p-1" />}
          <div className="min-w-0"><b className="block text-lg leading-tight">{artisan.nom}</b><span className="block text-sm text-ciel">{artisan.metier} · {artisan.quartier}</span><span className="mt-1 block text-sm">+{artisan.telephone}</span><span className="mt-1 block text-xs text-white/70">Scannez pour voir mes réalisations sur MokeeWork</span></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => { try { window.print() } catch { /* */ } }} className="btn-ghost"><Printer className="h-5 w-5" /> Imprimer</button>
          <a href={waLink('', `${artisan.nom}, ${artisan.metier} à ${artisan.quartier}. Voir mes réalisations et me contacter : ${lien}`)} target="_blank" rel="noopener noreferrer" className="btn-wa"><Share2 className="h-5 w-5" /> Partager</a>
        </div>
      </div>
    </div>
  )
}
