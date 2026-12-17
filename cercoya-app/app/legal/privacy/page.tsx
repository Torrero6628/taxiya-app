import { getLegalPublication } from "@/lib/legal-copy";
import LegalDocumentPage from "../LegalDocumentPage";

export default function PrivacyPage() {
  // The approval must cover the final text in all supported languages.
  const publication = getLegalPublication("privacy", process.env);
  return <LegalDocumentPage kind="privacy" publication={publication} />;
}
