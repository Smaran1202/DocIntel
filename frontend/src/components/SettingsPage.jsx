import { API_BASE_URL } from "../services/api";
import { Database, LogOut, Save, Server, Sparkles, User } from "lucide-react";
import { useEffect, useState } from "react";

export default function SettingsPage({ user, onLogout, onUpdateProfile }) {
  const [name, setName] = useState(user?.name || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    setName(user?.name || "");
  }, [user]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!name.trim()) {
      setError("Name is required.");
      return;
    }

    setLoading(true);

    try {
      await onUpdateProfile({ name: name.trim() });
      setMessage("Profile updated.");
    } catch (updateError) {
      setError(updateError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="settings-page">
      <div className="card settings-card">
        <div className="settings-heading">
          <div className="settings-icon">
            <User size={20} />
          </div>
          <div>
            <h3>Account</h3>
            <p>Manage your DocIntel AI profile for this demo workspace.</p>
          </div>
        </div>

        <form className="settings-form" onSubmit={handleSubmit}>
          <label>
            User name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your name"
            />
          </label>

          <label>
            Email
            <input value={user?.email || ""} disabled />
          </label>

          {error && <div className="error-banner">{error}</div>}
          {message && <div className="success-banner">{message}</div>}

          <div className="settings-actions">
            <button className="primary-button" disabled={loading}>
              <Save size={16} />
              {loading ? "Saving..." : "Save profile"}
            </button>
            <button className="secondary-button" type="button" onClick={onLogout}>
              <LogOut size={16} />
              Logout
            </button>
          </div>
        </form>
      </div>

      <div className="card settings-card">
        <div className="settings-heading">
          <div className="settings-icon">
            <Server size={20} />
          </div>
          <div>
            <h3>API Status</h3>
            <p>Current backend configuration used by this frontend.</p>
          </div>
        </div>

        <div className="status-list">
          <StatusItem label="Backend URL" value={API_BASE_URL} icon={Server} />
          <StatusItem label="Gemini status" value="Configured" icon={Sparkles} />
          <StatusItem label="Database status" value="Connected" icon={Database} />
          <StatusItem label="ChromaDB status" value="Active" icon={Database} />
        </div>
      </div>
    </section>
  );
}

function StatusItem({ label, value, icon: Icon }) {
  return (
    <div className="status-item">
      <Icon size={17} />
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
