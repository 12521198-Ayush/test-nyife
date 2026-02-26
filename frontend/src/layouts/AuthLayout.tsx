import { Outlet } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';

export default function AuthLayout() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-white via-blue-50 to-primary-100 px-4 py-12">
      <div className="mb-8 flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white">
          <MessageSquare className="h-5 w-5" />
        </div>
        <span className="text-2xl font-bold text-gray-900">Nyife</span>
      </div>
      <div className="w-full max-w-md">
        <Outlet />
      </div>
      <p className="mt-8 text-xs text-gray-400">&copy; {new Date().getFullYear()} Nyife. All rights reserved.</p>
    </div>
  );
}
