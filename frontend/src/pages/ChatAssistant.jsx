import { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import API from "../utils/api";
import {
  Send,
  MessageSquare,
  Loader,
  Sparkles,
  User,
  Mic,
  MicOff,
  Volume2,
  Wand2,
  ExternalLink,
  BookOpen
} from "lucide-react";

const renderMarkdown = (text) => {
  if (!text) return "";
  return text
    .replace(/^### (.*$)/gim, '<h4 style="font-size:15px;font-weight:700;margin:10px 0 4px;color:var(--primary);">$1</h4>')
    .replace(/^## (.*$)/gim, '<h3 style="font-size:16px;font-weight:700;margin:12px 0 6px;">$1</h3>')
    .replace(/^# (.*$)/gim, '<h2 style="font-size:17px;font-weight:700;margin:14px 0 8px;">$1</h2>')
    .replace(/^\s*[-*]\s+(.*)$/gim, '<div style="margin-left:8px;padding:2px 0;">• $1</div>')
    .replace(/^\s*(\d+)\.\s+(.*)$/gim, '<div style="margin-left:8px;padding:2px 0;"><strong>$1.</strong> $2</div>')
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
};

const ChatAssistant = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate("/login");
    }
  }, [user, navigate]);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetchingHistory, setFetchingHistory] = useState(true);
  const [trips, setTrips] = useState([]);
  const [selectedTripId, setSelectedTripId] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  const selectedTrip = trips.find((t) => String(t._id) === String(selectedTripId)) || null;

  const travelSuggestions = selectedTrip
    ? [
        "Swap Day 1 evening for a local street food walk",
        "Change Day 2 afternoon to a scenic waterfall trek",
        "Add a heritage temple tour on Day 2 morning",
        "Update Day 1 afternoon to a budget-friendly park walk"
      ]
    : [
        "Is Goa good in July?",
        "Best places to visit in Hampi?",
        "What should I pack for Coorg?",
        "Namma Metro and transit tips in Bengaluru"
      ];

  const fetchChatHistory = async () => {
    try {
      const response = await API.get("/ai/chat");
      const historicalBubbles = [];
      response.data.forEach((log) => {
        historicalBubbles.push({ sender: "user", text: log.question });
        historicalBubbles.push({
          sender: "ai",
          text: log.answer,
          ragSources: log.ragSources || []
        });
      });
      setMessages(historicalBubbles);
    } catch (err) {
      console.error("Could not fetch chat logs:", err);
    } finally {
      setFetchingHistory(false);
    }
  };

  const fetchUserTrips = async () => {
    try {
      const res = await API.get("/trips");
      if (Array.isArray(res.data)) {
        setTrips(res.data);
      }
    } catch (err) {
      console.warn("Could not fetch trips for Chat-to-Edit:", err.message);
    }
  };

  useEffect(() => {
    if (user) {
      Promise.resolve().then(() => {
        fetchChatHistory();
        fetchUserTrips();
      });
    }
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup errors
        }
      }
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [user]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const toggleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceNote("Voice input is not supported in this browser. Try Chrome or Edge.");
      setTimeout(() => setVoiceNote(""), 4000);
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setVoiceNote("Listening... speak your travel query or itinerary edit.");
    };

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
      setVoiceNote("");
    };

    recognition.onerror = () => {
      setIsListening(false);
      setVoiceNote("Could not capture voice audio. Check microphone permissions.");
      setTimeout(() => setVoiceNote(""), 3500);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const speakText = (rawText) => {
    if (!window.speechSynthesis || !rawText) return;
    window.speechSynthesis.cancel();
    const cleanText = rawText.replace(/[#*_`>-]/g, " ").replace(/\s+/g, " ").trim();
    const utterance = new SpeechSynthesisUtterance(cleanText.slice(0, 800));
    utterance.lang = "en-IN";
    utterance.rate = 1.02;
    window.speechSynthesis.speak(utterance);
  };

  const handleSend = async (textToSend) => {
    const query = (textToSend || input).trim();
    if (!query) return;

    if (!textToSend) setInput("");

    setMessages((prev) => [...prev, { sender: "user", text: query }]);
    setLoading(true);

    try {
      if (selectedTrip) {
        // Chat-to-Edit mode: modify the selected trip directly
        const response = await API.post(`/trips/${selectedTrip._id}/ai-edit`, {
          instruction: query
        });
        const updatedTrip = response.data;
        setTrips((prev) =>
          prev.map((t) => (String(t._id) === String(updatedTrip._id) ? updatedTrip : t))
        );
        setMessages((prev) => [
          ...prev,
          {
            sender: "ai",
            text: `### ✨ Itinerary Updated (${selectedTrip.destination})\n**Change Applied:** ${updatedTrip.changeSummary || "Schedule updated successfully."}`,
            updatedTripId: updatedTrip._id,
            ragSources: updatedTrip.itinerary?.ragSources || []
          }
        ]);
      } else {
        const response = await API.post("/ai/chat", { question: query });
        setMessages((prev) => [
          ...prev,
          {
            sender: "ai",
            text: response.data.answer,
            ragSources: response.data.ragSources || []
          }
        ]);
      }
    } catch (err) {
      console.error("Error sending chat query:", err);
      setMessages((prev) => [
        ...prev,
        {
          sender: "ai",
          text:
            err.response?.data?.message ||
            "⚠️ Failed to reach travel coordinator. Please check your network connection."
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard-container" style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 120px)", paddingBottom: "20px" }}>
      <div className="glow-orb orb-1"></div>
      <div className="glow-orb orb-2"></div>

      <header className="dashboard-header animate-slide-up" style={{ marginBottom: "16px", flexShrink: 0, flexWrap: "wrap", gap: "12px" }}>
        <div className="header-info">
          <h1 style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <img src="/karnataka_tourism_logo.png" alt="Pravasi Logo" className="logo-img-sm" />
            <span>Pravasi AI Travel Assistant</span>
          </h1>
          <p>Ask RAG-grounded travel questions, use voice queries, or select a trip for live Chat-to-Edit updates.</p>
        </div>

        {/* Mode / Trip Selector for Chat-to-Edit */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Wand2 size={16} style={{ color: selectedTrip ? "var(--accent)" : "var(--primary)" }} />
          <select
            value={selectedTripId}
            onChange={(e) => setSelectedTripId(e.target.value)}
            style={{
              background: "rgba(16, 20, 39, 0.8)",
              border: selectedTrip ? "1px solid var(--accent)" : "1px solid var(--border-glow)",
              padding: "10px 14px",
              borderRadius: "10px",
              color: "var(--text-primary)",
              fontSize: "13px",
              cursor: "pointer"
            }}
          >
            <option value="">💬 General Travel Q&A (RAG Chat)</option>
            {trips.map((t) => (
              <option key={t._id} value={t._id}>
                ✨ Chat-to-Edit: {t.destination} ({t.days} Days)
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Main Chat Box Wrapper */}
      <div className="feature-card" style={{
        flexGrow: 1,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        border: "1px solid var(--border-glow)",
        borderRadius: "20px",
        background: "var(--bg-card)",
        padding: "0"
      }}>
        {selectedTrip && (
          <div style={{
            padding: "10px 20px",
            background: "rgba(245, 158, 11, 0.1)",
            borderBottom: "1px solid rgba(245, 158, 11, 0.25)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "8px",
            fontSize: "12.5px"
          }}>
            <span>
              ✨ <strong>Chat-to-Edit Active:</strong> Modifying{" "}
              <strong>{selectedTrip.itinerary?.tripTitle || selectedTrip.destination}</strong> — try{" "}
              <em>"Swap Day 2 afternoon for a waterfall trek"</em>
            </span>
            <Link to={`/trip/${selectedTrip._id}`} style={{ color: "var(--accent)", fontWeight: "700", textDecoration: "none" }}>
              Open Trip Workspace →
            </Link>
          </div>
        )}

        {/* Messages Body */}
        <div style={{
          flexGrow: 1,
          overflowY: "auto",
          padding: "24px",
          display: "flex",
          flexDirection: "column",
          gap: "18px"
        }}>
          {fetchingHistory ? (
            <div style={{ textAlign: "center", margin: "auto", color: "var(--text-secondary)" }}>
              <Loader className="animate-spin" size={32} style={{ color: "var(--primary)", margin: "0 auto 10px" }} />
              <span>Restoring your travel discussion...</span>
            </div>
          ) : messages.length === 0 ? (
            <div style={{ textAlign: "center", margin: "auto", maxWidth: "460px" }}>
              <MessageSquare size={48} style={{ color: "var(--primary)", opacity: 0.7, marginBottom: "16px" }} />
              <h3 style={{ fontSize: "18px", fontWeight: "700" }}>Start a Conversation</h3>
              <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: "6px" }}>
                Type or speak a travel question below, or pick a saved trip above to edit its itinerary conversationally.
              </p>
            </div>
          ) : (
            messages.map((msg, index) => {
              const isUser = msg.sender === "user";
              return (
                <div
                  key={index}
                  style={{
                    display: "flex",
                    gap: "12px",
                    maxWidth: "78%",
                    alignSelf: isUser ? "flex-end" : "flex-start",
                    flexDirection: isUser ? "row-reverse" : "row"
                  }}
                  className="animate-scale-in"
                >
                  <div style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: isUser ? "linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%)" : "rgba(255, 255, 255, 0.05)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                    flexShrink: 0
                  }}>
                    {isUser ? <User size={16} /> : <img src="/karnataka_tourism_logo.png" alt="Pravasi AI Avatar" className="logo-avatar" />}
                  </div>

                  <div style={{
                    background: isUser ? "rgba(99, 102, 241, 0.12)" : "rgba(16, 20, 39, 0.75)",
                    border: isUser ? "1px solid rgba(99, 102, 241, 0.3)" : "1px solid var(--border-glow)",
                    borderRadius: isUser ? "18px 4px 18px 18px" : "4px 18px 18px 18px",
                    padding: "14px 20px",
                    fontSize: "14px",
                    lineHeight: "1.6",
                    color: "var(--text-primary)"
                  }}>
                    <div dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.text) }} />

                    {!isUser && (
                      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px", marginTop: "10px", paddingTop: "8px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                        <button
                          type="button"
                          onClick={() => speakText(msg.text)}
                          className="btn btn-outline btn-sm"
                          style={{ padding: "3px 10px", fontSize: "11px", borderRadius: "999px", display: "inline-flex", alignItems: "center", gap: "4px" }}
                          title="Read aloud"
                        >
                          <Volume2 size={12} />
                          <span>Listen</span>
                        </button>

                        {msg.updatedTripId && (
                          <Link
                            to={`/trip/${msg.updatedTripId}`}
                            className="btn btn-primary btn-sm"
                            style={{ padding: "3px 10px", fontSize: "11px", borderRadius: "999px", display: "inline-flex", alignItems: "center", gap: "4px" }}
                          >
                            <span>View Updated Trip</span>
                            <ExternalLink size={11} />
                          </Link>
                        )}

                        {Array.isArray(msg.ragSources) && msg.ragSources.length > 0 && (
                          <span style={{ fontSize: "10.5px", color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                            <BookOpen size={11} style={{ color: "var(--primary)" }} />
                            <span>Grounded: {msg.ragSources.map((s) => s.title).slice(0, 2).join(" • ")}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {loading && (
            <div style={{ display: "flex", gap: "12px", alignSelf: "flex-start" }}>
              <div style={{
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "rgba(255, 255, 255, 0.05)",
                border: "1px solid rgba(255, 255, 255, 0.08)"
              }}>
                <Loader className="animate-spin" size={16} style={{ color: "var(--primary)" }} />
              </div>
              <div style={{
                background: "rgba(16, 20, 39, 0.75)",
                border: "1px solid var(--border-glow)",
                borderRadius: "4px 18px 18px 18px",
                padding: "12px 18px",
                fontSize: "14px",
                color: "var(--text-secondary)",
                fontStyle: "italic"
              }}>
                {selectedTrip
                  ? "Pravasi AI is updating your itinerary..."
                  : "Karnataka Tourism AI is formulating RAG-grounded recommendations..."}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggestion Chips */}
        {!fetchingHistory && (
          <div style={{
            padding: "8px 24px 12px",
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
            flexShrink: 0
          }}>
            {travelSuggestions.map((sug, idx) => (
              <button
                key={idx}
                onClick={() => handleSend(sug)}
                disabled={loading}
                className="tag-btn"
                style={{ fontSize: "11px", padding: "6px 12px" }}
              >
                <Sparkles size={11} className="tag-sparkle" />
                <span>{sug}</span>
              </button>
            ))}
          </div>
        )}

        {voiceNote && (
          <div style={{ padding: "0 24px 8px", fontSize: "12px", color: isListening ? "var(--accent)" : "var(--text-secondary)" }}>
            🎙️ {voiceNote}
          </div>
        )}

        {/* Footer Input Area */}
        <div style={{
          borderTop: "1px solid rgba(255, 255, 255, 0.05)",
          padding: "16px 24px",
          display: "flex",
          gap: "12px",
          alignItems: "center",
          background: "rgba(0, 0, 0, 0.15)",
          flexShrink: 0
        }}>
          <button
            type="button"
            onClick={toggleVoiceInput}
            disabled={loading}
            className={`btn ${isListening ? "btn-primary" : "btn-outline"}`}
            style={{
              borderRadius: "10px",
              padding: "10px",
              width: "45px",
              height: "45px",
              borderColor: isListening ? "var(--accent)" : "rgba(255, 255, 255, 0.12)"
            }}
            title={isListening ? "Stop voice input" : "Speak travel query"}
          >
            {isListening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>

          <input
            type="text"
            placeholder={
              selectedTrip
                ? `Tell AI how to edit your ${selectedTrip.destination} trip...`
                : "Type or speak your travel inquiry..."
            }
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            disabled={loading}
            style={{
              flexGrow: 1,
              background: "rgba(0, 0, 0, 0.2)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              padding: "12px 16px",
              borderRadius: "10px",
              color: "var(--text-primary)",
              fontSize: "14px"
            }}
          />
          <button
            onClick={() => handleSend()}
            disabled={loading || !input.trim()}
            className="btn btn-primary"
            style={{ borderRadius: "10px", padding: "12px", width: "45px", height: "45px" }}
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatAssistant;
