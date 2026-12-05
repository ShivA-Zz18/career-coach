import { useState, useRef, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquare,
  X,
  Send,
  Trash2,
  Sparkles,
  Bot,
  RotateCcw,
} from "lucide-react";
import { sendMentorChat } from "../services/api.js";
import { useCandidate } from "../context/CandidateContext.jsx";

const QUICK_PROMPTS = [
  "How do I close my top skill gap?",
  "Explain my weak quiz topics",
  "What should I learn this week?",
  "How do I raise my job match %?",
];

function renderInlineFormatting(text) {
  const tokens = String(text || "").split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-black/40 border border-white/10 text-neon-cyan font-mono text-[12px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="text-white font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedMessage({ content }) {
  const segments = String(content || "").split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2 text-[13px] leading-relaxed text-white/85">
      {segments.map((segment, segIdx) => {
        if (segment.startsWith("```") && segment.endsWith("```")) {
          const codeBody = segment.replace(/^```[a-zA-Z]*\n?/, "").replace(/```$/, "");
          return (
            <pre
              key={segIdx}
              className="p-2.5 rounded-lg bg-black/60 border border-white/10 overflow-x-auto text-[11px] font-mono text-[#39ff14]"
            >
              <code>{codeBody.trim()}</code>
            </pre>
          );
        }

        const lines = segment.split("\n").filter((l) => l.trim().length > 0);
        return lines.map((line, lineIdx) => {
          const trimmed = line.trim();
          if (trimmed.startsWith("### ") || trimmed.startsWith("## ")) {
            return (
              <p
                key={`${segIdx}-${lineIdx}`}
                className="text-xs font-extrabold uppercase tracking-wider text-neon-cyan pt-1"
              >
                {trimmed.replace(/^#{2,3}\s+/, "")}
              </p>
            );
          }
          if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
            return (
              <p key={`${segIdx}-${lineIdx}`} className="pl-2 flex gap-1.5">
                <span className="text-neon-cyan shrink-0">•</span>
                <span>{renderInlineFormatting(trimmed.replace(/^([-*]|\d+\.)\s+/, ""))}</span>
              </p>
            );
          }
          return <p key={`${segIdx}-${lineIdx}`}>{renderInlineFormatting(trimmed)}</p>;
        });
      })}
    </div>
  );
}

export default function StudentChatbot() {
  const location = useLocation();
  const { candidateId, candidate, diagnosticResult, roadmap, progression } = useCandidate();

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [lastFailedPrompt, setLastFailedPrompt] = useState("");

  const scrollRef = useRef(null);
  const controllerRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping, isOpen]);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  const buildLightweightContext = () => {
    const pageLabel =
      location.pathname === "/diagnostic"
        ? "Diagnostic Quiz"
        : location.pathname === "/dashboard" || location.pathname === "/roadmap"
        ? "Roadmap & Courses"
        : location.pathname === "/jobs"
        ? "Job Portal"
        : "Resume Onboarding";

    return {
      name: candidate?.name || "Student",
      targetRole: candidate?.targetRole || "Software Developer",
      domain: candidate?.domain || "Software Engineering",
      experienceLevel: candidate?.experienceLevel || "Fresher / Student",
      detectedSkills: candidate?.detectedSkills || candidate?.claimedSkills || [],
      verifiedSkills: diagnosticResult?.verifiedSkills || candidate?.verifiedSkills || [],
      needsRevisionSkills:
        diagnosticResult?.needsRevisionSkills || candidate?.needsRevisionSkills || [],
      skillGaps: [
        ...(candidate?.missingSkills || []),
        ...(candidate?.needsRevisionSkills || []),
      ],
      quizScore: progression?.latestScore,
      progressionState: progression?.state,
      currentPage: pageLabel,
      roadmapWeeks: Array.isArray(roadmap) ? roadmap.slice(0, 4) : [],
    };
  };

  const submitQuery = async (promptText) => {
    const trimmed = String(promptText || "").trim();
    if (!trimmed || isTyping) return;

    const userTurn = { role: "user", content: trimmed, ts: Date.now() };
    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    setInput("");
    setErrorMsg("");
    setLastFailedPrompt("");
    setIsTyping(true);

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    try {
      const res = await sendMentorChat(
        {
          candidateId: candidateId || undefined,
          message: trimmed,
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          clientContext: buildLightweightContext(),
        },
        { signal: controller.signal }
      );

      const replyText = res.data?.reply || "I couldn't formulate an answer right now. Please try again.";
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: replyText, source: res.data?.source, ts: Date.now() },
      ]);
    } catch (err) {
      const timedOut = err?.name === "CanceledError" || err?.code === "ERR_CANCELED";
      setErrorMsg(
        timedOut
          ? "Mentor response timed out. Click Retry to resend."
          : err.response?.data?.error || "Could not reach AI Mentor right now."
      );
      setLastFailedPrompt(trimmed);
    } finally {
      clearTimeout(timeoutId);
      setIsTyping(false);
    }
  };

  const handleClearChat = () => {
    controllerRef.current?.abort();
    setMessages([]);
    setErrorMsg("");
    setLastFailedPrompt("");
    setIsTyping(false);
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end pointer-events-none">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.22 }}
            className="pointer-events-auto mb-3 w-[min(92vw,390px)] h-[min(74vh,520px)] rounded-2xl border border-neon-cyan/30 bg-[#070d1f]/95 backdrop-blur-2xl shadow-[0_20px_60px_rgba(0,0,0,0.75),0_0_30px_rgba(0,242,254,0.12)] flex flex-col overflow-hidden"
            data-testid="student-chatbot-drawer"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-white/10 bg-gradient-to-r from-neon-cyan/10 via-purple-500/10 to-transparent flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-neon-cyan/15 border border-neon-cyan/30 flex items-center justify-center shrink-0">
                  <Bot size={16} className="text-neon-cyan" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold font-display text-white truncate">
                    Student AI Mentor
                  </p>
                  <p className="text-[10px] text-neon-cyan/80 truncate">
                    {candidate?.targetRole
                      ? `Context: ${candidate.targetRole}`
                      : "Context-aware placement coach"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearChat}
                    title="Clear chat"
                    className="p-1.5 rounded-lg text-white/55 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  title="Minimize mentor"
                  className="p-1.5 rounded-lg text-white/55 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl glass-subtle border border-white/10 text-xs text-white/75 leading-relaxed">
                    <div className="flex items-center gap-1.5 text-neon-cyan font-bold mb-1">
                      <Sparkles size={13} />
                      Session Context Active
                    </div>
                    {candidate
                      ? `I'm synced with your ${candidate.targetRole} profile (${
                          (candidate.missingSkills || []).length +
                          (candidate.needsRevisionSkills || []).length
                        } tracked skill gaps${
                          progression?.latestScore !== null
                            ? `, quiz score ${progression.latestScore}%`
                            : ""
                        }). Ask anything!`
                      : "Upload your resume or ask a placement preparation question below."}
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-white/45">
                      Suggested Prompts
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_PROMPTS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => submitQuery(chip)}
                          className="text-left text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-neon-cyan/10 border border-neon-cyan/20 text-neon-cyan hover:bg-neon-cyan/20 transition-colors"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((msg, i) => (
                  <div
                    key={`${msg.ts}-${i}`}
                    className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 ${
                        msg.role === "user"
                          ? "bg-gradient-to-r from-neon-cyan/20 to-purple-500/20 border border-neon-cyan/30 text-white text-[13px]"
                          : "glass-subtle border border-white/10"
                      }`}
                    >
                      {msg.role === "user" ? (
                        <p className="leading-snug">{msg.content}</p>
                      ) : (
                        <FormattedMessage content={msg.content} />
                      )}
                    </div>
                  </div>
                ))
              )}

              {isTyping && (
                <div className="flex justify-start">
                  <div className="glass-subtle border border-white/10 rounded-2xl px-4 py-2.5 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-neon-cyan animate-bounce" />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-neon-cyan animate-bounce"
                      style={{ animationDelay: "0.15s" }}
                    />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-neon-cyan animate-bounce"
                      style={{ animationDelay: "0.3s" }}
                    />
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-300 flex items-center justify-between gap-2">
                  <span>{errorMsg}</span>
                  {lastFailedPrompt && (
                    <button
                      type="button"
                      onClick={() => submitQuery(lastFailedPrompt)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-500/20 hover:bg-red-500/30 text-white font-bold shrink-0"
                    >
                      <RotateCcw size={11} /> Retry
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitQuery(input);
              }}
              className="p-3 border-t border-white/10 bg-black/30 flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about your gaps, quiz, or roadmap..."
                className="!py-2 !px-3 !text-xs flex-1 !bg-white/[0.04]"
                maxLength={800}
              />
              <button
                type="submit"
                disabled={!input.trim() || isTyping}
                title="Send message"
                className="btn-primary !px-3 !py-2 shrink-0"
              >
                <Send size={14} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Non-intrusive Toggle Button */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen((prev) => !prev)}
        className="pointer-events-auto inline-flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-[#00d4ff] to-[#8b5cf6] text-[#04060c] font-black text-xs uppercase tracking-wider shadow-[0_0_25px_rgba(0,212,255,0.45)] border border-white/25"
        aria-label="Toggle Student AI Mentor"
      >
        {isOpen ? <X size={16} /> : <MessageSquare size={16} />}
        <span>{isOpen ? "Close Mentor" : "AI Mentor"}</span>
      </motion.button>
    </div>
  );
}
