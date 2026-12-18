const FLAKES = 26;

// Deterministic values so server and client render identically.
function flakeStyle(i: number): React.CSSProperties {
  const left = (i * 37) % 100;
  const size = 8 + ((i * 7) % 10);
  const duration = 11 + ((i * 5) % 12);
  const delay = -((i * 3) % 14);
  const drift = (i % 2 === 0 ? 1 : -1) * (20 + ((i * 11) % 40));
  return {
    left: `${left}%`,
    fontSize: size,
    animationDuration: `${duration}s`,
    animationDelay: `${delay}s`,
    ["--drift" as string]: `${drift}px`,
  };
}

export function Snow() {
  return (
    <div className="snow" aria-hidden="true">
      {Array.from({ length: FLAKES }, (_, i) => (
        <span key={i} className="flake" style={flakeStyle(i)}>
          ❄
        </span>
      ))}
    </div>
  );
}
