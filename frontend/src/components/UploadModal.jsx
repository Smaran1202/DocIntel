import { FileUp, X } from "lucide-react";
import { useState } from "react";

export default function UploadModal({ open, onClose, onSubmit, loading, error }) {
  const [file, setFile] = useState(null);

  if (!open) return null;

  return (
    <div className="modal-backdrop">
      <section className="modal">
        <div className="modal-header">
          <div>
            <h3>Upload and summarize</h3>
            <p>Send a document to the FastAPI summarization endpoint.</p>
          </div>
          <button className="icon-button" onClick={onClose} disabled={loading}>
            <X size={18} />
          </button>
        </div>

        <label className="drop-area">
          <FileUp size={28} />
          <strong>{file ? file.name : "Choose a document"}</strong>
          <span>PDF, DOCX, JPG, JPEG, PNG</span>
          <input
            type="file"
            accept=".pdf,.docx,.jpg,.jpeg,.png"
            onChange={(event) => setFile(event.target.files?.[0] || null)}
          />
        </label>

        {error && <div className="error-banner">{error}</div>}

        <div className="modal-actions">
          <button className="secondary-button" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button
            className="primary-button"
            disabled={!file || loading}
            onClick={() => onSubmit(file)}
          >
            {loading ? "Processing..." : "Upload submit"}
          </button>
        </div>
      </section>
    </div>
  );
}
