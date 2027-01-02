// Design « ICDD » : cartes et photos qui apparaissent en glissant, en cascade, et qui penchent quand on défile vite
export function demarrerAnimations() {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const io = new IntersectionObserver((entrees) => {
    for (const e of entrees) if (e.isIntersecting) {
      e.target.classList.add('vu'); io.unobserve(e.target)
      setTimeout(() => e.target.classList.add('fini'), 600)
    }
  }, { rootMargin: '0px 0px 20% 0px', threshold: 0 })
  const cibles = '.card, .entete-section, [data-anim]'
  const suivre = (racine) => racine.querySelectorAll?.(cibles).forEach((el) => {
    if (el.dataset.animOk || el.closest('[role="dialog"], .fixed, .overflow-x-auto, .snap-x, .no-scrollbar')) return
    el.dataset.animOk = '1'
    // cascade : chaque carte d'une même grille arrive un peu après la précédente
    const rang = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0
    el.style.setProperty('--delai', `${(rang % 4) * 0.05}s`)
    el.classList.add('apparait')
    io.observe(el)
  })
  suivre(document)
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && (n.matches?.(cibles) ? suivre(n.parentNode || document) : suivre(n))))).observe(document.body, { childList: true, subtree: true })

}
