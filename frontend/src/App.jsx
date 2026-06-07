import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import Overview from './pages/Overview';
import Donors from './pages/Donors';
import Requests from './pages/Requests';
import Agent from './pages/Agent';
import Patients from './pages/Patients';

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/dashboard" element={<Layout />}>
            <Route index element={<Overview />} />
            <Route path="donors" element={<Donors />} />
            <Route path="patients" element={<Patients />} />
            <Route path="requests" element={<Requests />} />
            <Route path="agent" element={<Agent />} />
          </Route>
          {/* Legacy routes redirect */}
          <Route path="/donors" element={<Navigate to="/dashboard/donors" replace />} />
          <Route path="/patients" element={<Navigate to="/dashboard/patients" replace />} />
          <Route path="/requests" element={<Navigate to="/dashboard/requests" replace />} />
          <Route path="/agent" element={<Navigate to="/dashboard/agent" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
