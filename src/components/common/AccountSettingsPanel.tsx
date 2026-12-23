import {KeyRound} from 'lucide-react';
import React, {useState} from 'react';
import {useApp} from '../../contexts/AppContext';
import {apiFetch} from '../../services/api';

// Shared account & password security panel used across Admin, Teacher, Student, and Parent portals
export const AccountSettingsPanel: React.FC = () => {
  const {user, logout, notify} = useApp();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      notify('error', 'New password and confirmation do not match.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({currentPassword, newPassword}),
      });
      notify('success', 'Password updated securely.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#171717]">Account &amp; Password Settings</h1>
        <p className="text-xs text-neutral-500 mt-0.5">
          Manage your GTC portal credentials and session security.
        </p>
      </div>

      <div className="rounded-xl bg-white border border-neutral-200 p-6 grid sm:grid-cols-2 gap-4 text-xs">
        <div>
          <p className="text-neutral-500">Full Name</p>
          <p className="mt-1 text-sm font-bold text-[#171717]">{user?.fullName}</p>
        </div>
        <div>
          <p className="text-neutral-500">Portal Login ID</p>
          <p className="mt-1 text-sm font-mono font-bold text-[#171717]">@{user?.username}</p>
        </div>
        <div>
          <p className="text-neutral-500">Assigned Role</p>
          <p className="mt-1 text-sm font-semibold capitalize text-[#25A444]">{user?.role}</p>
        </div>
        <div>
          <p className="text-neutral-500">Email</p>
          <p className="mt-1 text-sm text-[#171717]">{user?.email || 'Not configured'}</p>
        </div>
      </div>

      <form onSubmit={handleChangePassword} className="rounded-xl bg-white border border-neutral-200 p-6 space-y-4">
        <h2 className="text-base font-bold text-[#171717] flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#39C95A]" />
          <span>Update Portal Password</span>
        </h2>
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">Current Password *</label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">New Password (min 6 chars) *</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">Confirm New Password *</label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="flex items-center justify-between pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#39C95A] px-5 py-2.5 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
          >
            {saving ? 'Updating...' : 'Save New Password'}
          </button>
          <button
            type="button"
            onClick={logout}
            className="rounded-lg border border-[#A31C1B] px-4 py-2 text-xs font-bold text-[#A31C1B] hover:bg-[#A31C1B] hover:text-white transition"
          >
            Sign Out Now
          </button>
        </div>
      </form>
    </div>
  );
};
