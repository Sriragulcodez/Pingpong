import { useEffect, useState } from 'react';
import api from '../services/api';
import StatusBadge from './StatusBadge';

export default function HistoryModal({ website, onClose }) {
  const [checks, setChecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!website) return;

    const fetchHistory = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get(`/websites/${website._id}/history`);
        setChecks(data.checks || []);
      } catch (err) {
        setError(err.response?.data?.message || 'Could not load monitoring history.');
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [website]);

  if (!website) return null;

  // Reverse checks to show oldest-to-newest left-to-right in the latency bar chart
  const chronologicalChecks = [...checks].reverse();
  const maxLatency = Math.max(
    ...chronologicalChecks.map((item) => item.responseTime || 0),
    100
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dark Header */}
        <div className="bg-ping-grid text-white px-6 py-5 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-bold tracking-tight">{website.name}</h3>
              <StatusBadge status={website.status} />
            </div>
            <p className="text-xs text-zinc-400 font-mono mt-1 break-all">
              {website.url}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white text-sm font-medium px-3 py-1.5 rounded-lg border border-zinc-700 hover:border-zinc-500 transition cursor-pointer"
          >
            Close
          </button>
        </div>

        {/* Body */}
        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-6">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading check history...
            </div>
          ) : error ? (
            <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700">
              {error}
            </div>
          ) : checks.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No checks recorded yet for this website.
            </div>
          ) : (
            <>
              {/* Visual Response-Time Bar Graph */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Response Latency Trend (Last {chronologicalChecks.length} Checks)
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    Peak: {maxLatency} ms
                  </span>
                </div>

                <div className="h-28 flex items-end gap-1.5 pt-4">
                  {chronologicalChecks.map((check) => {
                    const heightPct = Math.max(
                      12,
                      Math.round((check.responseTime / maxLatency) * 100)
                    );
                    const barColor =
                      check.status === 'UP'
                        ? 'bg-emerald-500'
                        : check.status === 'SLOW'
                        ? 'bg-amber-500'
                        : 'bg-red-500';

                    return (
                      <div
                        key={check._id}
                        title={`${check.status} • ${check.responseTime}ms • ${new Date(
                          check.checkedAt
                        ).toLocaleTimeString()}`}
                        className="flex-1 h-full flex items-end group"
                      >
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full rounded-t transition-all duration-300 group-hover:opacity-80 ${barColor}`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Detailed Check History Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Latency</th>
                      <th className="py-3 px-4 font-semibold">HTTP Code</th>
                      <th className="py-3 px-4 font-semibold">Checked At</th>
                      <th className="py-3 px-4 font-semibold">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {checks.map((check) => (
                      <tr key={check._id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4">
                          <StatusBadge status={check.status} />
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-800">
                          {check.responseTime} ms
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-600">
                          {check.statusCode ?? '—'}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 text-xs">
                          {new Date(check.checkedAt).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-red-600">
                          {check.errorDetails || 'OK'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}