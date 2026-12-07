export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      aria-label="TabiHiroi"
      role="img"
    >
      <rect width="36" height="36" rx="11" fill="#C9306A" />
      <circle cx="18" cy="18" r="8" fill="none" stroke="#FFFFFF" strokeWidth={2} />
      <circle cx="18" cy="18" r="2" fill="#FFFFFF" />
    </svg>
  );
}

export default Logo;
