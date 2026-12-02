import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useStore } from './store/useStore'
import AppShell from './components/AppShell'
import Login from './pages/Login'
import Home from './pages/Home'
import IdeaRegister from './pages/IdeaRegister'
import Idea360 from './pages/Idea360'
import SubmitIdea from './pages/SubmitIdea'
import Workshops from './pages/Workshops'
import Campaigns from './pages/Campaigns'
import CampaignPage from './pages/CampaignPage'
import ExecutionHub from './pages/ExecutionHub'
import Reports from './pages/Reports'
import Admin from './pages/Admin'
import Scope from './pages/Scope'
import Npd from './pages/Npd'
import ErpData from './pages/ErpData'
import SupplierCheck from './pages/SupplierCheck'
import SupplierForm from './pages/SupplierForm'
import SupplierPortal from './pages/SupplierPortal'
import Queue from './pages/Queue'

function Protected({ children }: { children: JSX.Element }) {
  const userId = useStore((s) => s.userId)
  const loc = useLocation()
  if (!userId) return <Navigate to="/login" state={{ from: loc.pathname }} replace />
  return children
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        {/* public supplier capability form — opened from the emailed link, no login */}
        <Route path="/supplier-form/:token" element={<SupplierForm />} />
        {/* public Supplier Portal — opened from the link in supplier outreach emails, no login */}
        <Route path="/supplier-portal" element={<SupplierPortal />} />
        <Route element={<Protected><AppShell /></Protected>}>
          <Route path="/" element={<Home />} />
          <Route path="/ideas" element={<IdeaRegister mode="all" />} />
          <Route path="/my-ideas" element={<IdeaRegister mode="mine" />} />
          <Route path="/ideas/:id" element={<Idea360 />} />
          <Route path="/ideas/:id/supplier-check" element={<SupplierCheck />} />
          <Route path="/submit" element={<SubmitIdea />} />
          <Route path="/feasibility" element={<Navigate to="/my-ideas" replace />} />
          <Route path="/workshops" element={<Workshops />} />
          <Route path="/campaigns" element={<Campaigns />} />
          <Route path="/campaigns/:id" element={<CampaignPage />} />
          <Route path="/execution" element={<ExecutionHub />} />
          <Route path="/proof" element={<Navigate to="/execution?tab=proof" replace />} />
          <Route path="/queue" element={<Queue />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/reports/:key" element={<Reports />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/scope" element={<Scope />} />
          <Route path="/npd" element={<Npd />} />
          <Route path="/erp" element={<ErpData />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
