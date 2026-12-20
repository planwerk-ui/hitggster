// HitGGster: In Vino Veritas, für Jessie und Kristin. Weinetikett-Look wie die gedruckten Karten.
const THEME = {
  id: 'hgg',
  name: 'HitGGster',
  description: 'In Vino Veritas. Karte scannen, Song hören, Jahr raten.',
  fontsUrl: 'https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400..700;1,6..96,400..700&family=Jost:wght@400;500;600&display=swap',
  vars: {
    bg: '#F3EBDD', fg: '#2A1418', soft: '#5A4146', muted: '#8A7570', panel: '#FBF6EE', line: '#E0D3BE',
    accent: '#7A1E3A', 'accent-fg': '#F3EBDD', 'accent-shadow': '#4E1024', 'accent-text': '#7A1E3A', fill: '#F3EBDD',
    ok: '#2E6B3C', scanline: '#B8954A', video: '#E6DACB', code: '#EADFCC',
    'note-bg': '#F7EEDB', 'note-line': '#D9C08A', 'note-fg': '#5A4420',
    'err-bg': '#F6E1E3', 'err-line': '#C98A96', 'err-fg': '#7A1E3A',
    'font-text': 'Jost, system-ui, sans-serif', 'font-head': '"Bodoni Moda", Georgia, serif', 'head-weight': '500',
    'font-year': '"Bodoni Moda", Georgia, serif', 'yr-weight': '600', 'font-title': '"Bodoni Moda", Georgia, serif',
    'ar-weight': '500', 'ar-ls': '.12em', 'ar-case': 'uppercase',
    'ring-border': '1.5px solid #B8954A', 'ring-bg': '#FBF6EE', 'ring-img': '246px',
    'card-shadow': '0 10px 24px rgba(42,20,24,.22)', 'wmk-op': '.2',
  },
  css: `.wm{font-family:"Bodoni Moda",Georgia,serif;font-weight:400;color:#7A1E3A;letter-spacing:.01em}
.wm .gg{font-style:italic;font-weight:700;color:#B8954A;letter-spacing:-.03em}
.tag{font-weight:500;letter-spacing:.28em;text-transform:uppercase;font-size:12px}
.card{border-radius:6px;justify-content:flex-start}.card .yr{font-size:76px;margin-top:auto}.card .ti{margin-top:6px}
.card .ar,.card .yr,.card .ti{text-shadow:0 0 6px var(--card-bg),0 0 3px var(--card-bg)}
#s-start .ring{margin-top:4px}`,
  wordmarkHtml: 'Hit<span class="gg">GG</span>ster',
  texts: {
    tagline: 'In Vino Veritas',
    footer: 'Für Jessie &amp; Kristin',
    question: 'Aus welchem Jahr ist der Song?<br>Leg die Karte an deine Zeitleiste.',
    revealHead: 'Na, gewusst?',
  },
  mascot: { src: 'skizze.png', alt: 'Skizze von Jessie, Tobias und Kristin', peek: false },
  deco: { type: 'banderole', band: '#7A1E3A', line: '#B8954A', top: 8, height: 12 },
  eq: ['#8A5A2E', '#D9822B', '#E88AA0', '#A3161F', '#D4C24A', '#2E6B3C', '#4A1F5C'],
  decades: [[1970, '#8A5A2E', '#F8F1E6'], [1980, '#D9822B', '#2A1418'], [1990, '#E88AA0', '#2A1418'],
    [2000, '#A3161F', '#F8F1E6'], [2010, '#D4C24A', '#2A1418'], [2020, '#2E6B3C', '#F8F1E6'], [9999, '#4A1F5C', '#F8F1E6']],
  card: { icon: '', frame: true, watermark: 'skizze_maske.png', artistSize: [19, 16, 14] },
  icons: { small: 'icon-192.png', large: 'icon-512.png' },
};
