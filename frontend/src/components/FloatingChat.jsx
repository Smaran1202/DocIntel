import { Bot, ChevronDown, ChevronRight, MessageSquare, Minus, Send } from "lucide-react";
import { useEffect, useState } from "react";

const suggestedQuestions = [
  "Summarize this document",
  "What are the critical risks?",
  "What recommendations do you have?",
  "Generate an executive summary",
];

const loadingSteps = [
  "Analyzing document...",
  "Retrieving context...",
  "Generating answer...",
];

export default function FloatingChat({
  selectedDocument,
  messages,
  loading,
  error,
  onSend,
}) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [loadingStep, setLoadingStep] = useState(0);

  useEffect(() => {
    if (!loading) {
      setLoadingStep(0);
      return;
    }

    const timer = window.setInterval(() => {
      setLoadingStep((step) => (step + 1) % loadingSteps.length);
    }, 1100);

    return () => window.clearInterval(timer);
  }, [loading]);

  if (!open) {
    return (
      <button className="chat-launcher" onClick={() => setOpen(true)}>
        <MessageSquare size={17} />
        AI Chat
      </button>
    );
  }

  function submit(event) {
    event.preventDefault();

    if (!question.trim()) return;

    onSend(question);
    setQuestion("");
  }

  return (
    <aside className="chat-drawer">
      <div className="chat-header">
        <div>
          <Bot size={18} />
          <div>
            <h3>AI Chat</h3>
            <p>
              {selectedDocument
                ? selectedDocument.file_name
                : "Select a document to start chatting."}
            </p>
          </div>
        </div>
        <button className="icon-button" onClick={() => setOpen(false)}>
          <Minus size={18} />
        </button>
      </div>

      <div className="chat-body">
        {!selectedDocument && (
          <div className="chat-empty">Select a document to start chatting.</div>
        )}

        {selectedDocument && messages.length === 0 && (
          <WelcomeState onSend={onSend} />
        )}

        {messages.map((message, index) => (
          <ChatMessage
            key={`${message.role}-${index}`}
            message={message}
            selectedDocument={selectedDocument}
          />
        ))}

        {loading && (
          <div className="chat-loading">
            <span>{loadingSteps[loadingStep]}</span>
            <div className="typing-dots">
              <i />
              <i />
              <i />
            </div>
          </div>
        )}
        {error && <div className="chat-error">{error}</div>}
      </div>

      <form className="chat-form" onSubmit={submit}>
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder={
            selectedDocument
              ? "Ask anything about this document"
              : "Select a document to start chatting"
          }
          disabled={!selectedDocument || loading}
        />
        <button
          className="send-button"
          disabled={!selectedDocument || loading || !question.trim()}
        >
          <Send size={16} />
        </button>
      </form>
    </aside>
  );
}

function WelcomeState({ onSend }) {
  return (
    <section className="chat-welcome">
      <div className="welcome-icon">AI</div>
      <h3>AI Document Assistant</h3>
      <p>Ask questions about:</p>
      <ul>
        <li>Risks and vulnerabilities</li>
        <li>Important dates</li>
        <li>Financial information</li>
        <li>Cloud infrastructure</li>
      </ul>
      <span>Suggested Questions</span>
      <div className="suggestion-chips">
        {suggestedQuestions.map((item) => (
          <button key={item} onClick={() => onSend(item)}>
            {item}
          </button>
        ))}
      </div>
    </section>
  );
}

function ChatMessage({ message, selectedDocument }) {
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const hasSources = message.role === "assistant" && message.context?.length > 0;

  return (
    <div className={`chat-bubble ${message.role}`}>
      <MarkdownText text={message.text} />

      {hasSources && (
        <div className="sources-panel">
          <button onClick={() => setSourcesOpen(!sourcesOpen)}>
            {sourcesOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            Sources Used
          </button>

          {sourcesOpen && (
            <div className="source-list">
              {message.context.map((item, index) => (
                <div className="source-card" key={index}>
                  <strong>{selectedDocument?.file_name || "Document source"}</strong>
                  <small>{item}</small>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MarkdownText({ text }) {
  const lines = String(text || "").split("\n");

  return (
    <div className="markdown-text">
      {lines.map((line, index) => {
        const trimmed = line.trim();

        if (!trimmed) {
          return <br key={index} />;
        }

        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          return <li key={index}>{cleanMarkdown(trimmed.slice(2))}</li>;
        }

        return <p key={index}>{cleanMarkdown(trimmed)}</p>;
      })}
    </div>
  );
}

function cleanMarkdown(text) {
  return text.replace(/\*\*/g, "").replace(/`/g, "");
}
