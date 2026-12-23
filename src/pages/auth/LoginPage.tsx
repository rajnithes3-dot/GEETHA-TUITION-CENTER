import {ArrowLeft, Eye, EyeOff, GraduationCap, Lock, Shield, UserCheck, Users} from 'lucide-react';
import React, {useState} from 'react';
import {GtcLogo} from '../../components/GtcLogo';
import {useApp} from '../../contexts/AppContext';
import {apiFetch} from '../../services/api';
import type {AuthUser, UserRole} from '../../types/gtc';

const PORTAL_ROLES: Array<{role: UserRole; label: string; desc: string; icon: React.ReactNode}> = [
  {role: 'admin', label: 'Admin Login', desc: 'Full centre administration & Master Control', icon: <Shield className="h-4 w-4" />},
  {role: 'teacher', label: 'Teacher Login', desc: 'Assigned classes, attendance & marks entry', icon: <UserCheck className="h-4 w-4" />},
  {role: 'student', label: 'Student Login', desc: 'Attendance charts, question marks & rank cards', icon: <GraduationCap className="h-4 w-4" />},
  {role: 'parent', label: 'Parent Login', desc: 'Multi-child academic progress & leave requests', icon: <Users className="h-4 w-4" />},
];

export const LoginPage: React.FC<{onBack: () => void}> = ({onBack}) => {
  const {bootstrap, loginSuccess, notify} = useApp();
  const [selectedRole, setSelectedRole] = useState<UserRole>('admin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // First-run Admin setup fields (only when no Admin exists yet)
  const [setupFullName, setSetupFullName] = useState('GTC Administrator');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupEnvPasscode, setSetupEnvPasscode] = useState('');

  // Forgot password modal
  const [showForgot, setShowForgot] = useState(false);
  const [forgotId, setForgotId] = useState('');
  const [forgotSubmitting, setForgotSubmitting] = useState(false);

  const isFirstRunAdminSetup = selectedRole === 'admin' && bootstrap && !bootstrap.hasAdmin;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{token: string; expiresAt: number; user: AuthUser}>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({username, password, portalRole: selectedRole}),
      });
      notify('success', `Welcome back, ${res.user.fullName}.`);
      loginSuccess(res.token, res.expiresAt, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{token: string; expiresAt: number; user: AuthUser}>('/api/auth/setup-admin', {
        method: 'POST',
        body: JSON.stringify({
          username,
          fullName: setupFullName,
          email: setupEmail,
          password,
          envPasscode: setupEnvPasscode || undefined,
        }),
      });
      notify('success', 'Initial Admin account created and signed in.');
      loginSuccess(res.token, res.expiresAt, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin setup failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotSubmitting(true);
    try {
      const res = await apiFetch<{message: string}>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({username: forgotId, role: selectedRole}),
      });
      notify('success', res.message);
      setShowForgot(false);
      setForgotId('');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to send reset request.');
    } finally {
      setForgotSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#171717] flex flex-col">
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-neutral-300 hover:text-white transition"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Public Website</span>
        </button>
        <div className="flex items-center gap-2.5">
          <GtcLogo size="sm" />
          <span className="text-sm font-bold text-white hidden sm:inline">
            {bootstrap?.institution.name || 'Geetha Tuition Centre'}
          </span>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-4xl grid md:grid-cols-12 rounded-2xl overflow-hidden bg-white shadow-2xl border border-neutral-200">
          {/* Left Role Selection Panel */}
          <div className="md:col-span-5 bg-[#171717] text-white p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3">
                <GtcLogo size="md" />
                <div>
                  <h1 className="text-lg font-bold text-white leading-tight">GTC Portal Login</h1>
                  <p className="text-xs text-neutral-400">Academic Year {bootstrap?.institution.academicYear || '2026–2027'}</p>
                </div>
              </div>

              <p className="mt-6 text-xs font-semibold text-neutral-400">Select Your Portal</p>
              <div className="mt-3 space-y-2">
                {PORTAL_ROLES.map((item) => (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => {
                      setSelectedRole(item.role);
                      setError('');
                    }}
                    className={`w-full text-left rounded-xl p-3.5 border transition flex items-start gap-3 ${
                      selectedRole === item.role
                        ? 'bg-[#39C95A] text-[#171717] border-[#39C95A]'
                        : 'bg-white/5 text-neutral-200 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">{item.icon}</div>
                    <div>
                      <p className="text-sm font-bold leading-none">{item.label}</p>
                      <p
                        className={`mt-1 text-xs leading-snug ${
                          selectedRole === item.role ? 'text-[#171717]/80' : 'text-neutral-400'
                        }`}
                      >
                        {item.desc}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-white/10 flex items-center gap-2 text-xs text-neutral-400">
              <Lock className="h-3.5 w-3.5 text-[#39C95A] shrink-0" />
              <span>Role and active account status are verified strictly on the server.</span>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="md:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
            {isFirstRunAdminSetup ? (
              <form onSubmit={handleSetupAdmin} className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-[#39C95A]">First-Run Initial Setup</p>
                  <h2 className="mt-1 text-2xl font-extrabold text-[#171717]">Create Master Admin Account</h2>
                  <p className="mt-1.5 text-sm text-neutral-600">
                    No Admin account exists in this database yet. Set up your permanent Administrator Login ID and password to unlock the complete GTC Management System.
                  </p>
                </div>

                {error && (
                  <div className="rounded-lg bg-[#A31C1B]/10 border border-[#A31C1B]/30 px-4 py-3 text-xs font-medium text-[#A31C1B]">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Admin Full Name *</label>
                  <input
                    type="text"
                    required
                    value={setupFullName}
                    onChange={(e) => setSetupFullName(e.target.value)}
                    className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Admin Login ID / Username *</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. gtcadmin"
                    className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#39C95A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Admin Email (Optional)</label>
                  <input
                    type="email"
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    placeholder="geethatuitoncenter@gmail.com"
                    className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Choose Secure Password (min 6 chars) *</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create strong password"
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 pr-10 text-sm focus:border-[#39C95A] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-[#171717]"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                {bootstrap?.hasEnvAdminPasscode && (
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">Server Setup Passcode *</label>
                    <input
                      type="password"
                      required
                      value={setupEnvPasscode}
                      onChange={(e) => setSetupEnvPasscode(e.target.value)}
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-[#39C95A] py-3 text-sm font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
                >
                  {submitting ? 'Creating Admin Account...' : 'Complete Initial Admin Setup'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <p className="text-xs font-semibold text-[#39C95A]">Secure Authentication</p>
                  <h2 className="mt-1 text-2xl font-extrabold text-[#171717]">
                    {PORTAL_ROLES.find((r) => r.role === selectedRole)?.label}
                  </h2>
                  <p className="mt-1 text-sm text-neutral-600">
                    Sign in with the registered Login ID issued by Geetha Tuition Centre.
                  </p>
                </div>

                {error && (
                  <div className="rounded-lg bg-[#A31C1B]/10 border border-[#A31C1B]/30 px-4 py-3 text-xs font-medium text-[#A31C1B]">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Username or Registered Login ID</label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter Login ID or Email"
                    className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#39C95A] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-neutral-700">Password</label>
                    <button
                      type="button"
                      onClick={() => setShowForgot(true)}
                      className="text-xs font-medium text-[#A31C1B] hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 pr-10 text-sm focus:border-[#39C95A] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-[#171717]"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-[#39C95A] py-3 text-sm font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition disabled:opacity-60"
                >
                  {submitting ? 'Verifying Credentials...' : `Sign In to ${selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1)} Portal`}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgot && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <form onSubmit={handleForgotSubmit} className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl border border-neutral-200 space-y-4">
            <h3 className="text-base font-bold text-[#171717]">Request Password Reset</h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Enter your registered GTC Login ID. A reset request will be logged immediately for the Administrator to issue new credentials.
            </p>
            <input
              type="text"
              required
              value={forgotId}
              onChange={(e) => setForgotId(e.target.value)}
              placeholder="Registered Login ID"
              className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#39C95A] focus:outline-none"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForgot(false)}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-medium text-neutral-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={forgotSubmitting}
                className="rounded-lg bg-[#171717] px-4 py-2 text-xs font-semibold text-white"
              >
                {forgotSubmitting ? 'Sending...' : 'Notify Administrator'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
