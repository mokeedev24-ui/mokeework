import { usePeutContacterMokeeWork } from '../lib/compte'
import { useState } from 'react'
import { Mail, MapPin, Clock, Loader2, Send } from 'lucide-react'
import { Field, SuccessBox, ErrorBox } from '../components/FormBits'
import { WhatsAppIcon } from '../components/Icons'
import { envoyerFormulaire } from '../lib/submit'
import { waLink } from '../lib/utils'
import { SITE } from '../config'

export default function Contact() {
  const peutMW = usePeutContacterMokeeWork()
  const [etat, setEtat] = useState('form')
  const [erreur, setErreur] = useState('')

  async function submit(ev) {
    ev.preventDefault()
    setErreur(''); setEtat('envoi')
    try { await envoyerFormulaire('contact', ev.currentTarget); setEtat('ok') }
    catch (e) { setErreur(e.message); setEtat('form') }
  }

  return (
    <>
      <section className="bg-night py-10 text-white">
        <div className="container-x">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Contacte-nous</h1>
          <p className="mt-1 text-slate-300">Une question, un problème avec un artisan, un partenariat ? On répond vite.</p>
        </div>
      </section>
      <section className="bg-slate-50 py-10">
        <div className="container-x grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="card p-5 sm:p-8">
            {etat === 'ok' ? (
              <SuccessBox title="Message envoyé !"><p>Merci. Notre équipe te répond sous 24 h (jours ouvrables) par e-mail ou WhatsApp.</p></SuccessBox>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nom complet"><input name="nom" required minLength={2} autoComplete="name" className="field" placeholder="Ton nom" /></Field>
                  <Field label="Téléphone WhatsApp"><input name="telephone" type="tel" inputMode="tel" className="field" placeholder="+243 81 234 5678" /></Field>
                </div>
                <Field label="E-mail"><input name="email" required type="email" autoComplete="email" className="field" placeholder="toi@exemple.cd" /></Field>
                <Field label="Sujet">
                  <select name="sujet" className="field" defaultValue="Question générale">
                    <option>Question générale</option>
                    <option>Problème avec un artisan</option>
                    <option>Problème avec une offre d'emploi</option>
                    <option>Paiement / abonnement</option>
                    <option>Partenariat / presse</option>
                  </select>
                </Field>
                <Field label="Message"><textarea name="message" required minLength={10} rows={5} className="field resize-none" placeholder="Écris ton message…" /></Field>
                <ErrorBox message={erreur} />
                <button type="submit" disabled={etat === 'envoi'} className="btn-cta w-full !py-4 text-base sm:w-auto">
                  {etat === 'envoi' ? <><Loader2 className="h-5 w-5 animate-spin" /> Envoi…</> : <><Send className="h-5 w-5" /> Envoyer le message</>}
                </button>
              </form>
            )}
          </div>
          <aside className="space-y-3">
{peutMW && (
            <a href={waLink(SITE.whatsapp, 'Bonjour MokeeWork, ')} target="_blank" rel="noopener noreferrer" className="card flex items-center gap-4 p-5 hover:ring-wa">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-wa text-white"><WhatsAppIcon className="h-6 w-6" /></span>
              <span><span className="block font-bold">WhatsApp</span><span className="text-sm text-slate-600">Réponse la plus rapide</span></span>
            </a>
            )}
            <a href={`mailto:${SITE.email}`} className="card flex items-center gap-4 p-5">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-night text-white"><Mail className="h-6 w-6" /></span>
              <span><span className="block font-bold">E-mail</span><span className="text-sm text-slate-600">{SITE.email}</span></span>
            </a>
            <div className="card flex items-center gap-4 p-5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand text-white"><MapPin className="h-6 w-6" /></span>
              <span><span className="block font-bold">Bureau</span><span className="text-sm text-slate-600">{SITE.adresse}</span></span>
            </div>
            <div className="card flex items-center gap-4 p-5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-slate-100 text-night"><Clock className="h-6 w-6" /></span>
              <span><span className="block font-bold">Horaires</span><span className="text-sm text-slate-600">Lundi – samedi, 8 h – 18 h</span></span>
            </div>
          </aside>
        </div>
      </section>
    </>
  )
}
