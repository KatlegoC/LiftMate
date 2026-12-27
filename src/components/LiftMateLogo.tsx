import React from 'react';

interface LiftMateLogoProps {
  className?: string;
  size?: number;
}

export const LiftMateLogo: React.FC<LiftMateLogoProps> = ({ className = '', size = 48 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="8 8 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M18 27l5.2-10.4A4 4 0 0126.8 14.4h10.4a4 4 0 013.6 2.2L46 27z" fill="#3ECF8E" />
      <path d="M22.5 27l3.6-7.4a2.4 2.4 0 012.2-1.4h7.4a2.4 2.4 0 012.2 1.4l3.6 7.4z" fill="#121212" />
      <circle cx="28" cy="23.5" r="3" fill="#3ECF8E" />
      <circle cx="36" cy="23.5" r="3" fill="#F2A33A" />
      <rect x="10" y="26" width="44" height="18" rx="7" fill="#3ECF8E" />
      <circle cx="18.5" cy="35" r="3" fill="#121212" />
      <circle cx="45.5" cy="35" r="3" fill="#121212" />
      <rect x="24" y="33.5" width="16" height="3" rx="1.5" fill="#121212" />
      <rect x="14" y="42" width="9" height="9" rx="3" fill="#3ECF8E" />
      <rect x="41" y="42" width="9" height="9" rx="3" fill="#3ECF8E" />
    </svg>
  );
};

export default LiftMateLogo;
