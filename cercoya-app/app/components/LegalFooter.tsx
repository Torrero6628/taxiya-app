import Link from "next/link";

export default function LegalFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white px-5 py-5 text-sm text-slate-600">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3">
        <span>© TAXIYA</span>
        <nav className="flex flex-wrap gap-5" aria-label="Información legal y seguridad">
          <Link href="/legal/privacy" className="hover:text-taxiya-red">Privacidad</Link>
          <Link href="/legal/terms" className="hover:text-taxiya-red">Condiciones de uso</Link>
          <Link href="/support" className="hover:text-taxiya-red">Contactar con administración</Link>
          <Link href="/safety/report" className="font-semibold text-[#AA151B] hover:underline">Seguridad de viaje / Safety</Link>
          <Link href="/admin/safety" className="hover:text-taxiya-red">Revisión de seguridad (admin)</Link>
        </nav>
      </div>
    </footer>
  );
}
