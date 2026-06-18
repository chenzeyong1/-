import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import AppLayout from './layouts/AppLayout'
import DashboardPage from './pages/dashboard/DashboardPage'
import DevicesPage from './pages/devices/DevicesPage'
import ConfigGeneratePage from './pages/config/ConfigGeneratePage'
import DhcpPage from './pages/config/DhcpPage'
import RoutingPage from './pages/config/RoutingPage'
import AclPage from './pages/config/AclPage'
import CustomPage from './pages/config/CustomPage'
import CommandBrowserPage from './pages/config/CommandBrowserPage'
import InspectPage from './pages/inspect/InspectPage'
import DeployPage from './pages/deploy/DeployPage'
import IpManagementPage from './pages/ip-management/IpManagementPage'
import BatchPingPage from './pages/batch-ping/BatchPingPage'
import TopologyPage from './pages/topology/TopologyPage'
import SettingsPage from './pages/settings/SettingsPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/devices" element={<DevicesPage />} />
          <Route path="/config" element={<Navigate to="/config/generate" replace />} />
          <Route path="/config/generate" element={<ConfigGeneratePage />} />
          <Route path="/config/dhcp" element={<DhcpPage />} />
          <Route path="/config/routing" element={<RoutingPage />} />
          <Route path="/config/acl" element={<AclPage />} />
          <Route path="/config/custom" element={<CustomPage />} />
          <Route path="/config/browser" element={<CommandBrowserPage />} />
          <Route path="/inspect" element={<InspectPage />} />
          <Route path="/deploy" element={<DeployPage />} />
          <Route path="/ip-management" element={<IpManagementPage />} />
          <Route path="/batch-ping" element={<BatchPingPage />} />
          <Route path="/topology" element={<TopologyPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
