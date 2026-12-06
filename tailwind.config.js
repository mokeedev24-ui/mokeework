/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Palette A : bleu marine + blanc + bleu vif
        night: { DEFAULT: '#0B2545', 950: '#071A33', 900: '#0B2545', 800: '#13315C', 700: '#1B4079', 600: '#2A5298' },
        brand: { DEFAULT: '#10B981', 600: '#059669', 50: '#ECFDF5', 100: '#D1FAE5' },
        cta: { DEFAULT: '#1D4ED8', 600: '#1E40AF', 700: '#1E3A8A', 50: '#EFF6FF' }, // boutons d'action (bleu vif)
        rouge: { DEFAULT: '#DC2626', 50: '#FEF2F2', 600: '#B91C1C', 700: '#991B1B' }, // alertes, erreurs, compteurs
        ciel: '#60A5FA', // bleu clair lisible sur le marine
        wa: '#25D366',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans Variable"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        // Police des textes de présentation (très nette, professionnelle)
        texte: ['"Inter Variable"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(10,25,49,.06), 0 8px 24px -12px rgba(10,25,49,.18)',
      },
    },
  },
  plugins: [],
}
