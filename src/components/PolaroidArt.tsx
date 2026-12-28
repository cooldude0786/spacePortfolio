import type { MemoryPolaroid } from '../data/portfolio';

export function PolaroidArt({ item }: { item: MemoryPolaroid }) {
  if (item.imageUrl) {
    return (
      <img
        src={item.imageUrl}
        alt={item.title}
        className="h-full w-full object-cover grayscale contrast-125 group-hover:grayscale-0 transition-all duration-500"
      />
    );
  }

  const [accent, base] = item.palette;

  return (
    <div
      className="relative h-full w-full overflow-hidden flex items-center justify-center"
      style={{
        background: `radial-gradient(circle at 30% 25%, ${accent}26, ${base} 72%)`,
      }}
    >
      <svg
        viewBox="0 0 240 180"
        className="h-full w-full opacity-80 group-hover:opacity-100 transition-opacity duration-500"
      >
        <defs>
          <radialGradient id={`glow-${item.id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={accent} stopOpacity="0.65" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="120" cy="90" r="62" fill={`url(#glow-${item.id})`} />
        <circle cx="120" cy="90" r="46" fill="none" stroke={accent} strokeOpacity="0.35" strokeWidth="0.8" />
        <ellipse
          cx="120"
          cy="90"
          rx="86"
          ry="24"
          transform="rotate(-16 120 90)"
          fill="none"
          stroke="#F4F4F6"
          strokeOpacity="0.22"
          strokeWidth="0.7"
        />
        <line x1="20" y1="145" x2="220" y2="145" stroke="#F4F4F6" strokeOpacity="0.12" strokeWidth="0.6" />
        <circle cx="120" cy="90" r="4" fill="#F4F4F6" />
      </svg>

      <span className="absolute bottom-3 left-3 font-mono-hud text-[9px] tracking-[0.2em] px-2 py-0.5 rounded-full border border-white/15 bg-black/50 text-white/75">
        {item.badge}
      </span>
      <span className="absolute top-3 right-3 font-mono-hud text-[9px] tracking-[0.16em] text-white/40">
        DROP PHOTO
      </span>
    </div>
  );
}
