export default function DocumentTable({
  documents,
  onOpenDocument,
  onDeleteDocument,
  emptyText,
}) {
  return (
    <section className="card table-card">
      <div className="section-header">
        <h3>Recent documents</h3>
        <span>{documents.length} total</span>
      </div>

      <div className="document-table">
        <div className="document-row table-head">
          <span>Document Name</span>
          <span>Type</span>
          <span>Status</span>
          <span>Uploaded</span>
          <span>Actions</span>
        </div>

        {documents.length === 0 && <div className="empty-row">{emptyText}</div>}

        {documents.map((document) => (
          <div className="document-row" key={document.id}>
            <span className="document-name">{document.file_name}</span>
            <span>{document.file_type}</span>
            <span className="status-pill">{document.status || "saved"}</span>
            <span>{formatDate(document.created_at)}</span>
            <div className="table-actions">
              <button className="table-button" onClick={() => onOpenDocument(document.id)}>
                View
              </button>
              <button
                className="delete-button"
                onClick={() => onDeleteDocument(document.id)}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function formatDate(value) {
  if (!value) return "Not available";

  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
