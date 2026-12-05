import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import {
  Upload,
  ScanLine,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Plus,
  X,
  GraduationCap,
  FolderGit2,
  Briefcase,
  Sparkles,
  Target,
  RotateCcw,
  FileText,
} from "lucide-react";
import { scanResumePdf, updateCandidateProfile } from "../services/api.js";
import { CAREER_DOMAINS as DOMAINS } from "../config/progression.js";
import { useCandidate } from "../context/CandidateContext.jsx";
import CoachStepper from "../components/CoachStepper.jsx";

const SCAN_PHRASES = [
  "Reading PDF resume layers... 🔍",
  "Extracting education, projects & experience... 📄",
  "Checking skills required for your target job... 🎯",
  "Preparing your 10-question diagnostic... 🧠",
];

function ScannerLoader({ status }) {
  const [idx, setIdx] = useState(0);
  const [show, setShow] = useState(true);
  const [laserY, setLaserY] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setShow(false);
      setTimeout(() => {
        setIdx((p) => (p + 1) % SCAN_PHRASES.length);
        setShow(true);
      }, 280);
    }, 2400);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let start = null;
    const DURATION = 2400;
    let raf;
    const step = (ts) => {
      if (!start) start = ts;
      const pct = ((ts - start) % DURATION) / DURATION;
      setLaserY(Math.round(pct * 100));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="flex flex-col items-center gap-10 py-12">
      <div className="relative">
        <div
          className="absolute -inset-4 rounded-3xl z-0"
          style={{
            background: "radial-gradient(ellipse, rgba(0,242,254,0.08) 0%, transparent 70%)",
          }}
        />
        <div
          className="relative w-48 h-64 rounded-2xl overflow-hidden z-[1]"
          style={{
            background: "rgba(255,255,255,0.04)",
            backdropFilter: "blur(20px)",
            border: "1px solid rgba(0,242,254,0.2)",
            boxShadow:
              "0 0 40px rgba(0,242,254,0.12), inset 0 1px 0 rgba(255,255,255,0.08)",
          }}
        >
          <div
            className="absolute top-0 right-0 w-7 h-7 z-[5]"
            style={{
              background: "#060c1a",
              borderLeft: "1px solid rgba(0,242,254,0.15)",
              borderBottom: "1px solid rgba(0,242,254,0.15)",
              clipPath: "polygon(100% 0, 0 0, 100% 100%)",
            }}
          />
          <div className="p-5 pt-6">
            <div
              className="animate-pulse h-3 w-28 rounded-lg mb-2"
              style={{ background: "rgba(0,242,254,0.22)" }}
            />
            <div
              className="animate-pulse h-2 w-20 rounded-lg mb-4"
              style={{ background: "rgba(255,255,255,0.07)", animationDelay: "0.15s" }}
            />
            {[100, 88, 95, 72, 90, 80].map((w, i) => (
              <div
                key={i}
                className="animate-pulse h-1.5 rounded-md mb-2"
                style={{
                  width: `${w}%`,
                  background: "rgba(255,255,255,0.07)",
                  animationDelay: `${i * 0.12}s`,
                }}
              />
            ))}
            <div className="my-3 h-[1px]" style={{ background: "rgba(0,242,254,0.12)" }} />
            <div className="flex items-center gap-2 mt-2">
              <div
                className="animate-pulse w-7 h-7 rounded-full"
                style={{
                  background: "rgba(0,242,254,0.1)",
                  border: "1px solid rgba(0,242,254,0.2)",
                }}
              />
              <div className="space-y-1">
                <div
                  className="animate-pulse h-1.5 w-14 rounded-md"
                  style={{ background: "rgba(255,255,255,0.08)" }}
                />
                <div
                  className="animate-pulse h-1.5 w-10 rounded-md"
                  style={{ background: "rgba(255,255,255,0.05)" }}
                />
              </div>
            </div>
          </div>

          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: `${laserY}%`,
              height: 2,
              pointerEvents: "none",
              zIndex: 10,
              background:
                "linear-gradient(90deg, transparent, #00f2fe, #4facfe, #00f2fe, transparent)",
              boxShadow: "0 0 12px 3px rgba(0,242,254,0.85), 0 0 30px rgba(0,242,254,0.4)",
              opacity: laserY < 5 || laserY > 95 ? 0 : 1,
              transition: "opacity 0.15s",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: `${laserY}%`,
              height: 48,
              pointerEvents: "none",
              zIndex: 9,
              background: "linear-gradient(to bottom, rgba(0,242,254,0.06), transparent)",
            }}
          />
          <div className="absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-neon-cyan/60" />
          <div className="absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-neon-cyan/60" />
        </div>

        <div className="absolute -bottom-7 left-0 right-0 text-center">
          <span className="animate-pulse text-[10px] font-bold tracking-[0.25em] uppercase text-neon-cyan/70">
            SCANNING RESUME
          </span>
        </div>
      </div>

      <div className="h-7 flex items-center overflow-hidden">
        <p
          className="text-neon-cyan text-sm font-medium tracking-wide text-center whitespace-nowrap transition-all duration-300"
          style={{
            opacity: show ? 1 : 0,
            transform: show ? "translateY(0)" : "translateY(10px)",
          }}
        >
          {status || SCAN_PHRASES[idx]}
        </p>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { candidate, diagnosticResult, setActiveCandidate, resetSession } = useCandidate();

  const [domain, setDomain] = useState(candidate?.domain || "Web Development");
  const [targetRole, setTargetRole] = useState(candidate?.targetRole || "Full Stack Developer");
  const [interests, setInterests] = useState(
    Array.isArray(candidate?.interests) ? candidate.interests.join(", ") : "Web Development, Cloud"
  );
  const [location, setLocation] = useState(candidate?.location || "Mangaluru, Karnataka");
  const [name, setName] = useState(candidate?.name || "");
  const [email, setEmail] = useState(candidate?.email || "");
  const [file, setFile] = useState(null);
  const [inputMode, setInputMode] = useState("upload");
  const [pastedResumeText, setPastedResumeText] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState("");
  const [error, setError] = useState("");
  const [newSkill, setNewSkill] = useState("");

  const fileRef = useRef(null);
  const headerRef = useRef(null);
  const verificationRef = useRef(null);

  useGSAP(
    () => {
      if (!headerRef.current) return;
      gsap.fromTo(
        headerRef.current,
        { opacity: 0, y: -24, filter: "blur(6px)" },
        { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.7, ease: "power3.out" }
      );
    },
    { scope: headerRef }
  );

  useGSAP(
    () => {
      if (!verificationRef.current || !candidate) return;
      gsap.fromTo(
        verificationRef.current.querySelectorAll(".verify-chip"),
        { opacity: 0, y: 12, scale: 0.94 },
        { opacity: 1, y: 0, scale: 1, duration: 0.35, stagger: 0.04, ease: "back.out(1.4)" }
      );
    },
    { scope: verificationRef, dependencies: [candidate?._id] }
  );

  const handleFile = (selected) => {
    if (!selected) return;
    if (!/\.(pdf|docx|txt|md)$/i.test(selected.name || "")) {
      setError("Please upload a .pdf, .docx, .txt, or .md resume file.");
      return;
    }
    setError("");
    setFile(selected);
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(e.type !== "dragleave");
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const handleScanSubmit = async (e) => {
    e.preventDefault();
    const cleanedPaste = pastedResumeText.trim();
    if (inputMode === "upload" && !file) {
      setError("Please select or drop your resume file (.pdf, .docx, .txt), or switch to Paste Resume Text.");
      return;
    }
    if (inputMode === "paste" && cleanedPaste.length < 20) {
      setError("Please paste at least 20 characters of resume text.");
      return;
    }
    if (!targetRole.trim()) {
      setError("Please enter your target role.");
      return;
    }

    setLoading(true);
    setError("");
    setLoadingStatus(inputMode === "upload" ? "Uploading and parsing resume..." : "Analyzing pasted resume text...");

    try {
      let payload;
      if (inputMode === "paste") {
        payload = {
          resumeText: cleanedPaste,
          targetRole: targetRole.trim(),
          domain,
          interests,
          location: location.trim() || "India",
          ...(name.trim() ? { name: name.trim() } : {}),
          ...(email.trim() ? { email: email.trim() } : {}),
        };
      } else {
        const formData = new FormData();
        formData.append("resume", file);
        formData.append("targetRole", targetRole.trim());
        formData.append("domain", domain);
        formData.append("interests", interests);
        formData.append("location", location.trim() || "India");
        if (name.trim()) formData.append("name", name.trim());
        if (email.trim()) formData.append("email", email.trim());
        payload = formData;
      }

      const res = await scanResumePdf(payload, (evt) => {
        if (evt.total && inputMode === "upload") {
          const pct = Math.round((evt.loaded * 100) / evt.total);
          setLoadingStatus(`Uploading resume: ${pct}%`);
        }
      });

      if (res.data?.success && res.data?.candidate) {
        setActiveCandidate({
          ...res.data.candidate,
          requiredSkillsAnalysis: res.data.requiredSkillsAnalysis || res.data.candidate.requiredSkillsAnalysis,
        });
      } else {
        setError(res.data?.error || "Resume scan failed.");
      }
    } catch (err) {
      setError(
        err.response?.data?.error ||
          "Could not reach backend server. Ensure Express API is running on port 5000."
      );
    } finally {
      setLoading(false);
      setLoadingStatus("");
    }
  };

  const handleRemoveSkill = async (skillToRemove) => {
    if (!candidate) return;
    const updatedSkills = (candidate.claimedSkills || []).filter((s) => s !== skillToRemove);
    setActiveCandidate({ ...candidate, claimedSkills: updatedSkills });
    try {
      await updateCandidateProfile(candidate._id, { claimedSkills: updatedSkills });
    } catch {
      // Optional Member 2 PATCH endpoint
    }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    const cleaned = newSkill.trim();
    if (!cleaned || !candidate) return;
    if ((candidate.claimedSkills || []).includes(cleaned)) {
      setNewSkill("");
      return;
    }
    const updatedSkills = [...(candidate.claimedSkills || []), cleaned];
    setActiveCandidate({ ...candidate, claimedSkills: updatedSkills });
    setNewSkill("");
    try {
      await updateCandidateProfile(candidate._id, { claimedSkills: updatedSkills });
    } catch {
      // Optional Member 2 PATCH endpoint
    }
  };

  const roleAnalysis = candidate?.requiredSkillsAnalysis || null;
  const activeStep = candidate ? 2 : 1;

  return (
    <div className="page-container max-w-6xl">
      {/* Header */}
      <div ref={headerRef} className="mb-6">
        <div className="inline-flex items-center gap-2 bg-gradient-to-r from-[#00d4ff]/10 to-[#39ff14]/10 border border-[#00d4ff]/20 text-[#00d4ff] text-[11px] font-black tracking-[0.2em] uppercase px-4 py-1.5 rounded-full mb-4">
          <Sparkles size={13} className="text-[#39ff14]" />
          Career Coach · 4-Step Guided Assessment &amp; Roadmap
        </div>

        <div className="flex items-center gap-3 mb-2">
          <div className="w-11 h-11 rounded-xl bg-neon-cyan/10 border border-neon-cyan/25 flex items-center justify-center shadow-[0_0_20px_hsl(186_100%_50%/0.18)]">
            <ScanLine size={22} className="text-neon-cyan" />
          </div>
          <h1 className="text-2xl md:text-4xl font-extrabold font-display tracking-tight text-gradient-animate">
            CareerBridge AI Coach
          </h1>
        </div>
        <p className="text-white/60 text-sm md:text-base max-w-3xl">
          Upload your resume → see what skills are required for your target job → take the 10-question resume-based diagnostic → get your 4-week learning roadmap.
        </p>
      </div>

      {/* Unified Stepper */}
      <CoachStepper
        activeStep={activeStep}
        hasCandidate={Boolean(candidate)}
        hasDiagnostic={Boolean(diagnosticResult)}
      />

      {/* Error Alert */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/25 flex gap-2.5 items-start text-sm text-red-300"
          >
            <AlertCircle size={17} className="shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Scanning Animation */}
      {loading && <ScannerLoader status={loadingStatus} />}

      {/* Step 1: Upload Form */}
      {!loading && !candidate && (
        <form onSubmit={handleScanSubmit} className="space-y-6">
          <div className="aurora-card grain-card p-6 md:p-7">
            <label className="mb-3">Step 1A · Select Target Domain &amp; Job Role</label>
            <div className="flex flex-wrap gap-2.5 mb-6">
              {DOMAINS.map((d) => (
                <motion.button
                  type="button"
                  key={d}
                  onClick={() => setDomain(d)}
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.95 }}
                  className={`px-4 py-2 rounded-xl text-xs md:text-sm font-bold border transition-all ${
                    domain === d
                      ? "bg-neon-cyan/15 text-neon-cyan border-neon-cyan/40 shadow-[0_0_20px_hsl(186_100%_50%/0.25)]"
                      : "glass-subtle text-white/60 border-white/10 hover:text-white hover:border-white/25"
                  }`}
                >
                  {d}
                </motion.button>
              ))}
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label>Target Job Role *</label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Full Stack Developer, Data Analyst"
                  required
                />
              </div>
              <div>
                <label>Preferred Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Mangaluru, Bengaluru, Remote"
                />
              </div>
              <div>
                <label>Interests (Comma-Separated)</label>
                <input
                  type="text"
                  value={interests}
                  onChange={(e) => setInterests(e.target.value)}
                  placeholder="e.g. React, Cloud, System Design"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label>Name (Optional)</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Auto-detected"
                  />
                </div>
                <div>
                  <label>Email (Optional)</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Auto-detected"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-6 items-stretch">
            <div className="md:col-span-2 flex flex-col gap-3">
              <div className="inline-flex self-start gap-1.5 glass-ultra p-1 rounded-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setInputMode("upload");
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    inputMode === "upload"
                      ? "bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/35"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  <Upload size={13} /> Upload File (.pdf / .docx / .txt)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setInputMode("paste");
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    inputMode === "paste"
                      ? "bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/35"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  <FileText size={13} /> Paste Resume Text
                </button>
              </div>

              {inputMode === "upload" ? (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex-1 p-8 rounded-2xl border-2 border-dashed transition-all duration-300 cursor-pointer relative overflow-hidden group ${
                    dragActive
                      ? "border-neon-cyan bg-neon-cyan/10 shadow-[0_0_30px_hsl(186_100%_50%/0.2)]"
                      : "border-white/15 bg-white/[0.02] hover:border-neon-cyan/40 hover:bg-neon-cyan/[0.03]"
                  }`}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => fileRef.current?.click()}
                >
                  <div className="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-neon-cyan/35 group-hover:border-neon-cyan/75 transition-colors" />
                  <div className="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-neon-cyan/35 group-hover:border-neon-cyan/75 transition-colors" />
                  <div className="absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-neon-cyan/35 group-hover:border-neon-cyan/75 transition-colors" />
                  <div className="absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-neon-cyan/35 group-hover:border-neon-cyan/75 transition-colors" />

                  <div className="text-center">
                    <motion.div
                      animate={dragActive ? { scale: 1.15, rotate: 5 } : { scale: 1, rotate: 0 }}
                      className="w-14 h-14 mx-auto mb-4 rounded-xl bg-neon-cyan/10 border border-neon-cyan/25 flex items-center justify-center shadow-[0_0_20px_hsl(186_100%_50%/0.15)]"
                    >
                      <Upload size={26} className="text-neon-cyan" />
                    </motion.div>
                    <h3 className="font-bold text-lg text-white mb-1">
                      Step 1B · Upload Resume
                    </h3>
                    <p className="text-sm text-white/55 mb-2">
                      Drag &amp; drop your resume here, or click to browse
                    </p>
                    <p className="text-xs text-white/35">
                      Supports .pdf, .docx, .txt, .md · Max 10 MB · Parsed via AI + deterministic extractor
                    </p>

                    {file && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="mt-5 p-3 bg-[#39ff14]/10 border border-[#39ff14]/25 rounded-xl inline-flex items-center gap-2"
                      >
                        <CheckCircle2 size={16} className="text-[#39ff14]" />
                        <span className="text-sm text-[#39ff14] font-semibold">{file.name}</span>
                      </motion.div>
                    )}
                  </div>

                  <input
                    ref={fileRef}
                    type="file"
                    accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                    className="hidden"
                    onChange={(e) => handleFile(e.target.files?.[0])}
                  />
                </motion.div>
              ) : (
                <div className="aurora-card grain-card p-5 flex-1 flex flex-col">
                  <label className="mb-2">Step 1B · Paste Plain-Text Resume Content *</label>
                  <textarea
                    rows={8}
                    value={pastedResumeText}
                    onChange={(e) => setPastedResumeText(e.target.value)}
                    placeholder="Paste your skills, education, projects, and internship/work experience here..."
                    className="flex-1 resize-y text-xs leading-relaxed"
                  />
                  <p className="text-[11px] text-white/40 mt-2">
                    Minimum 20 characters ({pastedResumeText.trim().length} entered)
                  </p>
                </div>
              )}
            </div>

            <div className="aurora-card grain-card p-6 flex flex-col justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-widest text-neon-cyan font-bold mb-2">
                  Next: Step 2
                </p>
                <h4 className="text-lg font-extrabold text-white mb-2">
                  Analyze Resume &amp; Required Skills
                </h4>
                <p className="text-xs text-white/60 leading-relaxed mb-4">
                  We&apos;ll extract your profile, show every skill required to get your{" "}
                  <strong className="text-white">{targetRole || "target"}</strong> job, and prepare a 10-question quiz tailored to your resume.
                </p>
              </div>

              <motion.button
                type="submit"
                disabled={(inputMode === "upload" ? !file : pastedResumeText.trim().length < 20) || loading}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                className="btn-primary w-full py-3.5"
              >
                <span>Analyze Resume</span>
                <ArrowRight size={16} />
              </motion.button>
            </div>
          </div>
        </form>
      )}

      {/* Step 2: Resume Analysis + Skills Required to Get the Job */}
      {!loading && candidate && (
        <motion.div
          ref={verificationRef}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Required Skills for the Job */}
          <div className="aurora-card mouse-spotlight grain-card holo-border p-6 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#39ff14] font-bold mb-1">
                  Step 2 · Resume Analysis &amp; Required Skills for Job
                </p>
                <h2 className="text-2xl font-extrabold font-display text-white">
                  {candidate.name || "Candidate"} — {candidate.targetRole}
                </h2>
                <p className="text-xs text-white/55 mt-1">
                  Domain: <span className="text-neon-cyan font-semibold">{candidate.domain}</span> · Level:{" "}
                  <span className="text-purple-300 font-semibold">
                    {candidate.experienceLevel || "Fresher / Student"}
                  </span>{" "}
                  · Location: <span className="text-white/80">{candidate.location}</span>
                  {candidate.email ? ` · ${candidate.email}` : ""}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    resetSession();
                  }}
                  className="btn-secondary"
                >
                  <RotateCcw size={14} /> Upload Another PDF
                </button>
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => navigate("/diagnostic")}
                  className="btn-primary"
                >
                  <span>Step 3: Take 10-Q Quiz</span>
                  <ArrowRight size={16} />
                </motion.button>
              </div>
            </div>

            {roleAnalysis && (
              <div className="glass-subtle p-5 border border-neon-cyan/20 mb-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2">
                    <Target size={16} className="text-neon-cyan" />
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
                      Skills Required to Get a {roleAnalysis.targetRole || candidate.targetRole} Job
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-black bg-neon-cyan/15 border border-neon-cyan/30 text-neon-cyan">
                    {roleAnalysis.readinessPercentage ?? 0}% Resume Coverage
                  </span>
                </div>

                <div className="progress-bar mb-4">
                  <div
                    className="progress-fill transition-all duration-500"
                    style={{ width: `${roleAnalysis.readinessPercentage ?? 0}%` }}
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-[#39ff14] mb-2">
                      ✓ Required Skills Found on Your Resume ({(roleAnalysis.matchedSkills || []).length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(roleAnalysis.matchedSkills || []).length > 0 ? (
                        roleAnalysis.matchedSkills.map((s) => (
                          <span
                            key={`req-hit-${s}`}
                            className="px-3 py-1 rounded-full text-xs font-semibold bg-[#39ff14]/10 border border-[#39ff14]/25 text-[#39ff14]"
                          >
                            ✓ {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-white/40 italic">
                          None matched yet — check claimed skills below.
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-pink-300 mb-2">
                      + Required Skills Still Missing for This Job ({(roleAnalysis.missingSkills || []).length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(roleAnalysis.missingSkills || []).length > 0 ? (
                        roleAnalysis.missingSkills.map((s) => (
                          <span
                            key={`req-gap-${s}`}
                            className="px-3 py-1 rounded-full text-xs font-semibold bg-[#ec4899]/10 border border-[#ec4899]/25 text-pink-300"
                          >
                            + {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-[#39ff14] font-semibold">
                          All core required skills found on resume! Ready to verify in Step 3 quiz.
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Extracted Claimed Skills */}
            <div className="glass-subtle p-5 border border-white/5 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h3 className="text-xs font-bold uppercase tracking-widest text-neon-cyan">
                  All Extracted Resume Skills ({(candidate.claimedSkills || []).length}) — Tested in Step 3
                </h3>
                <form onSubmit={handleAddSkill} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newSkill}
                    onChange={(e) => setNewSkill(e.target.value)}
                    placeholder="Add skill..."
                    className="!py-1.5 !px-3 !text-xs !w-44"
                  />
                  <button type="submit" className="btn-secondary !py-1.5 !px-3 !text-xs">
                    <Plus size={13} /> Add
                  </button>
                </form>
              </div>

              <div className="flex flex-wrap gap-2">
                {(candidate.claimedSkills || []).map((skill) => (
                  <span
                    key={skill}
                    className="verify-chip inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-neon-cyan/10 border border-neon-cyan/25 text-neon-cyan"
                  >
                    {skill}
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(skill)}
                      className="hover:text-white transition-colors"
                      title="Remove skill"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Education / Projects / Experience */}
            <div className="grid md:grid-cols-3 gap-4">
              <div className="glass-subtle p-4 border border-white/5">
                <h4 className="text-xs font-bold uppercase tracking-widest text-white/75 mb-3 flex items-center gap-2">
                  <GraduationCap size={14} className="text-neon-cyan" /> Education
                </h4>
                <ul className="space-y-1.5 text-xs text-white/65">
                  {(candidate.extractedProfile?.education || []).length > 0 ? (
                    candidate.extractedProfile.education.map((item, i) => <li key={i}>• {item}</li>)
                  ) : (
                    <li className="italic text-white/35">No education lines detected</li>
                  )}
                </ul>
              </div>

              <div className="glass-subtle p-4 border border-white/5">
                <h4 className="text-xs font-bold uppercase tracking-widest text-white/75 mb-3 flex items-center gap-2">
                  <FolderGit2 size={14} className="text-purple-400" /> Projects
                </h4>
                <ul className="space-y-1.5 text-xs text-white/65">
                  {(candidate.extractedProfile?.projects || []).length > 0 ? (
                    candidate.extractedProfile.projects.map((item, i) => <li key={i}>• {item}</li>)
                  ) : (
                    <li className="italic text-white/35">No project lines detected</li>
                  )}
                </ul>
              </div>

              <div className="glass-subtle p-4 border border-white/5">
                <h4 className="text-xs font-bold uppercase tracking-widest text-white/75 mb-3 flex items-center gap-2">
                  <Briefcase size={14} className="text-[#39ff14]" /> Experience
                </h4>
                <ul className="space-y-1.5 text-xs text-white/65">
                  {(candidate.extractedProfile?.experience || []).length > 0 ? (
                    candidate.extractedProfile.experience.map((item, i) => <li key={i}>• {item}</li>)
                  ) : (
                    <li className="italic text-white/35">No experience lines detected</li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
