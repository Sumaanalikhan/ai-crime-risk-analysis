import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Shield, Lock, ArrowRight, AlertCircle, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import API from '../services/api';

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleReset = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setIsLoading(true);
    setError('');

    try {
      const response = await API.post(`/auth/reset-password/${token}`, { password });
      localStorage.setItem('token', response.data.token);
      if (response.data.user) {
        localStorage.setItem('user', JSON.stringify(response.data.user));
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Reset link is invalid or expired.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] flex flex-col justify-center items-center px-6 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-[#22C55E]/10 rounded-full blur-[120px] pointer-events-none" />

      <Link to="/" className="flex items-center gap-2 mb-8 relative z-10">
        <div className="bg-[#F97316] rounded-lg p-2 flex items-center justify-center shadow-lg shadow-orange-500/20">
          <Shield className="w-6 h-6 text-white stroke-[2.5]" />
        </div>
        <span className="text-[#F1F5F9] text-2xl font-extrabold tracking-tight">
          Crime<span className="text-[#F97316]">Guard</span>
        </span>
      </Link>

      <div className="w-full max-w-md bg-[#1E293B] border border-white/10 rounded-3xl p-8 lg:p-10 shadow-2xl relative z-10">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-black text-white tracking-tight mb-2">Choose New Password</h1>
          <p className="text-[#94A3B8] text-sm">Minimum 8 characters with uppercase, lowercase, and a number.</p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/50 text-red-400 text-sm p-3 rounded-xl mb-6 flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" /> <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleReset} className="flex flex-col gap-5">
          <div>
            <label className="block text-[#94A3B8] text-xs font-bold uppercase tracking-wider mb-2">New Password</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Lock size={18} className="text-[#64748B]" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#162032] border border-white/10 text-white rounded-xl pl-11 pr-12 py-3.5 text-sm outline-none focus:border-[#F97316] transition-colors"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-[#64748B] hover:text-[#F1F5F9]"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[#94A3B8] text-xs font-bold uppercase tracking-wider mb-2">Confirm New Password</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <CheckCircle2 size={18} className="text-[#64748B]" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full bg-[#162032] border border-white/10 text-white rounded-xl pl-11 pr-4 py-3.5 text-sm outline-none focus:border-[#F97316] transition-colors"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-[#22C55E] hover:bg-green-600 disabled:bg-[#22C55E]/50 text-white font-bold py-4 rounded-xl transition-colors shadow-lg shadow-green-500/20 flex justify-center items-center gap-2"
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>Update Password <ArrowRight size={18} /></>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}