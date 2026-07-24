import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';

export function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="text-center max-w-sm">
        <div className="mx-auto w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mb-5 text-slate-400 border border-slate-200">
          <I.search size={32} />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Page not found</h1>
        <p className="text-sm text-slate-500 mt-2 leading-relaxed">
          Sorry, we couldn't find the page you're looking for. It may have been moved or no longer exists.
        </p>
        <div className="flex flex-col gap-2 mt-6">
          <Link to="/">
            <Button className="w-full">
              <I.arrowLeft size={14} /> Go to dashboard
            </Button>
          </Link>
          <Link to="/login">
            <Button variant="outline" className="w-full">
              Sign in
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
