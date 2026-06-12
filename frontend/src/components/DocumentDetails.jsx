import { FileText } from "lucide-react";
import PdfPreview from "./PdfPreview";

export default function DocumentDetails({
  document,
  loading,
  error,
  onAnalyze,
  analysisLoading,
}) {
  if (loading) {
    return <div className="card empty-state">Loading document details...</div>;
  }

  if (error) {
    return <div className="error-banner">{error}</div>;
  }

  if (!document) {
    return (
      <div className="card empty-state">
        <FileText size={28} />
        <p>Select a document to view details.</p>
      </div>
    );
  }

  const summary = document.summary || {};
  const analysis = document.analysis || {};

  return (
    <div className="details-grid">
      <section className="card document-heading">
        <div>
          <p>Document</p>
          <h3>{document.file_name}</h3>
        </div>
        <div className="document-actions">
          <div className="meta-list">
            <span>{document.file_type}</span>
            <span>{document.status || "saved"}</span>
            <span>{formatDate(document.created_at)}</span>
          </div>
          <button className="secondary-button" onClick={onAnalyze} disabled={analysisLoading}>
            {analysisLoading ? "Analyzing..." : "Run analysis"}
          </button>
        </div>
      </section>

      <PdfPreview document={document} />

      <section className="card">
        <div className="section-header">
          <h3>Structured analysis</h3>
          <span>{analysis.document_type || "Not analyzed"}</span>
        </div>
        <p className="summary-text">
          {analysis.summary || "Run analysis to extract structured document intelligence."}
        </p>
      </section>

      <section className="entity-grid">
        <EntityList title="Organizations" items={analysis.entities?.organizations} />
        <EntityList title="People" items={analysis.entities?.people} />
        <EntityList title="Services" items={analysis.entities?.services} />
      </section>

      <section className="card">
        <div className="section-header">
          <h3>Important dates</h3>
          <span>{analysis.important_dates?.length || summary.important_dates?.length || 0} found</span>
        </div>
        <div className="date-list">
          {(analysis.important_dates || summary.important_dates || []).length === 0 && (
            <p>No important dates found.</p>
          )}
          {(analysis.important_dates || summary.important_dates || []).map((date) => (
            <span key={date}>{date}</span>
          ))}
        </div>
      </section>

      <section className="insight-grid">
        <InsightList title="Key points" items={analysis.key_points || summary.key_points} />
        <InsightList title="Important names" items={analysis.important_names || summary.important_names} />
      </section>

      <section className="card">
        <div className="section-header">
          <h3>Risk flags</h3>
          <span>{analysis.risk_flags?.length || 0} found</span>
        </div>
        <div className="risk-list">
          {!analysis.risk_flags?.length && <p>No risk flags found.</p>}
          {analysis.risk_flags?.map((risk, index) => (
            <div className="risk-item" key={`${risk.type}-${index}`}>
              <strong>{risk.severity || "Unrated"}</strong>
              <span>{risk.type || "General"}</span>
              <p>{risk.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="section-header">
          <h3>Recommendations</h3>
          <span>{analysis.recommendations?.length || 0} actions</span>
        </div>
        <div className="recommendation-list">
          {!analysis.recommendations?.length && <p>No recommendations available.</p>}
          {analysis.recommendations?.map((item) => (
            <div className="recommendation-item" key={item}>{item}</div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="section-header">
          <h3>Extracted text preview</h3>
          <span>{document.extracted_text?.length || 0} characters</span>
        </div>
        <pre className="text-preview">
          {document.extracted_text || "No extracted text found."}
        </pre>
      </section>
    </div>
  );
}

function InsightList({ title, items = [] }) {
  return (
    <article className="card insight-card">
      <h3>{title}</h3>
      {items.length === 0 && <p>No items found.</p>}
      {items.map((item) => (
        <span key={item}>{item}</span>
      ))}
    </article>
  );
}

function EntityList({ title, items = [] }) {
  return (
    <article className="card entity-card">
      <h3>{title}</h3>
      {items.length === 0 && <p>No entities found.</p>}
      {items.map((item) => (
        <span key={item}>{item}</span>
      ))}
    </article>
  );
}

function formatDate(value) {
  if (!value) return "Upload time unavailable";

  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
