import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const WAVE_BARS = [38, 72, 54, 92, 46, 84, 62, 96, 50, 76, 42, 88, 60, 74, 48];

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to sign in. Please check your credentials.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f8fafc]">
      {/* Left Showcase Panel — High-contrast dark grid + animated PingPong wave */}
      <div className="lg:w-1/2 bg-ping-grid text-white p-8 sm:p-12 flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="h-3 w-3 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-bold tracking-tight text-lg">PingPong</span>
          </div>
          <span className="text-xs font-mono uppercase tracking-widest text-zinc-400 border border-zinc-800 px-3 py-1 rounded-full">
            5-Min Auto Monitor
          </span>
        </div>

        <div className="my-12">
          <p className="text-xs font-mono uppercase tracking-[0.25em] text-emerald-400 mb-3">
            Website Uptime &amp; Latency
          </p>
          <h1 className="text-5xl sm:text-6xl font-black tracking-tighter leading-none mb-4">
            PINGPONG
          </h1>
          <p className="text-zinc-300 text-base sm:text-lg max-w-md">
            Every Ping. Every Pong. Every Website. Track real-time availability, response speed, and uptime history from one clean dashboard.
          </p>

          {/* Animated Ping-Pong Latency Waveform */}
          <div className="mt-8 flex items-end gap-1.5 h-14 max-w-xs" aria-hidden="true">
            {WAVE_BARS.map((height, index) => (
              <span
                key={index}
                style={{
                  height: `${height}%`,
                  animationDelay: `${index * 0.12}s`,
                }}
                className={`w-2 rounded-full animate-ping-bar ${
                  index % 4 === 0 ? 'bg-emerald-400' : 'bg-zinc-600'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Numbered 01 / 02 / 03 How-It-Works Strip */}
        <div className="grid grid-cols-3 gap-4 border-t border-zinc-800 pt-6 text-xs">
          <div>
            <span className="font-mono text-emerald-400 font-semibold block mb-1">01</span>
            <span className="text-zinc-300">Add Website URL</span>
          </div>
          <div>
            <span className="font-mono text-emerald-400 font-semibold block mb-1">02</span>
            <span className="text-zinc-300">Auto-Ping Every 5m</span>
          </div>
          <div>
            <span className="font-mono text-emerald-400 font-semibold block mb-1">03</span>
            <span className="text-zinc-300">Track Real Uptime</span>
          </div>
        </div>
      </div>

      {/* Right Clean White SaaS Sign-In Card */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 shadow-sm animate-fade-up">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900">Sign in to PingPong</h2>
            <p className="text-sm text-slate-500 mt-1">
              Enter your account details to view your monitored websites.
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-medium py-2.5 text-sm transition cursor-pointer"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="font-semibold text-slate-900 hover:underline">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}