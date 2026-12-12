import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const WAVE_BARS = [44, 80, 52, 94, 48, 78, 64, 90, 40, 86, 56, 72, 46, 82, 58];

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters long.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      await register(name.trim(), email.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setError(
        err.response?.data?.message || 'Registration failed. Please check your details.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f8fafc]">
      {/* Left Showcase Panel */}
      <div className="lg:w-1/2 bg-ping-grid text-white p-8 sm:p-12 flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="h-3 w-3 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-bold tracking-tight text-lg">PingPong</span>
          </div>
          <span className="text-xs font-mono uppercase tracking-widest text-zinc-400 border border-zinc-800 px-3 py-1 rounded-full">
            Free Monitoring Workspace
          </span>
        </div>

        <div className="my-12">
          <p className="text-xs font-mono uppercase tracking-[0.25em] text-emerald-400 mb-3">
            Automated Health Checks
          </p>
          <h1 className="text-5xl sm:text-6xl font-black tracking-tighter leading-none mb-4">
            PINGPONG
          </h1>
          <p className="text-zinc-300 text-base sm:text-lg max-w-md">
            Every Ping. Every Pong. Every Website. Catch downtime early with automated 5-minute HTTP checks and response-time logs.
          </p>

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

        <div className="grid grid-cols-3 gap-4 border-t border-zinc-800 pt-6 text-xs">
          <div>
            <span className="font-mono text-emerald-400 font-semibold block mb-1">UP</span>
            <span className="text-zinc-300">HTTP 200–399 Fast</span>
          </div>
          <div>
            <span className="font-mono text-amber-400 font-semibold block mb-1">SLOW</span>
            <span className="text-zinc-300">Latency &gt; 2000ms</span>
          </div>
          <div>
            <span className="font-mono text-red-400 font-semibold block mb-1">DOWN</span>
            <span className="text-zinc-300">Error or Timeout</span>
          </div>
        </div>
      </div>

      {/* Right Clean White SaaS Register Card */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 shadow-sm animate-fade-up">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900">Create your account</h2>
            <p className="text-sm text-slate-500 mt-1">
              Start monitoring your websites in seconds.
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
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sriragul"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                required
              />
            </div>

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
                Password (min 6 characters)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a secure password"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-medium py-2.5 text-sm transition cursor-pointer"
            >
              {submitting ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-slate-900 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}