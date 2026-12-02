import React from 'react';

interface MGBrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export const MGBrandLogo: React.FC<MGBrandLogoProps> = ({ size = 'md', showText = true }) => {
  const dimensions = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-12 h-12' : 'w-9 h-9';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${dimensions} rounded-lg shadow-xs shrink-0`}
        aria-label="MG Accounting Logo"
      >
        <rect width="64" height="64" rx="14" fill="#0F172A" />
        <rect x="2" y="2" width="60" height="60" rx="12" stroke="#1E293B" strokeWidth="2" />
        <path
          d="M11 44V20H16.5L22.5 33L28.5 20H34V44H29V28.5L23.8 39.5H21.2L16 28.5V44H11Z"
          fill="#F8FAFC"
        />
        <path
          d="M46.5 31.5H54V41.5C52 43.2 49.1 44.3 45.8 44.3C39.6 44.3 35.5 39.8 35.5 32C35.5 24.2 39.8 19.7 46.1 19.7C49.7 19.7 52.4 21.1 53.9 23.4L50.1 26.2C49 24.8 47.7 24.1 46 24.1C42.5 24.1 40.5 27 40.5 32C40.5 37 42.5 39.9 46.1 39.9C47.6 39.9 48.8 39.4 49.6 38.7V35.5H46.5V31.5Z"
          fill="#38BDF8"
        />
      </svg>
      {showText && (
        <div className="leading-tight">
          <div className="font-bold tracking-tight text-sm">MG Accounting</div>
          <div className="text-[11px] opacity-75">إم جي أكاونتنج</div>
        </div>
      )}
    </div>
  );
};
