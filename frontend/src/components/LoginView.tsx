import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, KeyRound, User } from 'lucide-react';

interface LoginViewProps {
  onLogin: (username: string, password: string) => Promise<void>;
}

export function LoginView({ onLogin }: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Enter your college-issued Roll No / Login ID and password.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onLogin(username, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-[#F7F6F3] px-4 py-12 text-neutral-950">
      {/* Subtle geometric pastel accents inspired by the reference theme */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#E5DFF7]/70"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 top-1/4 h-56 w-56 rounded-full bg-[#D8EFE9]/70"
      />

      <div className="relative mx-auto w-full max-w-[420px] space-y-6">
        {/* Brand Header */}
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0B0B0D] text-white shadow-lg">
            <span className="text-lg font-extrabold tracking-tight">OP</span>
          </div>
          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-neutral-950">
            Outpass.
          </h1>
        </div>

        {/* Login Card */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-3xl border border-neutral-200/80 bg-white p-6 shadow-[0_20px_50px_-20px_rgba(11,11,13,0.12)] sm:p-7"
          noValidate
        >
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="college-username" className="block text-xs font-semibold text-neutral-700">
              College Roll No / Login ID
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <input
                id="college-username"
                type="text"
                autoComplete="username"
                placeholder="Enter your Roll No / Login ID"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="min-h-[48px] w-full rounded-2xl border border-neutral-200 bg-[#F7F6F3] pl-10 pr-3.5 text-sm text-neutral-950 placeholder:text-neutral-400 transition focus:border-neutral-950 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="college-password" className="block text-xs font-semibold text-neutral-700">
              College Portal Password
            </label>
            <div className="relative">
              <KeyRound
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <input
                id="college-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-[48px] w-full rounded-2xl border border-neutral-200 bg-[#F7F6F3] pl-10 pr-11 text-sm text-neutral-950 placeholder:text-neutral-400 transition focus:border-neutral-950 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#0B0B0D] px-5 text-sm font-semibold text-white shadow-md transition hover:bg-neutral-800 active:scale-[0.99] disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Sign in to Portal'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <div className="text-center text-xs text-neutral-500">
          <span>crafted by sonu</span>
        </div>
      </div>
    </div>
  );
}
