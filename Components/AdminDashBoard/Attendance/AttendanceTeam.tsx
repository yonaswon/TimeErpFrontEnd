'use client';

import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Link as LinkIcon,
  Unlink,
  CheckCircle2,
  XCircle,
  Truck,
  UserX,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import api from '../../../api';
import { AttendanceUserItem } from './attendanceTypes';
import { ConnectEmployeeModal } from './ConnectEmployeeModal';

interface AttendanceTeamProps {
  onRefreshSummary?: () => void;
}

export const AttendanceTeam: React.FC<AttendanceTeamProps> = ({
  onRefreshSummary,
}) => {
  const [users, setUsers] = useState<AttendanceUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [connectingEmployee, setConnectingEmployee] = useState<AttendanceUserItem | null>(null);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await api.get('/lead/attendance/users/');
      const activeUsers = (resp.data.users || []).filter(
        (u: AttendanceUserItem) => !u.is_hidden
      );
      setUsers(activeUsers);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to load attendance users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleToggleAssembly = async (emp: AttendanceUserItem) => {
    setActionInProgress(`assembly-${emp.zkt_user_id}`);
    try {
      await api.patch(`/lead/attendance/users/${emp.zkt_user_id}/`, {
        is_assembly_team: !emp.is_assembly_team,
      });

      setUsers((prev) =>
        prev.map((u) =>
          u.zkt_user_id === emp.zkt_user_id ? { ...u, is_assembly_team: !u.is_assembly_team } : u
        )
      );
      if (onRefreshSummary) onRefreshSummary();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update assembly flag');
    } finally {
      setActionInProgress(null);
    }
  };

  const handleRemove = async (emp: AttendanceUserItem) => {
    const label = emp.name || emp.name_in_zkt || `User #${emp.zkt_user_id}`;
    if (
      !confirm(
        `Remove ${label} from the active attendance team? You can restore them from the Removed tab.`
      )
    ) {
      return;
    }

    setActionInProgress(`remove-${emp.zkt_user_id}`);
    try {
      await api.patch(`/lead/attendance/users/${emp.zkt_user_id}/`, {
        is_hidden: true,
      });

      setUsers((prev) => prev.filter((u) => u.zkt_user_id !== emp.zkt_user_id));
      if (onRefreshSummary) onRefreshSummary();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to remove employee');
    } finally {
      setActionInProgress(null);
    }
  };

  const handleDisconnect = async (emp: AttendanceUserItem) => {
    if (!confirm(`Are you sure you want to disconnect ${emp.name || emp.name_in_zkt || emp.zkt_user_id} from ${emp.connected_user?.full_name || emp.connected_user?.telegram_user_name || emp.connected_user?.username}?`)) {
      return;
    }

    setActionInProgress(`disconnect-${emp.zkt_user_id}`);
    try {
      await api.post('/lead/attendance/users/disconnect/', {
        zkt_user_id: emp.zkt_user_id,
      });

      fetchUsers();
      if (onRefreshSummary) onRefreshSummary();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to disconnect user');
    } finally {
      setActionInProgress(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = searchTerm.toLowerCase();
    return (
      (u.name && u.name.toLowerCase().includes(q)) ||
      (u.name_in_zkt && u.name_in_zkt.toLowerCase().includes(q)) ||
      u.zkt_user_id.toLowerCase().includes(q) ||
      (u.connected_user?.full_name && u.connected_user.full_name.toLowerCase().includes(q)) ||
      (u.connected_user?.telegram_user_name && u.connected_user.telegram_user_name.toLowerCase().includes(q)) ||
      (u.connected_user?.username && u.connected_user.username.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-4">
      {/* Header & Filter Controls */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" />
            Biometric Team & Identity Connections
          </h3>
          <p className="text-xs text-slate-400">
            Active biometric employees only. Link physical IDs to ERP/Telegram accounts and manage Assembly/Delivery policy flags.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search staff or ERP user..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 w-full"
            />
          </div>
          <button
            onClick={fetchUsers}
            title="Refresh team"
            className="p-1.5 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-lg text-slate-400 hover:text-slate-200 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-950/60 border border-rose-800 rounded-xl text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Team Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-950/60 text-slate-400 border-b border-slate-800 font-medium">
                <th className="py-3 px-4">Biometric Employee</th>
                <th className="py-3 px-4">ERP Connection</th>
                <th className="py-3 px-4">Roles</th>
                <th className="py-3 px-4">Assembly Policy</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-emerald-500 mx-auto mb-2" />
                    Loading team directory...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    No employees matching search.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((emp) => (
                  <tr key={emp.zkt_user_id} className="hover:bg-slate-800/20 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-200">
                        {emp.name || emp.name_in_zkt || `User #${emp.zkt_user_id}`}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Biometric ID: {emp.zkt_user_id}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      {emp.connected && emp.connected_user ? (
                        <div className="space-y-0.5">
                          <div className="font-medium text-slate-100">
                            {emp.connected_user.full_name ||
                              emp.connected_user.telegram_user_name ||
                              emp.connected_user.username}
                          </div>
                          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-950/80 text-emerald-300 border border-emerald-800/60">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            <span>
                              @
                              {emp.connected_user.telegram_user_name ||
                                emp.connected_user.username}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-950/60 text-amber-400 border border-amber-800/50">
                          <XCircle className="w-3 h-3 text-amber-400" />
                          Not Connected
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      {emp.connected_user?.roles?.length ? (
                        <div className="flex flex-wrap gap-1">
                          {emp.connected_user.roles.map((r) => (
                            <span
                              key={r}
                              className="px-1.5 py-0.2 rounded text-[10px] bg-slate-950 text-sky-400 border border-slate-800"
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleToggleAssembly(emp)}
                        disabled={actionInProgress === `assembly-${emp.zkt_user_id}`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all border ${
                          emp.is_assembly_team
                            ? 'bg-sky-950/80 border-sky-600 text-sky-300 shadow-sm'
                            : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                        title="When enabled, employee checkouts auto-fill to 17:30 once any punch is recorded."
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>{emp.is_assembly_team ? 'Assembly (Auto 5:30)' : 'Standard Staff'}</span>
                      </button>
                    </td>

                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs bg-emerald-950/60 border border-emerald-800/60 text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Active</span>
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        {emp.connected ? (
                          <button
                            onClick={() => handleDisconnect(emp)}
                            disabled={actionInProgress === `disconnect-${emp.zkt_user_id}`}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-rose-950/80 hover:text-rose-300 border border-slate-700/60 rounded-lg text-slate-300 text-[11px] font-medium transition-colors inline-flex items-center gap-1"
                          >
                            <Unlink className="w-3 h-3" />
                            <span>Disconnect</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => setConnectingEmployee(emp)}
                            className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg text-[11px] font-semibold transition-colors shadow-sm inline-flex items-center gap-1"
                          >
                            <LinkIcon className="w-3 h-3" />
                            <span>Connect ERP</span>
                          </button>
                        )}
                        <button
                          onClick={() => handleRemove(emp)}
                          disabled={actionInProgress === `remove-${emp.zkt_user_id}`}
                          title="Remove from active attendance team"
                          className="px-2.5 py-1 bg-slate-950/60 hover:bg-rose-950/80 hover:text-rose-300 border border-slate-800 rounded-lg text-slate-400 text-[11px] font-medium transition-colors inline-flex items-center gap-1"
                        >
                          <UserX className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Connect Modal */}
      {connectingEmployee && (
        <ConnectEmployeeModal
          isOpen={!!connectingEmployee}
          employee={connectingEmployee}
          onClose={() => setConnectingEmployee(null)}
          onConnected={() => {
            fetchUsers();
            if (onRefreshSummary) onRefreshSummary();
          }}
        />
      )}
    </div>
  );
};
