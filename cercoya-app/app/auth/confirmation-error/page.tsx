import Link from "next/link";

export const instant = false;

export default async function ConfirmationErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  const message = reason === "configuration"
    ? "El servicio de autenticación no está configurado."
    : reason === "invalid_or_expired_link"
      ? "El enlace de confirmación no es válido o ha caducado. Solicita un nuevo correo."
      : "No se pudo confirmar el correo. Solicita un nuevo enlace e inténtalo otra vez.";
  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-5 py-12 text-[#28191A]">
      <section className="w-full max-w-md rounded-3xl border border-[#E5E5E5] p-8 text-center shadow-xl">
        <p className="text-sm font-black tracking-[0.18em] text-[#AA151B]">TAXIYA</p>
        <h1 className="mt-4 text-2xl font-black">No se pudo confirmar el correo</h1>
        <p className="mt-3 text-sm leading-6 text-[#625B5B]">{message}</p>
        <Link href="/login" className="mt-6 inline-flex rounded-xl bg-[#AA151B] px-5 py-3 font-bold text-white">Ir al inicio de sesión</Link>
      </section>
    </main>
  );
}
