export function RobotMascotAvatar({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Antenna */}
      <line x1="32" y1="8" x2="32" y2="15" stroke="#DDD6FE" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="7" r="3.5" fill="#A78BFA" />
      {/* Ear pods */}
      <rect x="7" y="27" width="6" height="12" rx="3" fill="#C4B5FD" />
      <rect x="51" y="27" width="6" height="12" rx="3" fill="#C4B5FD" />
      {/* Robot head */}
      <rect x="13" y="15" width="38" height="32" rx="12" fill="#FFFFFF" />
      {/* Visor */}
      <rect x="18" y="21" width="28" height="17" rx="7" fill="#1E1B4B" />
      {/* Friendly glowing eyes */}
      <circle cx="26" cy="29.5" r="3" fill="#67E8F9" />
      <circle cx="38" cy="29.5" r="3" fill="#67E8F9" />
      {/* Subtle smile */}
      <path
        d="M27.5 34.5C29 36 35 36 36.5 34.5"
        stroke="#A5F3FC"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Neck & shoulders */}
      <rect x="26" y="47" width="12" height="4" rx="2" fill="#C4B5FD" />
      <path
        d="M18 57C18 52.5817 21.5817 49 26 49H38C42.4183 49 46 52.5817 46 57V58H18V57Z"
        fill="#EDE9FE"
      />
    </svg>
  );
}
