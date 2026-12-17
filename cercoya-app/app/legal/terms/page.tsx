import { getLegalPublication } from "@/lib/legal-copy";
import LegalDocumentPage from "../LegalDocumentPage";

export default function TermsPage() {
  // The approval must cover the final text in all supported languages.
  const publication = getLegalPublication("terms", process.env);
  return <LegalDocumentPage kind="terms" publication={publication} />;
}
