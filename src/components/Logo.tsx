export const Logo = ({
  size = 40,
  className = '',
  title = 'أبين للتنمية',
}: {
  size?: number;
  className?: string;
  title?: string;
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    className={className}
    role="img"
    aria-label={title}
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <linearGradient id="brandGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#10b981" />
        <stop offset="100%" stopColor="#0f766e" />
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="30" height="30" rx="8" fill="url(#brandGrad)" />
    <rect x="1" y="1" width="30" height="30" rx="8" fill="none" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="1" />
    <path
      d="M16 7.5c-3.5 0-6 2.5-6 6 0 4.4 6 10.5 6 10.5s6-6.1 6-10.5c0-3.5-2.5-6-6-6Z"
      fill="#ffffff"
      fillOpacity="0.96"
    />
    <circle cx="16" cy="13.4" r="3.1" fill="url(#brandGrad)" />
    <path
      d="M16 12.2c0-1 .8-1.7 1.7-1.6-.1 1.1-.9 1.9-1.9 1.9.3-.2.2-.3.2-.3Z"
      fill="#ffffff"
    />
  </svg>
);

export default Logo;
