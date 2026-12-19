import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Logo from '@/components/base/Logo';
import apiClient from '@/services/api/apiClient';

function FloatingOrbs() {
  return (
    <>
      <div className="absolute top-[-10%] left-[-5%] w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none animate-float-line-1"
        style={{ background: 'oklch(var(--accent-500)/0.04)' }} />
      <div className="absolute bottom-[-15%] right-[-10%] w-[450px] h-[450px] rounded-full blur-[120px] pointer-events-none animate-float-line-2"
        style={{ background: 'oklch(var(--primary-500)/0.03)' }} />
    </>
  );
}

const requirements = [
  { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { label: 'One uppercase letter (A-Z)', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter (a-z)', test: (p: string) => /[a-z]/.test(p) },
  { label: 'One number (0-9)', test: (p: string) => /[0-9]/.test(p) },
  { label: 'One special character (!@#$%^&*)', test: (p: string) => /[!@#$%^&*]/.test(p) },
];

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [strength, setStrength] = useState(0);

  const handlePasswordChange = (val: string) => {
    setPassword(val);
    let s = 0;
    if (val.length >= 8) s++;
    if (/[A-Z]/.test(val)) s++;
    if (/[a-z]/.test(val)) s++;
    if (/[0-9]/.test(val)) s++;
    if (/[!@#$%^&*]/.test(val)) s++;
    setStrength(s);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    if (strength < 3) { setError('Password is too weak. Add uppercase letters, numbers, and symbols.'); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    
    const email = sessionStorage.getItem('ss_reset_email');
    if (!email) {
      setError('Session expired or invalid reset request. Please request a new recovery email.');
      return;
    }

    setLoading(true);
    try {
      // Call backend reset-password endpoint to update user password
      await apiClient('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      // Clear reset state on success
      sessionStorage.removeItem('ss_reset_email');
      sessionStorage.removeItem('ss_otp_code');

      setSuccess(true);
      setLoading(false);
    } catch (err: any) {
      const msg = err.message || '';
      if (msg.toLowerCase().includes('no account') || msg.toLowerCase().includes('not found') || msg.toLowerCase().includes('sign up')) {
        setError('No account exists with this email address. Please sign up to create a new account.');
      } else if (msg.toLowerCase().includes('configuration') || msg.toLowerCase().includes('contact support')) {
        setError('Server configuration error. Please contact support or try again later.');
      } else {
        setError(msg || 'Failed to reset password. Please try again.');
      }
      setLoading(false);
    }
  };

  const strengthColors = ['#ed2f2f', '#ed2f2f', '#eb7623', '#e89200', '#039e5b', '#039e5b'];
  const strengthLabels = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very strong'];

  return (
    <div className="min-h-screen flex relative overflow-hidden" style={{ background: 'oklch(var(--background-50))' }}>
      <FloatingOrbs />

      {/* Left: Branding */}
      <div className="hidden lg:flex flex-col justify-between w-[44%] shrink-0 p-12 xl:p-16 relative z-10"
        style={{ borderRight: '1px solid oklch(var(--background-200)/0.3)' }}>
        <div>
          <Logo size="lg" className="mb-16" />

          <div className="max-w-[420px]">
            <h1 className="text-[44px] xl:text-[52px] font-bold leading-[1.08] mb-6 tracking-tight font-heading text-foreground-50">
              New password,<br />
              <span className="gradient-text-accent">new start.</span>
            </h1>
            <p className="text-[15px] leading-relaxed text-foreground-400 max-w-[380px] mb-10">
              Choose a strong, unique password you haven&apos;t used before. A good password keeps your trading account and funds secure.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground-500 mb-2">Password requirements</p>
            {requirements.map((req) => {
              const met = req.test(password);
              return (
                <div key={req.label} className="flex items-center gap-3 py-2 px-3 rounded-xl transition-all duration-300"
                  style={{ background: met ? 'oklch(var(--accent-500)/0.06)' : 'oklch(var(--background-100)/0.3)' }}>
                  <i className={`text-sm ${met ? 'ri-checkbox-circle-fill' : 'ri-checkbox-blank-circle-line'}`}
                    style={{ color: met ? '#00E676' : 'oklch(var(--foreground-600))' }} />
                  <span className="text-[12px] transition-colors duration-300"
                    style={{ color: met ? 'oklch(var(--foreground-300))' : 'oklch(var(--foreground-500))' }}>
                    {req.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3 p-4 rounded-2xl"
          style={{ background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' }}>
          <i className="ri-shield-check-line text-base text-foreground-500" />
          <p className="text-[12px] text-foreground-500">
            Your password is <strong className="text-foreground-300">end-to-end encrypted</strong> and never stored in plain text.
          </p>
        </div>
      </div>

      {/* Right: Form */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 lg:px-16 relative z-10">
        <div className="w-full max-w-[400px]">
          <div className="lg:hidden text-center mb-10 flex justify-center">
            <Logo size="md" className="mb-8" />
          </div>

          {success ? (
            <div className="text-center animate-scale-in">
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6"
                style={{ background: 'oklch(var(--accent-500)/0.08)' }}>
                <i className="ri-check-double-fill text-2xl text-accent-400" />
              </div>
              <h2 className="text-[28px] font-bold mb-3 tracking-tight font-heading text-foreground-50">All set!</h2>
              <p className="text-[14px] leading-relaxed mb-8 text-foreground-400">
                Your password has been updated. Sign in with your new password to access your dashboard.
              </p>
              <Link to="/auth/login"
                className="w-full py-3 text-[14px] font-semibold rounded-xl transition-all duration-300 flex items-center justify-center gap-2 whitespace-nowrap"
                style={{ background: 'oklch(var(--primary-500))', color: '#fff' }}>
                Sign in <i className="ri-arrow-right-line" />
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-9">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-5"
                  style={{ background: 'oklch(var(--accent-500)/0.08)' }}>
                  <i className="ri-lock-password-line text-xl text-accent-400" />
                </div>
                <h2 className="text-[32px] font-bold mb-2 tracking-tight font-heading text-foreground-50">New password</h2>
                <p className="text-[14px] text-foreground-400">Create a strong password for your account.</p>
              </div>

              {error && (
                <div className="mb-5 p-3.5 rounded-xl flex items-start gap-3 text-[13px] animate-slide-up"
                  style={{ background: 'oklch(var(--danger-500)/0.06)', border: '1px solid oklch(var(--danger-500)/0.12)', color: 'oklch(var(--danger-400))' }}>
                  <i className="ri-error-warning-line text-base shrink-0 mt-px" />
                  <span className="leading-relaxed">
                    {error}
                    {(error.toLowerCase().includes('sign up') || error.toLowerCase().includes('no account')) && (
                      <>
                        {' '}
                        <a href="/auth/register?plan=trial" className="underline underline-offset-2 font-semibold hover:opacity-80 transition-opacity">
                          Sign up here →
                        </a>
                      </>
                    )}
                  </span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-[13px] font-medium mb-2 text-foreground-300">New password</label>
                  <div className="relative group">
                    <i className="ri-lock-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                    <input type={showPassword ? 'text' : 'password'} value={password}
                      onChange={(e) => handlePasswordChange(e.target.value)} placeholder="Min. 8 characters" required minLength={8}
                      name="ss-user-new-password" autoComplete="off"
                      className="w-full py-2.5 pl-10 pr-12 text-[14px] font-medium rounded-xl transition-all duration-200 outline-none"
                      style={{
                        background: 'oklch(var(--background-100))',
                        border: '1.5px solid oklch(var(--background-200)/0.5)',
                        color: 'oklch(var(--foreground-50))',
                      } as React.CSSProperties}
                      onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)'; }}
                      onBlur={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; }} />
                    <button type="button" onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors text-foreground-500 hover:text-foreground-300">
                      <i className={`${showPassword ? 'ri-eye-off-line' : 'ri-eye-line'} text-base`} />
                    </button>
                  </div>
                  {password.length > 0 && (
                    <div className="mt-2.5 p-3 rounded-2xl border border-background-200/40 bg-background-100/40 space-y-2.5 animate-slide-up">
                      <div>
                        <div className="flex gap-1.5 mb-1.5">
                          {[1, 2, 3, 4, 5].map((i) => (
                            <div key={i} className="flex-1 h-1 rounded-full transition-all duration-300"
                              style={{
                                background: i <= strength ? strengthColors[strength] : 'oklch(var(--background-300))',
                                boxShadow: i <= strength ? `0 0 6px ${strengthColors[strength]}40` : 'none',
                              }} />
                          ))}
                        </div>
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-foreground-500">Password strength:</span>
                          <span className="font-semibold" style={{ color: strengthColors[strength] }}>
                            {strengthLabels[strength]}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 pt-2 border-t border-background-200/30">
                        {requirements.map((req) => {
                          const met = req.test(password);
                          return (
                            <div key={req.label} className="flex items-center gap-1.5 text-[11px]">
                              <i className={`${met ? 'ri-checkbox-circle-fill text-[#018a48]' : 'ri-close-circle-line text-foreground-500'} text-xs shrink-0`} />
                              <span className={met ? 'text-foreground-200 font-medium' : 'text-foreground-500'}>
                                {req.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[13px] font-medium mb-2 text-foreground-300">Confirm password</label>
                  <div className="relative group">
                    <i className="ri-lock-password-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                    <input type={showConfirm ? 'text' : 'password'} value={confirm}
                      onChange={(e) => setConfirm(e.target.value)} placeholder="Re-enter password" required
                      name="ss-user-confirm-new-password" autoComplete="off"
                      className="w-full py-2.5 pl-10 pr-12 text-[14px] font-medium rounded-xl transition-all duration-200 outline-none"
                      style={{
                        background: 'oklch(var(--background-100))',
                        border: '1.5px solid oklch(var(--background-200)/0.5)',
                        color: 'oklch(var(--foreground-50))',
                      } as React.CSSProperties}
                      onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)'; }}
                      onBlur={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; }} />
                    <button type="button" onClick={() => setShowConfirm(!showConfirm)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors text-foreground-500 hover:text-foreground-300">
                      <i className={`${showConfirm ? 'ri-eye-off-line' : 'ri-eye-line'} text-base`} />
                    </button>
                  </div>
                  {confirm && (
                    <p className="text-[11px] font-medium mt-1.5" style={{ color: password === confirm ? '#00E676' : '#FF4D6D' }}>
                      {password === confirm ? (
                        <><i className="ri-check-line mr-1" />Passwords match</>
                      ) : (
                        <><i className="ri-close-line mr-1" />Passwords do not match</>
                      )}
                    </p>
                  )}
                </div>

                <button type="submit" disabled={loading}
                  className="w-full py-3 text-[14px] font-semibold rounded-xl transition-all duration-300 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                  style={{
                    background: loading ? 'oklch(var(--accent-600))' : 'oklch(var(--accent-500))',
                    color: '#000',
                    opacity: loading ? 0.7 : 1,
                  }}
                  onMouseEnter={(e) => { if (!loading) e.currentTarget.style.background = 'oklch(var(--accent-600))'; }}
                  onMouseLeave={(e) => { if (!loading) e.currentTarget.style.background = 'oklch(var(--accent-500))'; }}>
                  {loading ? (
                    <><i className="ri-loader-4-line animate-spin" />Updating...</>
                  ) : (
                    <>Reset password <i className="ri-arrow-right-line" /></>
                  )}
                </button>
              </form>
            </>
          )}

          <p className="text-center text-[13px] mt-8 text-foreground-500">
            <Link to="/auth/login" className="text-foreground-400 hover:text-foreground-300 font-medium transition-colors inline-flex items-center gap-1.5">
              <i className="ri-arrow-left-line text-xs" />
              Back to sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}