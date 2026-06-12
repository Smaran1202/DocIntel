import { Search } from "lucide-react";
import { useState } from "react";

export default function SemanticSearch({ onSearch, onOpenDocument }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    if (!query.trim()) {
      setError("Enter a search query.");
      return;
    }

    setLoading(true);
    setError("");
    setSearched(true);

    try {
      const data = await onSearch(query.trim());
      setResults(data.results || []);
    } catch (searchError) {
      setResults([]);
      setError(searchError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="search-page">
      <div className="card search-panel">
        <div>
          <h3>Semantic Search</h3>
          <p>Search across your uploaded documents using document embeddings.</p>
        </div>

        <form className="search-form" onSubmit={handleSubmit}>
          <Search size={18} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search across your documents..."
          />
          <button className="primary-button" disabled={loading}>
            {loading ? "Searching..." : "Search"}
          </button>
        </form>

        {error && <div className="error-banner">{error}</div>}
      </div>

      <div className="search-results">
        {loading && <div className="card empty-state">Searching your documents...</div>}

        {!loading && searched && results.length === 0 && (
          <div className="card empty-state">
            No matching document sections found.
          </div>
        )}

        {!loading &&
          results.map((result) => (
            <article className="card search-result-card" key={`${result.document_id}-${result.snippet}`}>
              <div className="search-result-top">
                <div>
                  <h3>{result.filename}</h3>
                  <span>Relevance score: {formatScore(result.score)}</span>
                </div>
                <button
                  className="table-button"
                  onClick={() => onOpenDocument(result.document_id)}
                >
                  Open document
                </button>
              </div>
              <p>{result.snippet}</p>
            </article>
          ))}
      </div>
    </section>
  );
}

function formatScore(score) {
  if (score === undefined || score === null) {
    return "Not available";
  }

  return Number(score).toFixed(2);
}
