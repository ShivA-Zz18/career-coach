import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Search, Briefcase, GraduationCap, Layers, Sparkles, ArrowRight, RotateCcw, ShieldCheck } from "lucide-react";
import { getAllJobs, getMatchedJobs } from "../services/api.js";
import { CAREER_DOMAINS as DOMAINS } from "../config/progression.js";
import { useCandidate } from "../context/CandidateContext.jsx";
import JobMatchCard from "../components/JobMatchCard.jsx";

function JobsLoader() {
  return (
    <div className="flex flex-col items-center py-14">
      <div className="relative">
        <div
          className="absolute -inset-4 rounded-3xl -z-10"
          style={{
            background: "radial-gradient(ellipse, rgba(79,172,254,0.08) 0%, transparent 70%)",
          }}
        />
        <div
          className="relative w-64 h-52 rounded-2xl overflow-hidden p-5"
          style={{
            background: "rgba(255,255,255,0.04)",
            backdropFilter: "blur(20px)",
            border: "1px solid rgba(79,172,254,0.2)",
            boxShadow: "0 0 40px rgba(79,172,254,0.1), inset 0 1px 0 rgba(255,255,255,0.08)",
          }}
        >
          <div className="flex items-center gap-3 mb-4">
            <div
              className="w-10 h-10 rounded-full animate-pulse"
              style={{
                background: "rgba(79,172,254,0.15)",
                border: "1px solid rgba(79,172,254,0.25)",
              }}
            />
            <div className="flex-1 space-y-1.5">
              <div className="h-2.5 w-28 rounded-full animate-pulse bg-white/15" />
              <div className="h-1.5 w-20 rounded-full animate-pulse bg-white/10" />
            </div>
            <div
              className="w-11 h-11 rounded-full animate-pulse"
              style={{
                border: "2px solid rgba(79,172,254,0.4)",
                boxShadow: "0 0 14px rgba(79,172,254,0.35)",
              }}
            />
          </div>
          {[100, 88, 70].map((w, i) => (
            <div
              key={i}
              className="h-1.5 rounded-full mb-2 animate-pulse bg-white/10"
              style={{ width: `${w}%`, animationDelay: `${i * 0.15}s` }}
            />
          ))}
          <div
            className="animate-job-laser absolute left-0 right-0 h-[2px] pointer-events-none"
            style={{
              background: "linear-gradient(90deg, transparent, #4facfe, #00f2fe, #4facfe, transparent)",
              boxShadow: "0 0 12px 2px rgba(79,172,254,0.85), 0 0 30px rgba(79,172,254,0.4)",
            }}
          />
          <div className="absolute top-2 left-2 w-3 h-3 border-t border-l border-neon-cyan/50 animate-pulse" />
          <div className="absolute bottom-2 right-2 w-3 h-3 border-b border-r border-neon-cyan/50 animate-pulse" />
        </div>
      </div>
      <span className="mt-5 text-[11px] font-bold tracking-[0.25em] uppercase text-neon-cyan/70 animate-pulse">
        SEARCHING CURATED OPPORTUNITIES
      </span>
    </div>
  );
}

export default function JobPortalPage() {
  const navigate = useNavigate();
  const { candidateId, candidate } = useCandidate();

  const [opportunityType, setOpportunityType] = useState("");
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState("");
  const [locationScope, setLocationScope] = useState("");
  const [location, setLocation] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [debouncedLocation, setDebouncedLocation] = useState("");
  const [jobs, setJobs] = useState([]);
  const [verificationSummary, setVerificationSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setDebouncedLocation(location);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, location]);

  const fetchPortalOpportunities = useCallback(
    async (searchOverride = debouncedSearch, locationOverride = debouncedLocation) => {
      setLoading(true);
      setError("");
      try {
        const params = {};
        if (opportunityType) params.opportunityType = opportunityType;
        if (searchOverride.trim()) params.search = searchOverride.trim();
        if (domain) params.domain = domain;
        if (locationScope) params.locationScope = locationScope;
        if (locationOverride.trim()) params.location = locationOverride.trim();

        const res = candidateId
          ? await getMatchedJobs(candidateId, params)
          : await getAllJobs(params);

        setJobs(res.data?.jobs || []);
        setVerificationSummary(res.data?.verificationSummary || null);
      } catch (err) {
        setError(err.response?.data?.error || "Failed to load jobs and internships.");
      } finally {
        setLoading(false);
      }
    },
    [candidateId, opportunityType, debouncedSearch, domain, locationScope, debouncedLocation]
  );

  useEffect(() => {
    fetchPortalOpportunities();
  }, [fetchPortalOpportunities]);

  const handleResetFilters = () => {
    setOpportunityType("");
    setSearch("");
    setDomain("");
    setLocationScope("");
    setLocation("");
    setDebouncedSearch("");
    setDebouncedLocation("");
  };

  const hasActiveFilters = Boolean(
    opportunityType || search || domain || locationScope || location
  );

  const OPPORTUNITY_TABS = [
    { value: "", label: "All Opportunities", icon: Layers },
    { value: "Internship", label: "Internships", icon: GraduationCap },
    { value: "Entry-Level", label: "Jobs (Entry-Level)", icon: Briefcase },
  ];

  return (
    <div className="page-container max-w-7xl space-y-8">
      {/* Hero Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 bg-gradient-to-r from-[#00d4ff]/10 to-[#39ff14]/10 border border-[#00d4ff]/20 text-[#00d4ff] text-[11px] font-black tracking-[0.2em] uppercase px-4 py-1.5 rounded-full mb-4">
            <Sparkles size={13} className="text-[#39ff14]" />
            Separate Feature · Curated Jobs & Internships
          </div>
          <h1 className="text-3xl md:text-5xl font-black font-display text-gradient-animate">
            Job &amp; Internship Portal
          </h1>
          <p className="text-white/60 text-sm md:text-base mt-2 max-w-2xl">
            Search curated entry-level jobs and student internships across India by skill, domain, and location.
          </p>
        </div>

        {!candidateId && (
          <button onClick={() => navigate("/")} className="btn-secondary">
            <span>Upload Resume for % Match</span>
            <ArrowRight size={15} />
          </button>
        )}
      </div>

      {/* Prominent Jobs vs Internships Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex flex-wrap gap-2 glass-ultra p-1.5 rounded-2xl border border-white/10">
          {OPPORTUNITY_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = opportunityType === tab.value;
            return (
              <motion.button
                key={tab.label}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setOpportunityType(tab.value)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all ${
                  active
                    ? "bg-gradient-to-r from-neon-cyan/25 to-purple-500/20 text-neon-cyan border border-neon-cyan/40 shadow-[0_0_20px_hsl(186_100%_50%/0.2)]"
                    : "text-white/60 hover:text-white"
                }`}
              >
                <Icon size={15} />
                {tab.label}
              </motion.button>
            );
          })}
        </div>

        {candidateId && (
          <span className="text-xs font-semibold text-white/60">
            {(candidate?.verifiedSkills || []).length > 0
              ? `Ranked by ${candidate.verifiedSkills.length} verified skills`
              : `Ranked using ${candidate?.claimedSkills?.length || 0} resume skills (take Career Coach quiz to verify)`}
          </span>
        )}
      </div>

      {/* Search & Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setDebouncedSearch(search);
          setDebouncedLocation(location);
          fetchPortalOpportunities(search, location);
        }}
        className="relative rounded-2xl p-[1px] shadow-2xl"
        style={{
          background:
            "linear-gradient(135deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 100%)",
        }}
      >
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-[#060b17]/85 backdrop-blur-3xl rounded-[15px] p-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search role, company, or skill..."
            className="!bg-transparent !border-white/10"
          />
          <select
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="!bg-transparent !border-white/10"
          >
            <option value="">All Domains</option>
            {DOMAINS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            value={locationScope}
            onChange={(e) => setLocationScope(e.target.value)}
            className="!bg-transparent !border-white/10"
          >
            <option value="">All Locations (India)</option>
            <option value="Local">Local</option>
            <option value="Nearby">Nearby</option>
            <option value="Across India">Across India</option>
            <option value="Remote">Remote</option>
          </select>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="City (e.g. Mangaluru, Bengaluru)"
            className="!bg-transparent !border-white/10"
          />
          <motion.button
            type="submit"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="flex items-center justify-center gap-2 bg-gradient-to-r from-[#39ff14] to-[#00d4ff] text-[#04060c] font-black rounded-xl px-6 py-3 shadow-[0_0_25px_rgba(57,255,20,0.4)] uppercase tracking-wider text-sm"
          >
            <Search size={16} /> Search
          </motion.button>
        </div>
      </form>

      {/* Error */}
      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Results Count */}
      {!loading && !error && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-2 border-b border-white/5 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex items-center justify-center bg-[#00d4ff]/20 text-[#00d4ff] font-black text-lg w-9 h-9 rounded-xl">
              {jobs.length}
            </span>
            <span className="text-sm text-white/60">
              verified{" "}
              <strong className="text-white">
                {opportunityType === "Internship"
                  ? "internships"
                  : opportunityType === "Entry-Level"
                  ? "entry-level jobs"
                  : "jobs & internships"}
              </strong>{" "}
              found
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#39ff14]/90 bg-[#39ff14]/10 border border-[#39ff14]/20 px-3 py-1 rounded-full">
            <ShieldCheck size={13} />
            Anti-Spam &amp; Dead-Link Verified
          </span>
        </div>
      )}

      {/* Results Grid */}
      {loading ? (
        <JobsLoader />
      ) : jobs.length === 0 ? (
        <div className="aurora-card p-10 text-center space-y-4">
          <p className="text-xl font-bold text-white">No verified listings match these exact filters</p>
          <p className="text-sm text-white/65 max-w-lg mx-auto">
            {verificationSummary?.notice ||
              "Showing verified listings only; broaden your location or role filters to see more matches."}
          </p>
          {hasActiveFilters && (
            <button type="button" onClick={handleResetFilters} className="btn-primary">
              <RotateCcw size={15} />
              <span>Reset All Filters</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {verificationSummary?.sparseResults && (
            <div className="p-4 rounded-xl bg-neon-cyan/10 border border-neon-cyan/25 flex flex-wrap items-center justify-between gap-3 text-xs md:text-sm text-neon-cyan">
              <span>
                {verificationSummary.notice ||
                  "Showing verified listings only; broaden your location or role filters to see more matches."}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="btn-secondary !py-1.5 !px-3 !text-xs"
                >
                  <RotateCcw size={13} /> Reset Filters
                </button>
              )}
            </div>
          )}

          <div className="grid lg:grid-cols-2 gap-6">
            {jobs.map((job, idx) => (
              <JobMatchCard
                key={job._id || idx}
                job={job}
                index={idx}
                showMatchScore={Boolean(candidateId)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
