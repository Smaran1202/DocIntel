import {
  Bot,
  FileText,
  LayoutDashboard,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";

const items = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "documents", label: "Documents", icon: FileText },
  { id: "workspace", label: "AI Workspace", icon: Bot },
  { id: "search", label: "Semantic Search", icon: Search },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function Sidebar({ activePage, setActivePage, user }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">
          <Sparkles size={18} />
        </div>
        <div>
          <h1>DocIntel AI</h1>
          <p>Document Intelligence</p>
        </div>
      </div>

      <nav className="nav-list">
        {items.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              className={activePage === item.id ? "nav-button active" : "nav-button"}
              onClick={() => setActivePage(item.id)}
            >
              <Icon size={18} />
              <span>{item.label}</span>
              {item.soon && <small>Soon</small>}
            </button>
          );
        })}
      </nav>

      <div className="system-card">
        <span>Signed in as</span>
        <strong>{user?.name || "User"}</strong>
        <p>{user?.email}</p>
      </div>
    </aside>
  );
}
