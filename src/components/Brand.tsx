export function Logo({ size = 30 }: { size?: number }) {
  return (
    <img
      className="brand-logo"
      src="./scribehydra-logo.png"
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <Logo size={compact ? 26 : 30} />
      <span>ScribeHydra</span>
    </span>
  );
}
