/**
 * Generates local SVG data URLs styled as editorial studio product cards
 * so every seeded SKU has a crisp, reliable, 100% offline visual preview.
 * Users can replace any preview with a local image file upload (no external calls).
 */
export interface ArtworkOptions {
  label: string;
  subtitle: string;
  sku: string;
  bg1: string;
  bg2: string;
  accent: string;
  shape: 'saree' | 'pottery' | 'lamp' | 'bag' | 'spice' | 'jewelry' | 'tea' | 'bedsheet' | 'bottle' | 'box' | 'sandal' | 'shawl';
}

function getMotif(shape: ArtworkOptions['shape'], accent: string): string {
  switch (shape) {
    case 'saree':
      return `
        <path d="M90 60 L210 60 L235 230 L65 230 Z" fill="${accent}" opacity="0.92"/>
        <path d="M90 60 L210 60 L210 86 L90 86 Z" fill="#ffd166" opacity="0.9"/>
        <path d="M72 204 L228 204 L235 230 L65 230 Z" fill="#ffd166" opacity="0.88"/>
        <line x1="115" y1="86" x2="105" y2="204" stroke="#ffffff" stroke-opacity="0.3" stroke-width="3"/>
        <line x1="150" y1="86" x2="150" y2="204" stroke="#ffffff" stroke-opacity="0.3" stroke-width="3"/>
        <line x1="185" y1="86" x2="195" y2="204" stroke="#ffffff" stroke-opacity="0.3" stroke-width="3"/>
        <circle cx="150" cy="142" r="20" fill="none" stroke="#ffd166" stroke-width="3"/>
      `;
    case 'lamp':
      return `
        <ellipse cx="150" cy="218" rx="46" ry="12" fill="#9a6b19"/>
        <rect x="142" y="110" width="16" height="106" rx="6" fill="${accent}"/>
        <path d="M108 112 Q150 138 192 112 L182 96 Q150 110 118 96 Z" fill="${accent}"/>
        <ellipse cx="150" cy="96" rx="34" ry="8" fill="#f5c542"/>
        <path d="M150 56 Q165 78 150 92 Q135 78 150 56 Z" fill="#ff7b00"/>
        <path d="M150 66 Q157 78 150 87 Q143 78 150 66 Z" fill="#fff07c"/>
      `;
    case 'pottery':
      return `
        <ellipse cx="150" cy="218" rx="52" ry="10" fill="#000" opacity="0.12"/>
        <path d="M126 78 L174 78 L168 100 C208 124 212 184 180 218 L120 218 C88 184 92 124 132 100 Z" fill="${accent}"/>
        <ellipse cx="150" cy="78" rx="24" ry="6" fill="#3a2618" opacity="0.65"/>
        <path d="M106 154 Q150 168 194 154" fill="none" stroke="#ffffff" stroke-opacity="0.45" stroke-width="4"/>
        <path d="M110 170 Q150 184 190 170" fill="none" stroke="#ffffff" stroke-opacity="0.28" stroke-width="2.5"/>
      `;
    case 'bag':
      return `
        <path d="M118 108 C118 68 182 68 182 108" fill="none" stroke="${accent}" stroke-width="10" stroke-linecap="round"/>
        <rect x="86" y="106" width="128" height="114" rx="14" fill="${accent}"/>
        <rect x="98" y="118" width="104" height="90" rx="8" fill="#ffffff" opacity="0.12"/>
        <circle cx="150" cy="156" r="10" fill="#ffd166"/>
      `;
    case 'spice':
      return `
        <rect x="98" y="76" width="104" height="142" rx="18" fill="${accent}"/>
        <rect x="108" y="64" width="84" height="22" rx="6" fill="#3a2d28"/>
        <rect x="112" y="114" width="76" height="64" rx="6" fill="#faf8f5" opacity="0.94"/>
        <rect x="122" y="128" width="56" height="8" rx="4" fill="${accent}" opacity="0.7"/>
        <rect x="128" y="144" width="44" height="6" rx="3" fill="#71717a" opacity="0.5"/>
        <circle cx="150" cy="162" r="7" fill="#d97706"/>
      `;
    case 'jewelry':
      return `
        <path d="M90 88 C92 162 208 162 210 88" fill="none" stroke="${accent}" stroke-width="7"/>
        <circle cx="150" cy="154" r="18" fill="${accent}"/>
        <circle cx="150" cy="154" r="9" fill="#fff0f7"/>
        <circle cx="118" cy="138" r="8" fill="#f5c542"/>
        <circle cx="182" cy="138" r="8" fill="#f5c542"/>
        <circle cx="150" cy="186" r="7" fill="#e6007a"/>
      `;
    case 'tea':
      return `
        <rect x="100" y="96" width="100" height="118" rx="10" fill="${accent}"/>
        <rect x="100" y="96" width="100" height="22" rx="6" fill="#000" opacity="0.18"/>
        <rect x="114" y="132" width="72" height="58" rx="4" fill="#fff8eb" opacity="0.92"/>
        <path d="M136 164 Q150 142 164 164 Q150 172 136 164 Z" fill="#2d6a4f"/>
      `;
    case 'bedsheet':
      return `
        <rect x="66" y="96" width="168" height="106" rx="12" fill="${accent}"/>
        <rect x="82" y="110" width="60" height="32" rx="8" fill="#ffffff" opacity="0.88"/>
        <rect x="158" y="110" width="60" height="32" rx="8" fill="#ffffff" opacity="0.88"/>
        <rect x="66" y="152" width="168" height="50" rx="8" fill="#ffffff" opacity="0.22"/>
        <line x1="66" y1="168" x2="234" y2="168" stroke="#ffffff" stroke-opacity="0.5" stroke-width="3"/>
      `;
    case 'bottle':
      return `
        <rect x="132" y="60" width="36" height="24" rx="5" fill="#27272a"/>
        <path d="M132 84 L112 118 L112 212 C112 218 118 222 124 222 L176 222 C182 222 188 218 188 212 L188 118 L168 84 Z" fill="${accent}"/>
        <rect x="120" y="132" width="60" height="58" rx="6" fill="#faf8f5" opacity="0.92"/>
        <circle cx="150" cy="156" r="10" fill="${accent}" opacity="0.45"/>
      `;
    case 'sandal':
      return `
        <ellipse cx="150" cy="196" rx="78" ry="20" fill="${accent}"/>
        <path d="M98 186 Q135 128 190 148" fill="none" stroke="#ffd166" stroke-width="10" stroke-linecap="round"/>
        <path d="M108 188 Q145 148 182 178" fill="none" stroke="#ffffff" stroke-opacity="0.65" stroke-width="6" stroke-linecap="round"/>
      `;
    case 'shawl':
      return `
        <path d="M84 72 Q150 96 216 72 L206 218 Q150 198 94 218 Z" fill="${accent}"/>
        <path d="M92 186 Q150 172 208 186" fill="none" stroke="#ffd166" stroke-width="8"/>
        <path d="M98 114 Q150 128 202 114" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="4"/>
      `;
    default:
      return `
        <rect x="92" y="96" width="116" height="114" rx="12" fill="${accent}"/>
        <rect x="86" y="84" width="128" height="28" rx="8" fill="#18181b" opacity="0.18"/>
        <line x1="150" y1="84" x2="150" y2="210" stroke="#ffd166" stroke-width="8"/>
        <line x1="92" y1="152" x2="208" y2="152" stroke="#ffd166" stroke-width="8"/>
      `;
  }
}

export function createProductArtwork(opts: ArtworkOptions): string {
  const safeLabel = opts.label.replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 28);
  const safeSub = opts.subtitle.replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 32);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${opts.bg1}"/>
        <stop offset="100%" stop-color="${opts.bg2}"/>
      </linearGradient>
    </defs>
    <rect width="300" height="300" fill="url(#bg)"/>
    <circle cx="250" cy="54" r="78" fill="#ffffff" opacity="0.22"/>
    <circle cx="48" cy="250" r="64" fill="#ffffff" opacity="0.18"/>
    <rect x="18" y="18" rx="8" width="96" height="22" fill="#18181b" opacity="0.72"/>
    <text x="28" y="33" font-family="Inter, Arial, sans-serif" font-size="10" font-weight="600" fill="#ffffff" letter-spacing="0.6">${opts.sku}</text>
    ${getMotif(opts.shape, opts.accent)}
    <rect x="0" y="246" width="300" height="54" fill="#18181b" opacity="0.76"/>
    <text x="16" y="270" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="700" fill="#ffffff">${safeLabel}</text>
    <text x="16" y="288" font-family="Inter, Arial, sans-serif" font-size="10" font-weight="500" fill="#f4f4f5" opacity="0.82">${safeSub}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
