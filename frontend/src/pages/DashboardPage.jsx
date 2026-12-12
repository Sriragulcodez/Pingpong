import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import HistoryModal from '../components/HistoryModal';

const HERO_WAVE_BARS = [40, 75, 52, 95, 48, 86, 60, 92, 44, 78, 56, 88];

const QUICK_PRESETS = [
  { name: 'GitHub', url: 'https://github.com' },
  { name: 'Wikipedia', url: 'https://www.wikipedia.org' },
  { name: 'Cloudflare', url: 'https://www.cloudflare.com' },
  { name: 'Vercel', url: 'https://vercel.com' },
];

// Calculate a clear performance grade & label from status and response latency
const getSpeedGrade = (site) => {
  if (site.status === 'DOWN') {
    return {
      grade: 'F',
      label: 'Outage Detected',
      badgeClass: 'bg-red-50 text-red-700 border-red-200',
    };
  }
  if (site.status === 'PENDING' || site.lastResponseTime === null) {
    return {
      grade: '—',
      label: 'Awaiting Ping',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    };
  }
  if (site.lastResponseTime <= 350) {
    return {
      grade: 'A+',
      label: 'Blazing Fast',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  if (site.lastResponseTime <= 900) {
    return {
      grade: 'A',
      label: 'Fast Response',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  if (site.lastResponseTime <= 2000) {
    return {
      grade: 'B',
      label: 'Steady',
      badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    };
  }
  return {
    grade: 'C',
    label: 'Sluggish (>2s)',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  };
};

export default function DashboardPage() {
  const { user, logout } = useAuth();

  const [websites, setWebsites] = useState([]);
  const [summary, setSummary] = useState({
    totalWebsites: 0,
    operationalWebsites: 0,
    failedWebsites: 0,
    averageResponseTime: 0,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pingingAll, setPingingAll] = useState(false);

  // Add website form state
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [adding, setAdding] = useState(false);
  const [formError, setFormError] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  // Search and status filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Track active card operations
  const [checkingId, setCheckingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [selectedWebsite, setSelectedWebsite] = useState(null);

  // Live 30s auto-sync countdown for visual pulse feedback
  const [syncCountdown, setSyncCountdown] = useState(30);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3800);
  };

  const fetchWebsites = useCallback(async (isBackground = false) => {
    if (!isBackground) setRefreshing(true);
    try {
      const { data } = await api.get('/websites');
      if (data.success) {
        setWebsites(data.websites || []);
        setSummary(
          data.summary || {
            totalWebsites: 0,
            operationalWebsites: 0,
            failedWebsites: 0,
            averageResponseTime: 0,
          }
        );
      }
    } catch (err) {
      console.error('Failed to load websites:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setSyncCountdown(30);
    }
  }, []);

  // Load on mount and auto-sync every 30 seconds
  useEffect(() => {
    fetchWebsites();
    const pollInterval = setInterval(() => {
      fetchWebsites(true);
    }, 30000);

    const tickInterval = setInterval(() => {
      setSyncCountdown((prev) => (prev > 1 ? prev - 1 : 30));
    }, 1000);

    return () => {
      clearInterval(pollInterval);
      clearInterval(tickInterval);
    };
  }, [fetchWebsites]);

  const handleAddWebsite = async (e, presetOverride = null) => {
    if (e) e.preventDefault();
    setFormError('');

    const targetName = presetOverride ? presetOverride.name : name.trim();
    const targetUrl = presetOverride ? presetOverride.url : url.trim();

    if (targetName.length < 2) {
      setFormError('Please enter a website name (at least 2 characters).');
      return;
    }

    if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
      setFormError('URL must start with http:// or https://');
      return;
    }

    setAdding(true);
    try {
      const { data } = await api.post('/websites', {
        name: targetName,
        url: targetUrl,
      });

      if (data.success) {
        if (!presetOverride) {
          setName('');
          setUrl('');
        }
        showToast(
          `Added "${data.website.name}" — ${data.website.status} (${data.website.lastResponseTime} ms)`
        );
        await fetchWebsites(true);
      }
    } catch (err) {
      setFormError(
        err.response?.data?.message || 'Could not add website. Check the URL and try again.'
      );
    } finally {
      setAdding(false);
    }
  };

  const handleManualCheck = async (website) => {
    setCheckingId(website._id);
    try {
      const { data } = await api.post(`/websites/${website._id}/check`);
      if (data.success) {
        showToast(
          `Pinged ${website.name}: ${data.website.status} (${data.website.lastResponseTime} ms)`
        );
        await fetchWebsites(true);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Manual check failed.');
    } finally {
      setCheckingId(null);
    }
  };

  // Ping every monitored website simultaneously in one click
  const handlePingAll = async () => {
    if (websites.length === 0 || pingingAll) return;
    setPingingAll(true);
    try {
      await Promise.allSettled(
        websites.map((site) => api.post(`/websites/${site._id}/check`))
      );
      await fetchWebsites(true);
      showToast(`Pinged all ${websites.length} website(s) successfully.`);
    } catch {
      showToast('Some checks encountered an issue.');
    } finally {
      setPingingAll(false);
    }
  };

  // Copy a clean, shareable status report for Slack, WhatsApp, or email
  const handleCopyStatusReport = async () => {
    if (websites.length === 0) {
      showToast('Add a website first to generate a status report.');
      return;
    }

    const lines = [
      `PingPong Live Status Report (${new Date().toLocaleTimeString()})`,
      `Operational: ${summary.operationalWebsites}/${summary.totalWebsites} | Avg Latency: ${summary.averageResponseTime}ms`,
      '----------------------------------------',
      ...websites.map((site) => {
        const icon =
          site.status === 'UP' ? '[UP]' : site.status === 'SLOW' ? '[SLOW]' : '[DOWN]';
        const latency =
          site.lastResponseTime !== null ? `${site.lastResponseTime}ms` : 'N/A';
        return `${icon} ${site.name} (${site.url}) — ${latency} | ${site.uptimePercentage}% uptime`;
      }),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('Live status report copied to clipboard!');
    } catch {
      showToast('Could not access clipboard.');
    }
  };

  const handleDeleteWebsite = async (website) => {
    const confirmed = window.confirm(
      `Remove "${website.name}" and delete its monitoring history?`
    );
    if (!confirmed) return;

    setDeletingId(website._id);
    try {
      const { data } = await api.delete(`/websites/${website._id}`);
      if (data.success) {
        showToast(`Removed "${website.name}".`);
        await fetchWebsites(true);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete website.');
    } finally {
      setDeletingId(null);
    }
  };

  // Filter websites by search text and status pill
  const filteredWebsites = useMemo(() => {
    return websites.filter((site) => {
      const matchesStatus =
        statusFilter === 'ALL' || site.status === statusFilter;
      const query = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !query ||
        site.name.toLowerCase().includes(query) ||
        site.url.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  }, [websites, statusFilter, searchQuery]);

  // Overall system banner state
  const systemHealth = useMemo(() => {
    if (websites.length === 0) {
      return {
        label: 'Ready to Monitor',
        dotClass: 'bg-zinc-400',
        pillClass: 'border-zinc-700 bg-zinc-900/80 text-zinc-300',
      };
    }
    if (summary.failedWebsites > 0) {
      return {
        label: `${summary.failedWebsites} Outage(s) Detected`,
        dotClass: 'bg-red-500 animate-ping',
        pillClass: 'border-red-500/40 bg-red-950/50 text-red-300',
      };
    }
    const hasSlow = websites.some((s) => s.status === 'SLOW');
    if (hasSlow) {
      return {
        label: 'Degraded Latency Detected',
        dotClass: 'bg-amber-400 animate-pulse',
        pillClass: 'border-amber-500/40 bg-amber-950/50 text-amber-300',
      };
    }
    return {
      label: 'All Systems Operational',
      dotClass: 'bg-emerald-400 animate-ping',
      pillClass: 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300',
    };
  }, [websites, summary.failedWebsites]);

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] text-slate-900">
      {/* Top Minimalist SaaS Navbar */}
      <header className="bg-white/95 backdrop-blur-xs border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-3 w-3 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-extrabold tracking-tight text-lg text-slate-900">
              PingPong
            </span>
            <span className="hidden md:inline-block text-xs font-mono text-slate-500 bg-slate-100 rounded-full px-2.5 py-0.5 ml-1">
              5-Min Auto Engine
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              onClick={handleCopyStatusReport}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
              title="Copy a formatted status digest to share with your team or clients"
            >
              Copy Status Report
            </button>

            <span className="text-sm font-medium text-slate-600 hidden sm:inline border-l border-slate-200 pl-3">
              {user?.name}
            </span>

            <button
              onClick={logout}
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Dark Architectural Hero Status Strip */}
      <section className="bg-ping-grid text-white border-b border-zinc-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3">
            {/* Live System Health Pill */}
            <div
              className={`inline-flex items-center gap-2.5 text-xs font-mono uppercase tracking-wider px-3 py-1 rounded-full border ${systemHealth.pillClass}`}
            >
              <span className={`h-2 w-2 rounded-full ${systemHealth.dotClass}`} />
              {systemHealth.label}
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Monitoring Command Center
              </h1>
              <p className="text-sm text-zinc-400 mt-1">
                Every Ping. Every Pong. Every Website. Automated checks run every 5 minutes—live sync in{' '}
                <span className="font-mono text-zinc-200">{syncCountdown}s</span>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Interactive Ping-Pong Shuttle + Waveform */}
            <div className="hidden sm:flex flex-col items-end gap-1.5 mr-2">
              <div className="w-14 h-2.5 rounded-full bg-zinc-800/90 border border-zinc-700 px-1 flex items-center">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping-shuttle" />
              </div>
              <div className="flex items-end gap-1 h-8" aria-hidden="true">
                {HERO_WAVE_BARS.map((height, idx) => (
                  <span
                    key={idx}
                    style={{
                      height: `${height}%`,
                      animationDelay: `${idx * 0.12}s`,
                    }}
                    className={`w-1.5 rounded-full animate-ping-bar ${
                      idx % 3 === 0 ? 'bg-emerald-400' : 'bg-zinc-600'
                    }`}
                  />
                ))}
              </div>
            </div>

            <button
              onClick={handlePingAll}
              disabled={pingingAll || websites.length === 0}
              className="px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-zinc-950 text-xs font-bold tracking-tight transition cursor-pointer shadow-sm"
            >
              {pingingAll ? 'Pinging All...' : '⚡ Ping All Sites'}
            </button>

            <button
              onClick={() => fetchWebsites(false)}
              disabled={refreshing}
              className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white disabled:opacity-50 text-xs font-semibold transition cursor-pointer"
            >
              {refreshing ? 'Syncing...' : 'Refresh'}
            </button>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="rounded-xl bg-slate-900 text-white px-4 py-3 text-sm font-medium shadow-lg flex items-center justify-between animate-fade-up">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span>{toastMessage}</span>
            </div>
            <button
              onClick={() => setToastMessage('')}
              className="text-zinc-400 hover:text-white text-xs ml-4 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* 4 Bold KPI Summary Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs hover:border-slate-300 transition">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Monitors
              </p>
              <span className="text-xs font-mono text-slate-400">01</span>
            </div>
            <p className="text-3xl font-black text-slate-900 mt-2">
              {summary.totalWebsites}
            </p>
            <p className="text-xs text-slate-400 mt-1">Active endpoints tracked</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs hover:border-emerald-200 transition">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
                Operational
              </p>
              <span className="text-xs font-mono text-emerald-500">02</span>
            </div>
            <p className="text-3xl font-black text-emerald-600 mt-2">
              {summary.operationalWebsites}
            </p>
            <p className="text-xs text-slate-400 mt-1">Responding (UP / SLOW)</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs hover:border-red-200 transition">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-red-600">
                Failed / Down
              </p>
              <span className="text-xs font-mono text-red-400">03</span>
            </div>
            <p className="text-3xl font-black text-red-600 mt-2">
              {summary.failedWebsites}
            </p>
            <p className="text-xs text-slate-400 mt-1">Unreachable or HTTP 4xx/5xx</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs hover:border-slate-300 transition">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Avg Response Time
              </p>
              <span className="text-xs font-mono text-slate-400">04</span>
            </div>
            <p className="text-3xl font-black text-slate-900 mt-2">
              {summary.averageResponseTime}
              <span className="text-base font-semibold text-slate-400 ml-1">ms</span>
            </p>
            <p className="text-xs text-slate-400 mt-1">Across checked monitors</p>
          </div>
        </section>

        {/* Add Website Form Card + 1-Click Presets */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Add Website to Monitor
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Enter any public HTTP/HTTPS URL for an instant check and automatic 5-minute monitoring.
              </p>
            </div>

            {/* 1-Click Quick-Add Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-400 mr-1">
                Quick add:
              </span>
              {QUICK_PRESETS.map((preset) => {
                const alreadyAdded = websites.some(
                  (w) => w.url.replace(/\/$/, '') === preset.url.replace(/\/$/, '')
                );
                return (
                  <button
                    key={preset.name}
                    type="button"
                    disabled={adding || alreadyAdded}
                    onClick={() => handleAddWebsite(null, preset)}
                    className="px-2.5 py-1 rounded-full border border-slate-200 hover:border-slate-900 hover:bg-slate-900 hover:text-white disabled:opacity-40 disabled:pointer-events-none text-xs font-medium text-slate-600 transition cursor-pointer"
                  >
                    {alreadyAdded ? `✓ ${preset.name}` : `+ ${preset.name}`}
                  </button>
                );
              })}
            </div>
          </div>

          {formError && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-700">
              {formError}
            </div>
          )}

          <form
            onSubmit={(e) => handleAddWebsite(e)}
            className="grid grid-cols-1 md:grid-cols-12 gap-3"
          >
            <div className="md:col-span-4">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Website Name (e.g., Portfolio)"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                required
              />
            </div>

            <div className="md:col-span-6">
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                required
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={adding}
                className="w-full h-full rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-semibold py-2.5 px-4 text-sm transition cursor-pointer"
              >
                {adding ? 'Pinging...' : '+ Add Site'}
              </button>
            </div>
          </form>
        </section>

        {/* Monitored Websites List + Filter Bar */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-slate-900 mr-2">
                Monitored Websites ({filteredWebsites.length})
              </h2>

              {['ALL', 'UP', 'SLOW', 'DOWN'].map((filterKey) => (
                <button
                  key={filterKey}
                  onClick={() => setStatusFilter(filterKey)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                    statusFilter === filterKey
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {filterKey}
                </button>
              ))}
            </div>

            {websites.length > 0 && (
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by name or URL..."
                className="w-full sm:w-60 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
              />
            )}
          </div>

          {loading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
              Loading your monitored websites...
            </div>
          ) : websites.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center space-y-3">
              <p className="text-base font-semibold text-slate-800">
                No websites monitored yet
              </p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Click any quick-add preset above (like <strong>+ GitHub</strong> or{' '}
                <strong>+ Wikipedia</strong>) or enter your own URL to see live heartbeat bars and latency grades.
              </p>
            </div>
          ) : filteredWebsites.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No monitors match your current filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredWebsites.map((site) => {
                const speedInfo = getSpeedGrade(site);
                const topAccentClass =
                  site.status === 'UP'
                    ? 'border-t-emerald-500'
                    : site.status === 'SLOW'
                    ? 'border-t-amber-500'
                    : site.status === 'DOWN'
                    ? 'border-t-red-500'
                    : 'border-t-slate-300';

                // Pad sparkline slots up to 12 bars so every card has a uniform heartbeat strip
                const checks = site.recentChecks || [];
                const emptySlots = Math.max(0, 12 - checks.length);

                return (
                  <div
                    key={site._id}
                    className={`bg-white border border-slate-200 border-t-4 ${topAccentClass} hover:shadow-md hover:-translate-y-0.5 rounded-xl p-5 shadow-2xs transition-all duration-200 flex flex-col justify-between gap-4 animate-fade-up`}
                  >
                    <div>
                      {/* Card Top Row */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-bold text-slate-900 text-base truncate">
                              {site.name}
                            </h3>
                            <span
                              className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded border ${speedInfo.badgeClass}`}
                            >
                              {speedInfo.grade} &bull; {speedInfo.label}
                            </span>
                          </div>
                          <a
                            href={site.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-mono text-slate-500 hover:text-slate-900 hover:underline break-all mt-1 inline-block"
                          >
                            {site.url}
                          </a>
                        </div>
                        <StatusBadge status={site.status} />
                      </div>

                      {/* Error banner if website is DOWN */}
                      {site.status === 'DOWN' && site.lastError && (
                        <div className="mt-3 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                          {site.lastError}
                        </div>
                      )}

                      {/* Live 12-Bar Heartbeat Sparkline */}
                      <div className="mt-4 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2.5">
                        <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                          <span>Recent Ping Heartbeat</span>
                          <span className="font-mono">
                            {checks.length} / 12 checks
                          </span>
                        </div>
                        <div className="flex items-center gap-1 h-5">
                          {Array.from({ length: emptySlots }).map((_, idx) => (
                            <span
                              key={`empty-${idx}`}
                              className="flex-1 h-2 rounded-xs bg-slate-200/80"
                              title="No check recorded yet"
                            />
                          ))}
                          {checks.map((chk) => {
                            const barClass =
                              chk.status === 'UP'
                                ? 'bg-emerald-500 h-5'
                                : chk.status === 'SLOW'
                                ? 'bg-amber-500 h-4'
                                : 'bg-red-500 h-5';
                            return (
                              <span
                                key={chk._id}
                                title={`${chk.status} • ${chk.responseTime}ms • ${new Date(
                                  chk.checkedAt
                                ).toLocaleTimeString()}`}
                                className={`flex-1 rounded-xs transition-all hover:opacity-75 ${barClass}`}
                              />
                            );
                          })}
                        </div>
                      </div>

                      {/* Metrics Row */}
                      <div className="grid grid-cols-3 gap-3 mt-4 pt-3 border-t border-slate-100 text-xs">
                        <div>
                          <span className="text-slate-400 block">Response</span>
                          <span className="font-mono font-bold text-slate-900 text-sm">
                            {site.lastResponseTime !== null
                              ? `${site.lastResponseTime} ms`
                              : '—'}
                          </span>
                        </div>

                        <div>
                          <span className="text-slate-400 block">Real Uptime</span>
                          <span className="font-mono font-bold text-slate-900 text-sm">
                            {site.totalChecks > 0 ? `${site.uptimePercentage}%` : '0%'}
                          </span>
                        </div>

                        <div>
                          <span className="text-slate-400 block">HTTP / Checks</span>
                          <span className="font-mono font-semibold text-slate-700 text-sm">
                            {site.lastStatusCode ?? '—'} ({site.totalChecks})
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Card Footer: Timestamp + Actions */}
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 gap-2">
                      <span className="text-[11px] text-slate-400">
                        {site.lastCheckedAt
                          ? `Checked ${new Date(site.lastCheckedAt).toLocaleTimeString()}`
                          : 'Pending first check'}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleManualCheck(site)}
                          disabled={checkingId === site._id}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-semibold transition cursor-pointer"
                        >
                          {checkingId === site._id ? 'Pinging...' : 'Ping Now'}
                        </button>

                        <button
                          onClick={() => setSelectedWebsite(site)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
                        >
                          History
                        </button>

                        <button
                          onClick={() => handleDeleteWebsite(site)}
                          disabled={deletingId === site._id}
                          className="px-2.5 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 disabled:opacity-50 text-red-600 text-xs font-semibold transition cursor-pointer"
                        >
                          {deletingId === site._id ? '...' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Signature Dark Footer with Oversized Wordmark */}
      <footer className="bg-ping-grid text-white border-t border-zinc-800 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-zinc-400 pb-6 border-b border-zinc-800">
            <span>PingPong Website Uptime &amp; Latency Monitor</span>
            <span className="font-mono">
              UP &le; 2000ms &bull; SLOW &gt; 2000ms &bull; TIMEOUT 8000ms
            </span>
          </div>

          <div className="pt-6 select-none overflow-hidden">
            <p className="text-5xl sm:text-7xl md:text-8xl font-black tracking-tighter text-white/95 leading-none">
              PINGPONG
            </p>
          </div>
        </div>
      </footer>

      {/* Check History Modal */}
      {selectedWebsite && (
        <HistoryModal
          website={selectedWebsite}
          onClose={() => setSelectedWebsite(null)}
        />
      )}
    </div>
  );
}