// TAXIYA brand mark: a yellow map pin with a white taxi (red stripe), and the TAXIYA wordmark.
export function TaxiyaPin({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#AA151B" />
      <path d="M32 8a17 17 0 0 1 17 17c0 10-11 18-17 31C26 43 15 35 15 25A17 17 0 0 1 32 8z" fill="#F1BF00" stroke="#171717" strokeWidth="3" />
      <rect x="28.5" y="13" width="7" height="3.5" rx="1" fill="#171717" />
      <path d="M22.5 27h19l-2-5.5a3 3 0 0 0-2.8-2H27.3a3 3 0 0 0-2.8 2z" fill="#fff" stroke="#171717" strokeWidth="1.6" />
      <path d="M20.5 27h23v4.5a1.6 1.6 0 0 1-1.6 1.6H22.1a1.6 1.6 0 0 1-1.6-1.6z" fill="#fff" stroke="#171717" strokeWidth="1.6" />
      <rect x="30.5" y="19.5" width="3" height="13.6" fill="#AA151B" />
      <circle cx="25.5" cy="33.5" r="2.6" fill="#171717" /><circle cx="38.5" cy="33.5" r="2.6" fill="#171717" />
    </svg>
  );
}

export function TaxiyaWordmark({ className = "" }: { className?: string }) {
  return <span className={"font-black italic tracking-tight " + className}><span className="text-[#171717]">TAXI</span><span className="text-[#AA151B]">YA</span></span>;
}

export function TaxiIcon() {
  return (
    <svg width="48" height="30" viewBox="0 0 48 30" aria-hidden="true">
      <rect x="20" y="1" width="8" height="4" rx="1" fill="#171717" />
      <path d="M10 13l5-6.5a3 3 0 0 1 2.3-1.1h13.4a3 3 0 0 1 2.3 1.1L38 13z" fill="#fff" stroke="#171717" strokeWidth="1.8" />
      <rect x="3" y="13" width="42" height="10" rx="4" fill="#fff" stroke="#171717" strokeWidth="1.8" />
      <rect x="22" y="5.5" width="4" height="17.5" fill="#AA151B" />
      <circle cx="13" cy="24" r="4" fill="#171717" /><circle cx="35" cy="24" r="4" fill="#171717" />
    </svg>
  );
}

export function VtcIcon() {
  return (
    <svg width="48" height="30" viewBox="0 0 48 30" aria-hidden="true">
      <path d="M10 13l5-6.5a3 3 0 0 1 2.3-1.1h13.4a3 3 0 0 1 2.3 1.1L38 13z" fill="#2B2D33" />
      <rect x="3" y="13" width="42" height="10" rx="4" fill="#171717" />
      <path d="M16 12l3-4h10l3 4z" fill="#9AA3B2" />
      <circle cx="13" cy="24" r="4" fill="#4A4F5A" stroke="#171717" strokeWidth="1.5" /><circle cx="35" cy="24" r="4" fill="#4A4F5A" stroke="#171717" strokeWidth="1.5" />
    </svg>
  );
}

export function CardIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19M6 15h4" /></svg>;
}

export function CashIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.8" /><path d="M6 9.5v5M18 9.5v5" /></svg>;
}
