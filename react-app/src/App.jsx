import { Suspense, lazy } from 'react'
import { useLocation, Routes, Route } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ToastProvider } from './context/ToastContext.jsx'
import { TraceChainProvider } from './context/TraceChainContext.jsx'
import { RoleAccessProvider } from './context/RoleAccessContext.jsx'
import AppErrorBoundary from './components/AppErrorBoundary.jsx'
import ToastRegion from './components/ToastRegion.jsx'
import LoadingSpinner from './components/LoadingSpinner.jsx'

const LandingPage = lazy(() => import('./pages/LandingPage.jsx'))
const FarmerPage = lazy(() => import('./pages/FarmerPage.jsx'))
const CollectorPage = lazy(() => import('./pages/CollectorPage.jsx'))
const ProcessingUnitPage = lazy(() => import('./pages/ProcessingUnitPage.jsx'))
const ConsumerPage = lazy(() => import('./pages/ConsumerPage.jsx'))
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'))
const TrackPage = lazy(() => import('./pages/TrackPage.jsx'))

function RouteFallback() {
  return (
    <div className="page-shell">
      <main className="app-content">
        <div className="section-card">
          <LoadingSpinner label="Loading TraceChain..." />
        </div>
      </main>
    </div>
  )
}

function AnimatedRoutes() {
  const location = useLocation()

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname + location.search}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
      >
        <Suspense fallback={<RouteFallback />}>
          <Routes location={location}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/farmer" element={<FarmerPage />} />
            <Route path="/collector" element={<CollectorPage />} />
            <Route path="/processor" element={<ProcessingUnitPage />} />
            <Route path="/manufacturer" element={<ProcessingUnitPage />} />
            <Route path="/consumer" element={<ConsumerPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/track/:batchId" element={<TrackPage />} />
          </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  )
}

function App() {
  return (
    <AppErrorBoundary>
      <ToastProvider>
        <RoleAccessProvider>
          <TraceChainProvider>
            <AnimatedRoutes />
            <ToastRegion />
          </TraceChainProvider>
        </RoleAccessProvider>
      </ToastProvider>
    </AppErrorBoundary>
  )
}

export default App
