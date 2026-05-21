'use client';

export function ExecutiveLoginBackground() {
  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Architectural grid — blueprint-style line system with slow pan */}
      <div
        className="absolute inset-0 sam-login-grid-pan"
        style={{
          backgroundImage: `
            linear-gradient(rgba(247,246,242,0.08) 1px, transparent 1px),
            linear-gradient(90deg, rgba(247,246,242,0.08) 1px, transparent 1px),
            linear-gradient(rgba(247,246,242,0.14) 1px, transparent 1px),
            linear-gradient(90deg, rgba(247,246,242,0.14) 1px, transparent 1px)
          `,
          backgroundSize: '24px 24px, 24px 24px, 120px 120px, 120px 120px',
        }}
      />

      {/* Secondary diagonal blueprint lines */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `
            linear-gradient(45deg, rgba(247,246,242,0.05) 1px, transparent 1px),
            linear-gradient(-45deg, rgba(247,246,242,0.05) 1px, transparent 1px)
          `,
          backgroundSize: '80px 80px, 80px 80px',
        }}
      />

      {/* Advisory-blue slow drift — soft circular shapes */}
      <div
        className="absolute sam-login-drift-1"
        style={{
          top: '8%',
          left: '10%',
          width: '500px',
          height: '500px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(46,74,125,0.18) 0%, transparent 70%)',
        }}
      />
      <div
        className="absolute sam-login-drift-2"
        style={{
          bottom: '8%',
          right: '8%',
          width: '600px',
          height: '600px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(46,74,125,0.15) 0%, transparent 70%)',
        }}
      />
      <div
        className="absolute sam-login-drift-3"
        style={{
          top: '45%',
          left: '50%',
          width: '400px',
          height: '400px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(46,74,125,0.12) 0%, transparent 70%)',
        }}
      />

      {/* Gold signet — rare accent: small pulsing dot, top-right quadrant */}
      <div
        className="absolute sam-login-signet-pulse"
        style={{
          top: '15%',
          right: '18%',
          width: '10px',
          height: '10px',
          borderRadius: '50%',
          backgroundColor: 'rgba(242,194,0,0.85)',
        }}
      />

      {/* Gold signet — thin horizontal rule, bottom-left */}
      <div
        className="absolute sam-login-signet-line"
        style={{
          bottom: '22%',
          left: '10%',
          width: '72px',
          height: '1px',
          backgroundColor: 'rgba(242,194,0,0.55)',
        }}
      />

      {/* Blueprint scan line — thin advisory-blue horizontal sweep */}
      <div
        className="absolute sam-login-scan-line"
        style={{
          left: 0,
          right: 0,
          height: '1px',
          backgroundColor: 'rgba(46,74,125,0.18)',
        }}
      />

      {/* Corner crosshair detail — top-left */}
      <svg
        className="absolute sam-login-corner-crosshair"
        style={{
          top: '6%',
          left: '5%',
          width: '36px',
          height: '36px',
          opacity: 0.18,
        }}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <line x1="18" y1="0" x2="18" y2="36" stroke="rgba(247,246,242,1)" strokeWidth="0.5" />
        <line x1="0" y1="18" x2="36" y2="18" stroke="rgba(247,246,242,1)" strokeWidth="0.5" />
        <circle cx="18" cy="18" r="10" stroke="rgba(247,246,242,1)" strokeWidth="0.5" fill="none" />
      </svg>

      {/* Corner crosshair detail — bottom-right */}
      <svg
        className="absolute sam-login-corner-crosshair"
        style={{
          bottom: '8%',
          right: '6%',
          width: '28px',
          height: '28px',
          opacity: 0.12,
        }}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <line x1="14" y1="0" x2="14" y2="28" stroke="rgba(247,246,242,1)" strokeWidth="0.5" />
        <line x1="0" y1="14" x2="28" y2="14" stroke="rgba(247,246,242,1)" strokeWidth="0.5" />
      </svg>
    </div>
  );
}
