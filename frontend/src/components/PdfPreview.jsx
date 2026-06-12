import { ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { useMemo, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

import { API_BASE_URL } from "../services/api";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export default function PdfPreview({ document }) {
  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [failed, setFailed] = useState(false);

  const fileUrl = useMemo(() => {
    if (!document?.file_path || document.file_type !== "PDF") {
      return "";
    }

    const fileName = document.file_path.split(/[\\/]/).pop();
    return `${API_BASE_URL}/uploads/${fileName}`;
  }, [document]);

  if (!fileUrl || failed) {
    return (
      <section className="card pdf-preview-card">
        <div className="section-header">
          <h3>Document preview</h3>
          <span>Extracted text</span>
        </div>
        <div className="preview-fallback">
          <FileText size={24} />
          <pre>{document?.extracted_text || "No preview is available."}</pre>
        </div>
      </section>
    );
  }

  return (
    <section className="card pdf-preview-card">
      <div className="section-header">
        <h3>PDF preview</h3>
        <span>{pageCount ? `${pageNumber} / ${pageCount} pages` : "Loading"}</span>
      </div>

      <div className="pdf-stage">
        <Document
          file={fileUrl}
          onLoadSuccess={({ numPages }) => {
            setPageCount(numPages);
            setPageNumber(1);
          }}
          onLoadError={() => setFailed(true)}
        >
          <Page pageNumber={pageNumber} width={520} />
        </Document>
      </div>

      <div className="pdf-controls">
        <button
          className="secondary-button"
          disabled={pageNumber <= 1}
          onClick={() => setPageNumber(pageNumber - 1)}
        >
          <ChevronLeft size={16} />
          Previous
        </button>
        <button
          className="secondary-button"
          disabled={!pageCount || pageNumber >= pageCount}
          onClick={() => setPageNumber(pageNumber + 1)}
        >
          Next
          <ChevronRight size={16} />
        </button>
      </div>
    </section>
  );
}
