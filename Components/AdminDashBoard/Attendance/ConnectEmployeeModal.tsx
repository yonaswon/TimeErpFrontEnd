'use client';

import React, { useState, useEffect } from 'react';
import { X, Search, Link as LinkIcon, AlertCircle, Check, UserCheck } from 'lucide-react';
import api from '../../../api';
import { AttendanceUserItem, ConnectableUser } from './attendanceTypes';

interface ConnectEmployeeModalProps {
  isOpen: boolean;
  employee: AttendanceUserItem | null;
  onClose: () => void;
  onConnected: () => void;
}

export const ConnectEmployeeModal: React.FC<ConnectEmployeeModalProps> = ({
  isOpen,
  employee,
  onClose,
  onConnected,
}) => {
  const [users, setUsers] = useState<ConnectableUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchConnectable = async (query = '') => {
    setLoading(true);
    setError(null);
    try {
      const resp = await api.get('/lead/attendance/users/connectable/', {
        params: { search: query },
      });
      setUsers(resp.data.users || []);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to load connectable users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && employee) {
      setSelectedUserId(null);
      setSearch('');
      setError(null);
      fetchConnectable('');
    }
  }, [isOpen, employee]);

  if (!isOpen || !employee) return null;

  const handleConnect = async () => {
    if (!selectedUserId) return;
    setSubmitting(true);
    setError(null);

    try {
      await api.post('/lead/attendance/users/connect/', {
        zkt_user_id: employee.zkt_user_id,
        user_id: selectedUserId,
      });

      onConnected();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to connect user');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-lg">
              <LinkIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Connect ERP User</h3>
              <p className="text-[11px] text-slate-400">
                Link Biometric Staff:{' '}
                <span className="text-emerald-400 font-medium">
                  {employee.name || employee.name_in_zkt || employee.zkt_user_id}
                </span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-3 flex-1 overflow-y-auto text-xs">
          {error && (
            <div className="p-3 bg-rose-950/60 border border-rose-800 rounded-xl text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search by name, Telegram username, or role..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                fetchConnectable(e.target.value);
              }}
              className="pl-9 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 w-full"
            />
          </div>

          <div className="text-[11px] text-slate-400">
            Select an ERP account to link with this biometric user. Only unconnected users are shown:
          </div>

          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {loading ? (
              <div className="py-8 text-center text-slate-500 flex flex-col items-center justify-center">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-emerald-500 mb-2" />
                Loading unconnected users...
              </div>
            ) : users.length === 0 ? (
              <div className="py-8 text-center text-slate-500">
                No unconnected ERP users found.
              </div>
            ) : (
              users.map((u) => {
                const isSelected = selectedUserId === u.id;
                return (
                  <div
                    key={u.id}
                    onClick={() => setSelectedUserId(u.id)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                      isSelected
                        ? 'bg-emerald-950/50 border-emerald-500 text-slate-100 shadow-sm'
                        : 'bg-slate-950/50 border-slate-800/80 text-slate-300 hover:bg-slate-800/30'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-slate-200">
                        {u.display_name || u.full_name || u.telegram_user_name || u.username}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5 flex-wrap">
                        {(u.telegram_user_name || u.username) && (
                          <span>@{u.telegram_user_name || u.username}</span>
                        )}
                        {u.roles?.length > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-sky-400">{u.roles.join(', ')}</span>
                          </>
                        )}
                      </div>
                    </div>
                    {isSelected && (
                      <div className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950/60 border-t border-slate-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConnect}
            disabled={!selectedUserId || submitting}
            className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-xs rounded-xl transition-colors shadow-sm flex items-center gap-1.5"
          >
            {submitting ? (
              <span className="flex items-center gap-1.5">
                <span className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-current" />
                Connecting...
              </span>
            ) : (
              <>
                <UserCheck className="w-4 h-4" />
                <span>Confirm Connection</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
