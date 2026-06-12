import { Clock3, Database, FileText, HardDrive } from "lucide-react";
import DocumentTable from "./DocumentTable";

export default function Dashboard({
  documents,
  onOpenUpload,
  onOpenDocument,
  onDeleteDocument,
  loading,
  error,
}) {
  const totalCharacters = documents.reduce((total, doc) => {
    return total + (doc.extracted_text?.length || 0);
  }, 0);

  const completed = documents.filter((doc) => doc.status === "completed").length;

  const cards = [
    {
      label: "Documents Processed",
      value: documents.length,
      detail: `${completed} completed`,
      icon: FileText,
    },
    {
      label: "Stored Records",
      value: documents.length,
      detail: "PostgreSQL documents table",
      icon: Database,
    },
    {
      label: "Extracted Text",
      value: `${Math.round(totalCharacters / 1024)} KB`,
      detail: "Approximate text volume",
      icon: HardDrive,
    },
    {
      label: "Processing Status",
      value: loading ? "Syncing" : "Ready",
      detail: "Live backend state",
      icon: Clock3,
    },
  ];

  return (
    <div className="page-stack">
      {error && <div className="error-banner">{error}</div>}

      <section className="kpi-grid">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <article className="card kpi-card" key={card.label}>
              <div className="kpi-top">
                <span>{card.label}</span>
                <Icon size={18} />
              </div>
              <strong>{card.value}</strong>
              <p>{card.detail}</p>
            </article>
          );
        })}
      </section>

      <section className="card upload-card">
        <div>
          <h3>Upload document</h3>
          <p>
            Upload PDF, DOCX, JPG, JPEG, or PNG files. The backend extracts text,
            summarizes with Gemini, and stores the result in PostgreSQL.
          </p>
        </div>
        <button className="primary-button" onClick={onOpenUpload}>
          Upload document
        </button>
      </section>

      <DocumentTable
        documents={documents}
        onOpenDocument={onOpenDocument}
        onDeleteDocument={onDeleteDocument}
        emptyText="No documents found. Upload a document to create your first record."
      />
    </div>
  );
}
