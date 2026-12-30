// Design « ICDD » : cartes et photos qui apparaissent en glissant, en cascade, et qui penchent quand on défile vite
export function demarrerAnimations() {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const io = new IntersectionObserver((entrees) => {
    for (const e of entrees) if (e.isIntersecting) {
      e.target.classList.add('vu'); io.unobserve(e.target)
      setTimeout(() => e.target.classList.add('fini'), 1400)
    }
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 })
  const cibles = '.card, .entete-section, [data-anim]'
  const suivre = (racine) => racine.querySelectorAll?.(cibles).forEach((el) => {
    if (el.dataset.animOk || el.closest('[role="dialog"], .fixed, .overflow-x-auto, .snap-x, .no-scrollbar')) return
    el.dataset.animOk = '1'
    // cascade : chaque carte d'une même grille arrive un peu après la précédente
    const rang = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0
    el.style.setProperty('--delai', `${(rang % 4) * 0.12}s`)
    el.classList.add('apparait')
    io.observe(el)
  })
  suivre(document)
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && (n.matches?.(cibles) ? suivre(n.parentNode || document) : suivre(n))))).observe(document.body, { childList: true, subtree: true })

  // Défilement rapide : les cartes « traînent » un peu en hauteur puis reviennent en place (toujours bien droites)
  let dernierY = window.scrollY, skew = 0, cible = 0, enCours = false
  const racine = document.documentElement
  const boucle = () => {
    skew += (cible - skew) * 0.18
    cible *= 0.85
    racine.style.setProperty('--skew', skew.toFixed(2))
    if (Math.abs(skew) > 0.02 || Math.abs(cible) > 0.02) requestAnimationFrame(boucle)
    else { racine.style.setProperty('--skew', '0'); enCours = false }
  }
  window.addEventListener('scroll', () => {
    const y = window.scrollY
    const v = y - dernierY
    dernierY = y
    cible = Math.max(-6, Math.min(6, v * 0.12))
    if (!enCours) { enCours = true; requestAnimationFrame(boucle) }
  }, { passive: true })
}
