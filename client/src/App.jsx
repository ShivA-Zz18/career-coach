import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CandidateProvider } from "./context/CandidateContext.jsx";
import AmbientBackground from "./components/AmbientBackground.jsx";
import Navbar from "./components/Navbar.jsx";
import RoadmapGuard from "./components/RoadmapGuard.jsx";
import StudentChatbot from "./components/StudentChatbot.jsx";

const OnboardingPage = lazy(() => import("./pages/OnboardingPage.jsx"));
const DiagnosticQuizPage = lazy(() => import("./pages/DiagnosticQuizPage.jsx"));
const DashboardPage = lazy(() => import("./pages/DashboardPage.jsx"));
const JobPortalPage = lazy(() => import("./pages/JobPortalPage.jsx"));

function PageTransition({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, filter: "blur(8px)", scale: 0.98 }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)", scale: 1 }}
      exit={{ opacity: 0, y: -12, filter: "blur(4px)", scale: 0.99 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

function RouteFallback() {
  return (
    <div className="page-container flex items-center justify-center min-h-[50vh]">
      <div className="w-10 h-10 rounded-full border-2 border-neon-cyan border-t-transparent animate-spin" />
    </div>
  );
}

function AppRoutes() {
  const location = useLocation();
  return (
    <Suspense fallback={<RouteFallback />}>
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          {/* Feature 1: Single Unified Career Coach Step-by-Step Pipeline */}
          <Route
            path="/"
            element={
              <PageTransition>
                <OnboardingPage />
              </PageTransition>
            }
          />
          <Route
            path="/diagnostic"
            element={
              <PageTransition>
                <DiagnosticQuizPage />
              </PageTransition>
            }
          />
          <Route
            path="/dashboard"
            element={
              <PageTransition>
                <RoadmapGuard>
                  <DashboardPage />
                </RoadmapGuard>
              </PageTransition>
            }
          />
          <Route
            path="/roadmap"
            element={
              <PageTransition>
                <RoadmapGuard>
                  <DashboardPage />
                </RoadmapGuard>
              </PageTransition>
            }
          />

          {/* Feature 2: Separate Job & Internship Portal */}
          <Route
            path="/jobs"
            element={
              <PageTransition>
                <JobPortalPage />
              </PageTransition>
            }
          />
        </Routes>
      </AnimatePresence>
    </Suspense>
  );
}

export default function App() {
  return (
    <CandidateProvider>
      <BrowserRouter>
        <AmbientBackground />
        <div className="relative z-10 min-h-screen">
          <Navbar />
          <AppRoutes />
          <StudentChatbot />
        </div>
      </BrowserRouter>
    </CandidateProvider>
  );
}
