interface AlienGlyphIconProps {
  glyphId: string;
  rotation?: 0 | 90 | 180 | 270;
  className?: string;
}

/**
 * 24 bespoke asymmetric abstract alien glyphs (viewBox 0 0 48 48).
 * Deliberately abstract & asymmetric so they spark funny verbal descriptions
 * and look visibly distinct under 90°/180°/270° rotation.
 */
function renderGlyphPaths(glyphId: string) {
  switch (glyphId) {
    case "g01":
      // Bent trident with side hook
      return (
        <>
          <path d="M12 10v14c0 6 5 10 12 10s12-4 12-10V14" />
          <path d="M24 8v32" />
          <path d="M24 40h10" />
          <circle cx="12" cy="10" r="2.5" fill="currentColor" stroke="none" />
        </>
      );
    case "g02":
      // One-eyed antennae rune
      return (
        <>
          <path d="M10 26c4-9 24-9 28 0-4 9-24 9-28 0z" />
          <circle cx="24" cy="26" r="3.5" fill="currentColor" stroke="none" />
          <path d="M18 19l-5-9" />
          <path d="M30 19l6-10h-6" />
        </>
      );
    case "g03":
      // Broken spiral with tail
      return (
        <>
          <path d="M34 14c-6-6-18-4-20 5-2 9 6 16 14 14 6-1 9-7 6-12-3-4-9-4-11 1" />
          <path d="M14 26l-5 13h9" />
        </>
      );
    case "g04":
      // Tilted anchor with crescent
      return (
        <>
          <path d="M24 8v28" />
          <path d="M14 15h14" />
          <path d="M11 27c2 8 8 12 13 12 6 0 11-4 13-11" />
          <path d="M34 25l4 3-3 4" />
          <circle cx="24" cy="8" r="2.5" fill="currentColor" stroke="none" />
        </>
      );
    case "g05":
      // Alien key with double teeth
      return (
        <>
          <circle cx="16" cy="16" r="7" />
          <path d="M21 21l16 16" />
          <path d="M30 30l5-5" />
          <path d="M35 35l4-4" />
          <path d="M16 9V5" />
        </>
      );
    case "g06":
      // Forked lightning horn
      return (
        <>
          <path d="M12 10l12 10-8 10 18 10" />
          <path d="M24 20l12-10" />
          <circle cx="36" cy="10" r="2.5" fill="currentColor" stroke="none" />
        </>
      );
    case "g07":
      // Sliced hourglass with flag
      return (
        <>
          <path d="M12 10h24L14 38h22" />
          <path d="M12 10l10 14" />
          <path d="M34 24h7" />
          <circle cx="14" cy="24" r="2.5" fill="currentColor" stroke="none" />
        </>
      );
    case "g08":
      // Three-clawed arch
      return (
        <>
          <path d="M11 36V20c0-7 6-12 13-12s13 5 13 12v7" />
          <path d="M20 8v18" />
          <path d="M28 11v12" />
          <path d="M11 36h11" />
        </>
      );
    case "g09":
      // Crooked umbrella with dot
      return (
        <>
          <path d="M10 22c2-9 26-9 28 0z" />
          <path d="M24 22v14c0 4-6 4-6 0" />
          <circle cx="34" cy="34" r="3" fill="currentColor" stroke="none" />
        </>
      );
    case "g10":
      // Stepped alien ziggurat / snake
      return (
        <>
          <path d="M10 38V24h10V12h12v14h7" />
          <path d="M20 38h16" />
          <circle cx="32" cy="12" r="2.5" fill="currentColor" stroke="none" />
        </>
      );
    case "g11":
      // Bowtie with single wing
      return (
        <>
          <path d="M10 12l26 24V12L10 36V12z" />
          <path d="M23 24V7" />
          <path d="M23 7h8" />
        </>
      );
    case "g12":
      // Half-moon pitchfork
      return (
        <>
          <path d="M31 10c-10 0-17 6-17 14s7 14 17 14c-5-4-7-9-7-14s2-10 7-14z" />
          <path d="M27 24h13" />
          <path d="M35 18l5 6-5 6" />
        </>
      );
    case "g13":
      // Double-looped staff (ancient Cyrillic feel)
      return (
        <>
          <path d="M24 8v32" />
          <path d="M24 14c-10 0-12 10-4 12 4 1 4 1 4 1" />
          <path d="M24 22c10 0 12 11 2 13" />
          <path d="M16 40h16" />
        </>
      );
    case "g14":
      // Triangle with dangling legs & crown
      return (
        <>
          <path d="M24 10L11 30h26z" />
          <path d="M17 30l-3 9" />
          <path d="M31 30l4 9" />
          <path d="M18 10h12" />
          <circle cx="24" cy="23" r="2.5" fill="currentColor" stroke="none" />
        </>
      );
    case "g15":
      // Hooked question-scythe
      return (
        <>
          <path d="M13 15c2-7 16-8 19-1 3 7-8 10-10 15v9" />
          <path d="M14 29h17" />
          <path d="M31 29l6 6" />
        </>
      );
    case "g16":
      // Omega with diagonal slash & bead
      return (
        <>
          <path d="M11 36h8c-5-5-6-16 1-22 6-5 14-3 16 4 2 7-1 13-5 18h7" />
          <path d="M11 12l26 14" />
          <circle cx="11" cy="12" r="2.5" fill="currentColor" stroke="none" />
        </>
      );
    case "g17":
      // Crossed wishbone / antenna
      return (
        <>
          <path d="M12 10l12 16 12-16" />
          <path d="M24 26v13" />
          <path d="M14 21h20" />
          <path d="M34 33l-10 6" />
        </>
      );
    case "g18":
      // Asymmetric diamond portal with spear
      return (
        <>
          <path d="M22 9l14 15-14 15L10 24z" />
          <path d="M22 24h18" />
          <path d="M35 19l5 5-5 5" />
          <circle cx="22" cy="24" r="2.5" fill="currentColor" stroke="none" />
        </>
      );
    case "g19":
      // Hanging lantern / bell rune
      return (
        <>
          <path d="M11 11h26" />
          <path d="M24 11v6" />
          <path d="M15 31c0-9 4-14 9-14s9 5 9 14H15z" />
          <path d="M20 31v7l8-2" />
        </>
      );
    case "g20":
      // Twisted twin-hook rune
      return (
        <>
          <path d="M14 10c8 0 10 8 10 14s2 14 10 14" />
          <path d="M34 10c-8 0-10 8-10 14" />
          <path d="M10 34l9-6" />
          <circle cx="34" cy="10" r="2.5" fill="currentColor" stroke="none" />
        </>
      );
    case "g21":
      // Split shield with spike
      return (
        <>
          <path d="M12 10h24v13c0 9-12 16-12 16S12 32 12 23V10z" />
          <path d="M24 10v29" />
          <path d="M12 20h12" />
          <path d="M36 10l4-4" />
        </>
      );
    case "g22":
      // Alien tuning fork with crossbar
      return (
        <>
          <path d="M15 9v13c0 5 4 8 9 8s9-3 9-8V9" />
          <path d="M24 30v10" />
          <path d="M11 17h12" />
          <circle cx="33" cy="9" r="2.5" fill="currentColor" stroke="none" />
        </>
      );
    case "g23":
      // Winged chevron with stem
      return (
        <>
          <path d="M9 28l15-16 15 16" />
          <path d="M16 34l8-9 8 9" />
          <path d="M24 12v27" />
          <path d="M24 39h9" />
        </>
      );
    case "g24":
    default:
      // Orbiting comet-rune
      return (
        <>
          <circle cx="20" cy="26" r="9" />
          <path d="M10 36L37 11" />
          <path d="M29 11h8v8" />
          <circle cx="20" cy="26" r="2.5" fill="currentColor" stroke="none" />
        </>
      );
  }
}

export function AlienGlyphIcon({ glyphId, rotation = 0, className = "h-8 w-8" }: AlienGlyphIconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={3.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={rotation ? { transform: `rotate(${rotation}deg)` } : undefined}
      className={className}
      aria-hidden="true"
    >
      {renderGlyphPaths(glyphId)}
    </svg>
  );
}
