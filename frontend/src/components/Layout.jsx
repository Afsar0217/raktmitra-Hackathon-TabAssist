import { Outlet } from 'react-router-dom';
import TopNav from './TopNav';
import ToastContainer from './Toast';
import Footer from './Footer';

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <TopNav variant="dashboard" />
      <ToastContainer />
      <main className="flex-1 container-app py-8">
        <Outlet />
      </main>
      <Footer variant="minimal" />
    </div>
  );
}
