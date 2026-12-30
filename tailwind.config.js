/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Palette A : bleu marine + blanc + bleu vif
        // Design « ICDD » (essai) : bleu nuit ardoise. Ancien : night #0B2545 · cta #1D4ED8 (tag git design-avant-icdd)
        night: { DEFAULT: '#0F172A', 950: '#020617', 900: '#0F172A', 800: '#1E293B', 700: '#334155', 600: '#475569' },
        brand: { DEFAULT: '#10B981', 600: '#059669', 50: '#ECFDF5', 100: '#D1FAE5' },
        cta: { DEFAULT: '#005EA6', 600: '#004B87', 700: '#003D6E', 50: '#E6F1FA' }, // boutons d'action (bleu ICDD)
        rouge: { DEFAULT: '#DC2626', 50: '#FEF2F2', 600: '#B91C1C', 700: '#991B1B' }, // alertes, erreurs, compteurs
        ciel: '#00D7FF', // cyan lumineux (accents sur fond nuit)
        wa: '#25D366',
      },
      fontFamily: {
        sans: ['"DM Sans Variable"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        titre: ['"Plus Jakarta Sans Variable"', '"DM Sans Variable"', 'system-ui', 'sans-serif'],
        // Police des textes de présentation
        texte: ['"DM Sans Variable"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(10,25,49,.06), 0 8px 24px -12px rgba(10,25,49,.18)',
      },
    },
  },
  plugins: [],
}
