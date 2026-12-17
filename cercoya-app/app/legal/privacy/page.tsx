import Link from "next/link";
import PrivacyContent from "./PrivacyContent";

export default function PrivacyPage() {
  const entity = process.env.TAXIYA_LEGAL_ENTITY_NAME?.trim();
  const nif = process.env.TAXIYA_LEGAL_NIF?.trim();
  const address = process.env.TAXIYA_LEGAL_ADDRESS?.trim();
  const email = process.env.TAXIYA_LEGAL_EMAIL?.trim();
  const version = process.env.TAXIYA_PRIVACY_POLICY_VERSION?.trim();
  const approved = process.env.TAXIYA_LEGAL_REVIEW_APPROVED?.trim().toLowerCase() === "true";
  const published = Boolean(entity && nif && address && email && version && approved);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-12">
      <Link href="/" className="text-sm font-semibold text-taxiya-red">← TAXIYA</Link>
      {published ? (
        <PrivacyContent entity={entity!} nif={nif!} address={address!} email={email!} version={version!} />
      ) : (
        <>
        <h1 className="mt-6 text-3xl font-bold">Política de privacidad</h1>
        <section className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm leading-6 text-slate-800">
          <strong>Documento pendiente de completar y aprobar.</strong>
          <p className="mt-2">TAXIYA todavía no ha publicado una política de privacidad aprobada. Antes del lanzamiento deben completarse los datos del responsable, bases jurídicas, destinatarios, transferencias, plazos de conservación y canal de ejercicio de derechos, y obtenerse revisión jurídica en España.</p>
          <p className="mt-2">No debe activarse el servicio público hasta que este aviso esté completo y aprobado.</p>
        </section>
        </>
      )}
    </main>
  );
}
