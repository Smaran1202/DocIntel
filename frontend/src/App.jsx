import { useEffect, useMemo, useState } from "react";
import AuthPage from "./components/AuthPage";
import Dashboard from "./components/Dashboard";
import DocumentDetails from "./components/DocumentDetails";
import DocumentTable from "./components/DocumentTable";
import FloatingChat from "./components/FloatingChat";
import Header from "./components/Header";
import SemanticSearch from "./components/SemanticSearch";
import SettingsPage from "./components/SettingsPage";
import Sidebar from "./components/Sidebar";
import UploadModal from "./components/UploadModal";
import {
  askDocumentQuestion,
  clearSession,
  deleteDocument,
  getDocumentById,
  getDocuments,
  getCurrentUser,
  getStoredUser,
  getToken,
  loginUser,
  registerUser,
  runDocumentAnalysis,
  saveSession,
  searchDocuments,
  updateProfile,
  uploadAndSummarize,
} from "./services/api";

export default function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [documents, setDocuments] = useState([]);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [documentLoading, setDocumentLoading] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [appError, setAppError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [chatMessages, setChatMessages] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [user, setUser] = useState(getStoredUser());
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const pageTitle = useMemo(() => {
    const names = {
      dashboard: "Dashboard",
      documents: "Documents",
      workspace: "AI Workspace",
      search: "Semantic Search",
      settings: "Settings",
    };

    return names[activePage] || "Dashboard";
  }, [activePage]);

  useEffect(() => {
    loadSession();
  }, []);

  useEffect(() => {
    function handleInvalidSession() {
      clearSession();
      setUser(null);
      setDocuments([]);
      setSelectedDocument(null);
      setChatMessages([]);
      setAppError("Your session expired. Please login again.");
    }

    window.addEventListener("auth:logout", handleInvalidSession);

    return () => {
      window.removeEventListener("auth:logout", handleInvalidSession);
    };
  }, []);

  async function loadSession() {
    if (!getToken()) {
      setUser(null);
      return;
    }

    try {
      const currentUser = await getCurrentUser();
      setUser(currentUser);
      await refreshDocuments();
    } catch {
      clearSession();
      setUser(null);
    }
  }

  async function handleLogin(data) {
    setAuthLoading(true);
    setAuthError("");

    try {
      const result = await loginUser(data);
      saveSession(result.access_token, result.user);
      setUser(result.user);
      await refreshDocuments();
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleRegister(data) {
    setAuthLoading(true);
    setAuthError("");

    try {
      const result = await registerUser(data);
      saveSession(result.access_token, result.user);
      setUser(result.user);
      await refreshDocuments();
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    clearSession();
    setUser(null);
    setDocuments([]);
    setSelectedDocument(null);
    setChatMessages([]);
    setAppError("");
    setSuccessMessage("");
  }

  async function refreshDocuments() {
    setDocumentsLoading(true);
    setAppError("");
    setSuccessMessage("");

    try {
      const data = await getDocuments();
      setDocuments(data);

      if (!selectedDocument && data.length > 0) {
        await openDocument(data[0].id, false);
      }
    } catch (error) {
      setAppError(`${error.message}. Check that FastAPI is running on port 8000.`);
    } finally {
      setDocumentsLoading(false);
    }
  }

  async function openDocument(id, switchPage = true) {
    setDocumentLoading(true);
    setAppError("");
    setSuccessMessage("");

    try {
      const document = await getDocumentById(id);
      setSelectedDocument(document);

      if (switchPage) {
        setActivePage("documents");
      }
    } catch (error) {
      setAppError(error.message);
    } finally {
      setDocumentLoading(false);
    }
  }

  async function submitUpload(file) {
    setUploadLoading(true);
    setUploadError("");

    try {
      const result = await uploadAndSummarize(file);
      setUploadOpen(false);
      await refreshDocuments();

      if (result.document_id) {
        await openDocument(result.document_id);
      }
    } catch (error) {
      setUploadError(error.message);
    } finally {
      setUploadLoading(false);
    }
  }

  async function sendChatQuestion(question) {
    if (!selectedDocument) {
      setChatError("Select a document to start chatting.");
      return;
    }

    setChatError("");
    setChatLoading(true);
    setChatMessages((items) => [...items, { role: "user", text: question }]);

    try {
      const result = await askDocumentQuestion(selectedDocument.id, question);
      setChatMessages((items) => [
        ...items,
        {
          role: "assistant",
          text: result.answer,
          context: result.relevant_context || [],
        },
      ]);
    } catch (error) {
      setChatError(error.message);
    } finally {
      setChatLoading(false);
    }
  }

  async function analyzeSelectedDocument() {
    if (!selectedDocument) {
      setAppError("Select a document before running analysis.");
      return;
    }

    setAnalysisLoading(true);
    setAppError("");
    setSuccessMessage("");

    try {
      await runDocumentAnalysis(selectedDocument.id);
      await openDocument(selectedDocument.id, false);
      setSuccessMessage("Structured analysis saved.");
    } catch (error) {
      setAppError(error.message);
    } finally {
      setAnalysisLoading(false);
    }
  }

  async function removeDocument(id) {
    const confirmed = window.confirm("Are you sure you want to delete this document?");

    if (!confirmed) return;

    setAppError("");
    setSuccessMessage("");

    try {
      await deleteDocument(id);
      const data = await getDocuments();
      setDocuments(data);

      if (selectedDocument?.id === id) {
        setSelectedDocument(null);
        setChatMessages([]);
        setChatError("");
      }

      setSuccessMessage("Document deleted successfully.");
    } catch (error) {
      setAppError(error.message);
    }
  }

  async function updateUserProfile(data) {
    const updatedUser = await updateProfile(data);
    saveSession(getToken(), updatedUser);
    setUser(updatedUser);
    return updatedUser;
  }

  return (
    !user ? (
      <AuthPage
        onLogin={handleLogin}
        onRegister={handleRegister}
        loading={authLoading}
        error={authError}
      />
    ) : (
    <div className="app-layout">
      <Sidebar activePage={activePage} setActivePage={setActivePage} user={user} />

      <main className="main-panel">
        <Header
          title={pageTitle}
          subtitle="Multi-Cloud AI Document Intelligence Platform"
          onRefresh={refreshDocuments}
          onUpload={() => setUploadOpen(true)}
          onLogout={handleLogout}
          user={user}
          loading={documentsLoading}
        />

        {activePage === "dashboard" && (
          <Dashboard
            documents={documents}
            onOpenUpload={() => setUploadOpen(true)}
            onOpenDocument={openDocument}
            onDeleteDocument={removeDocument}
            loading={documentsLoading}
            error={appError}
          />
        )}

        {activePage === "documents" && (
          <div className="documents-layout">
            {successMessage && <div className="success-banner">{successMessage}</div>}
            <DocumentTable
              documents={documents}
              onOpenDocument={openDocument}
              onDeleteDocument={removeDocument}
              emptyText="No documents found. Upload a document from the dashboard."
            />
            <DocumentDetails
              document={selectedDocument}
              loading={documentLoading}
              error={appError}
              onAnalyze={analyzeSelectedDocument}
              analysisLoading={analysisLoading}
            />
          </div>
        )}

        {activePage === "workspace" && (
          <DocumentDetails
            document={selectedDocument}
            loading={documentLoading}
            error={appError || (!selectedDocument ? "No selected document." : "")}
            onAnalyze={analyzeSelectedDocument}
            analysisLoading={analysisLoading}
          />
        )}

        {activePage === "search" && (
          <SemanticSearch
            onSearch={searchDocuments}
            onOpenDocument={openDocument}
          />
        )}

        {activePage === "settings" && (
          <SettingsPage
            user={user}
            onLogout={handleLogout}
            onUpdateProfile={updateUserProfile}
          />
        )}
      </main>

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSubmit={submitUpload}
        loading={uploadLoading}
        error={uploadError}
      />

      <FloatingChat
        selectedDocument={selectedDocument}
        messages={chatMessages}
        loading={chatLoading}
        error={chatError}
        onSend={sendChatQuestion}
      />
    </div>
    )
  );
}
