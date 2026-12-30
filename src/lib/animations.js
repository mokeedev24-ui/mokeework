// Design « ICDD » : les cartes et photos apparaissent en glissant pendant le défilement
export function demarrerAnimations() {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const io = new IntersectionObserver((entrees) => {
    for (const e of entrees) if (e.isIntersecting) { e.target.classList.add('vu'); io.unobserve(e.target) }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })
  const cibles = '.card, .entete-section, [data-anim]'
  const suivre = (racine) => racine.querySelectorAll?.(cibles).forEach((el) => {
    if (el.dataset.animOk || el.closest('[role="dialog"], .fixed, .overflow-x-auto, .snap-x, .no-scrollbar')) return
    el.dataset.animOk = '1'
    el.classList.add('apparait')
    io.observe(el)
  })
  suivre(document)
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && (n.matches?.(cibles) ? suivre(n.parentNode || document) : suivre(n))))).observe(document.body, { childList: true, subtree: true })
}
