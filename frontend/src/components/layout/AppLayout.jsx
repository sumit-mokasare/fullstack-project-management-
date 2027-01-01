import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import GlobalSearch from '@/components/search/GlobalSearch';

export default function AppLayout() {
  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <main className="flex-1 min-w-0">
        <div className="mx-auto w-full max-w-7xl px-4 py-5 lg:px-8 lg:py-8">
          <GlobalSearch />
          <Outlet />
        </div>
      </main>
    </div>
  );
}
