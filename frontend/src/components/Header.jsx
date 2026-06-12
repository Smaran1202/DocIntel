import { RefreshCw, UploadCloud } from "lucide-react";

export default function Header({
  title,
  subtitle,
  onRefresh,
  onUpload,
  onLogout,
  user,
  loading,
}) {
  return (
    <header className="header">
      <div>
        <p>{subtitle}</p>
        <h2>{title}</h2>
      </div>
      <div className="header-actions">
        {user && (
          <div className="user-chip">
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </div>
        )}
        <button className="secondary-button" onClick={onRefresh} disabled={loading}>
          <RefreshCw size={16} />
          Refresh
        </button>
        <button className="primary-button" onClick={onUpload}>
          <UploadCloud size={16} />
          Upload
        </button>
        <button className="secondary-button" onClick={onLogout}>
          Logout
        </button>
      </div>
    </header>
  );
}
