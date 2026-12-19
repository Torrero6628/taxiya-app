// Large drawn taxi for the home hero: white Spanish taxi with red stripe and TAXI roof sign.
export default function HeroTaxi({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 520 230" className={className} role="img" aria-label="TAXIYA taxi">
      <ellipse cx="260" cy="212" rx="230" ry="12" fill="#000" opacity="0.25" />
      <rect x="214" y="14" width="92" height="30" rx="7" fill="#171717" />
      <text x="260" y="36" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="900" fontSize="20" fill="#FFCC00">TAXI</text>
      <path d="M120 96 L178 52 Q190 44 206 44 H322 Q340 44 352 54 L404 96 Z" fill="#fff" stroke="#171717" strokeWidth="5" strokeLinejoin="round" />
      <path d="M150 94 L190 62 Q196 58 204 58 H254 V94 Z" fill="#9EC9E8" stroke="#171717" strokeWidth="4" />
      <path d="M268 58 H318 Q328 58 336 64 L372 94 H268 Z" fill="#9EC9E8" stroke="#171717" strokeWidth="4" />
      <path d="M40 112 Q44 96 64 94 L440 94 Q474 96 482 120 L488 160 Q488 176 470 176 H50 Q34 176 34 160 Z" fill="#fff" stroke="#171717" strokeWidth="5" strokeLinejoin="round" />
      <path d="M40 132 H486 L484 146 H38 Z" fill="#E2001A" />
      <rect x="250" y="94" width="20" height="82" fill="#E2001A" />
      <rect x="456" y="108" width="28" height="14" rx="5" fill="#FFCC00" stroke="#171717" strokeWidth="3" />
      <rect x="36" y="110" width="22" height="12" rx="4" fill="#E04040" stroke="#171717" strokeWidth="3" />
      <rect x="282" y="152" width="70" height="18" rx="3" fill="#FFCC00" stroke="#171717" strokeWidth="2.5" />
      <text x="317" y="166" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="900" fontStyle="italic" fontSize="14" fill="#E2001A">TAXIYA</text>
      <g><circle cx="126" cy="178" r="36" fill="#171717" /><circle cx="126" cy="178" r="17" fill="#C9CED6" stroke="#171717" strokeWidth="4" /></g>
      <g><circle cx="396" cy="178" r="36" fill="#171717" /><circle cx="396" cy="178" r="17" fill="#C9CED6" stroke="#171717" strokeWidth="4" /></g>
    </svg>
  );
}
