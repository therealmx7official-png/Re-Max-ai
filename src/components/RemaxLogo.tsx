interface RemaxLogoProps {
  size?: 'sm' | 'md' | 'lg';
  markOnly?: boolean;
}

export function RemaxLogo({ size = 'md', markOnly = false }: RemaxLogoProps) {
  const iconSize = size === 'sm' ? 22 : size === 'lg' ? 38 : 28;
  const textClass =
    size === 'sm'
      ? 'text-[15px] tracking-tight'
      : size === 'lg'
        ? 'text-3xl tracking-tight'
        : 'text-[18px] tracking-tight';

  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1.5"
          y="1.5"
          width="33"
          height="33"
          rx="10"
          fill="#111613"
          stroke="rgba(34,229,107,0.45)"
          strokeWidth="1.5"
        />
        <path
          d="M11 25.5V10.5H19.2C22.4 10.5 24.5 12.4 24.5 15.3C24.5 17.5 23.2 19.2 21.1 19.8L25 25.5H20.8L17.4 20.3H14.6V25.5H11ZM14.6 17.3H18.7C20.1 17.3 20.9 16.5 20.9 15.4C20.9 14.2 20.1 13.5 18.7 13.5H14.6V17.3Z"
          fill="#F1F5F3"
        />
        <path
          d="M24.2 9.2L26.8 11.8L24.2 14.4"
          stroke="#22E56B"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.95"
        />
      </svg>
      {!markOnly && (
        <span className={`font-display font-bold leading-none text-[#F1F5F3] ${textClass}`}>
          REMAX<span className="text-[#22E56B]">ai</span>
        </span>
      )}
    </span>
  );
}
