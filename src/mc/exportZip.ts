import JSZip from 'jszip';

// Bundle all active game source files via Vite's raw glob imports
const rootFiles = import.meta.glob(
  ['/index.html', '/package.json', '/tsconfig.json', '/vite.config.ts', '/metadata.json'],
  { query: '?raw', import: 'default', eager: true }
) as Record<string, string>;

const srcFiles = import.meta.glob(
  ['/src/main.tsx', '/src/index.css', '/src/App.tsx', '/src/mc/**/*.{ts,tsx}'],
  { query: '?raw', import: 'default', eager: true }
) as Record<string, string>;

// Vite omits the calling module itself from import.meta.glob to avoid self-import loops,
// so include a clean standalone copy so the downloaded ZIP compiles with zero missing imports.
const SELF_EXPORT_MODULE = `import JSZip from 'jszip';

const rootFiles = import.meta.glob(
  ['/index.html', '/package.json', '/tsconfig.json', '/vite.config.ts', '/metadata.json'],
  { query: '?raw', import: 'default', eager: true }
) as Record<string, string>;

const srcFiles = import.meta.glob(
  ['/src/main.tsx', '/src/index.css', '/src/App.tsx', '/src/mc/**/*.{ts,tsx}'],
  { query: '?raw', import: 'default', eager: true }
) as Record<string, string>;

export async function downloadGameSourceZip(): Promise<number> {
  const zip = new JSZip();
  let count = 0;

  const addAll = (record: Record<string, string>) => {
    for (const [path, content] of Object.entries(record)) {
      const cleanPath = path.startsWith('/') ? path.slice(1) : path;
      zip.file(cleanPath, content);
      count++;
    }
  };

  addAll(rootFiles);
  addAll(srcFiles);

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'shadow-city-open-world-source.zip';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return count;
}
`;

const README_CONTENT = `# SHADOW CITY — Minecraft Style Open-World Base Building Game

To‘liq ishlaydigan 141×141 katta ochiq dunyoli 3D voxel baza qurish va omon qolish o‘yini (React + TypeScript + Three.js + Tailwind CSS).

## Imkoniyatlar

- **Katta ochiq dunyo (141×141 blok):** Markaziy uy, qalin o‘rmon, tashlandiq qishloq, tosh-temir koni, cho‘l vohasi va xarobalar, kuzatuv minorasi hamda ko‘l bo‘yi kabinasi.
- **Yuradigan qahramon:** Tashqi (3-shaxs) va 1-chi shaxs (Minecraft) kamera rejimlari.
- **Telefonda to‘liq aylanish:** Portret va gorizontal ekranlarga moslashadi, barmoq bilan 360° aylantirish, D-pad, burilish va sakratish tugmalari bor.
- **Himoya va resurslar:** Auto-Turret, tikanlar, zombilar hujumi, kun-tun, yomg‘ir, elektr va suv tizimlari.

## Ishga tushirish

1. Node.js (v18+) o‘rnatilgan bo‘lishi kerak.
2. Terminalda quyidagi buyruqlarni kiriting:

\`\`\`bash
npm install
npm run dev
\`\`\`

3. Brauzerda ko‘rsatilgan manzilni (masalan \`http://localhost:5173\`) oching.

## Build (Ishlab chiqarish uchun)

\`\`\`bash
npm run build
\`\`\`

## Boshqaruv

- **WASD / Strekalar:** Yerda yurish
- **Space / Shift:** Sakrash va yugurish
- **V:** 1-chi shaxs / Tashqi kamera rejimi
- **1 — 9:** Hotbar slotlarini almashtirish
- **E:** Barcha bloklar katalogi
- **Chap tugma / Bosish:** Blok qo‘yish / buzish / zombiga otish
- **O‘ng tugma:** Tez buzish yoki eshik/to‘shak/sandiqni ishlatish
`;

export async function downloadGameSourceZip(): Promise<number> {
  const zip = new JSZip();
  let count = 0;

  const addAll = (record: Record<string, string>) => {
    for (const [path, content] of Object.entries(record)) {
      const cleanPath = path.startsWith('/') ? path.slice(1) : path;
      zip.file(cleanPath, content);
      count++;
    }
  };

  addAll(rootFiles);
  addAll(srcFiles);

  if (!zip.file('src/mc/exportZip.ts')) {
    zip.file('src/mc/exportZip.ts', SELF_EXPORT_MODULE);
    count++;
  }

  zip.file('README.md', README_CONTENT);
  count++;

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'shadow-city-open-world-source.zip';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return count;
}
