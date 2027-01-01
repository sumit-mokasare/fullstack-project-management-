import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail } from 'lucide-react';
import AuthLayout from './AuthLayout';
import { api } from '@/lib/api';
import { ButtonSpinner } from '@/components/ui/Spinner';
import { useToast } from '@/context/ToastContext';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const res = await api.get('/userAuth/forgotPassword');
    setLoading(false);
    if (res.success) {
      toast.success('Reset link sent to your email.');
      setTimeout(() => navigate('/login'), 4000);
    } else {
      toast.error(res.message || 'Failed to send reset email');
    }
  };

  return (
    <AuthLayout title="Forgot password" subtitle="We'll send a reset link to your email">
      <div className="flex flex-col items-center gap-4 py-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-warning-50">
          <Mail className="h-8 w-8 text-warning-500" />
        </div>
        <p className="text-sm text-gray-500 text-center max-w-xs">Enter your account email and we'll send you a link to reset your password.</p>
      </div>
      <button onClick={handleSubmit} disabled={loading} className="btn-primary w-full">{loading ? <ButtonSpinner /> : 'Send reset link'}</button>
      <p className="text-center text-sm text-gray-500 mt-5">Remember your password? <Link to="/login" className="text-primary-600 font-medium hover:text-primary-700">Sign in</Link></p>
    </AuthLayout>
  );
}
