"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAdminText } from "@/lib/admin-text";
import { LanguagePicker } from "../components/TaxiyaChrome";

const ITEMS: [string, string][] = [
  ["/admin/verification", "Verificación"], ["/admin/drivers", "Conductores"], ["/admin/balances", "Saldos"], ["/admin/fares", "Importes"], ["/admin/stats", "Estadísticas"], ["/admin/support", "Soporte"],
  ["/admin/associations", "Asociaciones"], ["/admin/account-deletions", "Eliminaciones"], ["/admin/payments", "Pagos"], ["/admin/taximeters", "Taxímetros"], ["/", "Ir a la web"],
];

// One menu for every administration page. It wraps on a phone, so no button is left outside the screen.
export default function AdminNav() {
  const pathname = usePathname() || "";
  const A = useAdminText();
  return (
    <div className="bg-[#14151A] px-4 py-3 text-white">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between gap-3">
          <Link href="/admin/verification" className="text-lg font-black tracking-[0.12em] text-[#FFCC00]">TAXIYA · ADMIN</Link>
          <LanguagePicker compact />
        </div>
        <nav aria-label="Admin" className="mt-3 flex flex-wrap gap-2">
          {ITEMS.map(([href, label]) => <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} className={"rounded-full px-3.5 py-2 text-sm font-bold " + (pathname === href ? "bg-[#E2001A] text-white" : "bg-white/10 text-white hover:bg-white/20")}>{A(label)}</Link>)}
        </nav>
      </div>
    </div>
  );
}
