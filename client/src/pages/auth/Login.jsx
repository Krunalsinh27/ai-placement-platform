import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { GraduationCap, Mail, Lock, ArrowRight, ShieldCheck, User, Building2, AlertCircle, Compass, Clock } from 'lucide-react';
import toast from 'react-hot-toast';

let DevQuickCredentials = null;
if (import.meta.env.DEV) {
  DevQuickCredentials = ({ onFill }) => (
    <div className="mt-6 pt-5 border-t border-slate-100">
      <p className="text-center text-xs font-medium text-slate-500 mb-2">
        Quick Test Credentials:
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => onFill('superadmin@portal.com', 'Super@12345')}
          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors"
          title="Superadmin"
        >
          <ShieldCheck className="w-3 h-3 text-rose-600" />
          <span>Superadmin</span>
        </button>
        <button
          type="button"
          onClick={() => onFill('aspirant@portal.com', 'Aspirant@123')}
          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100 transition-colors"
          title="Prospective Student"
        >
          <Compass className="w-3 h-3 text-teal-600" />
          <span>Aspirant</span>
        </button>
        <button
          type="button"
          onClick={() => onFill('admin@college.com', 'Admin@123')}
          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition-colors"
          title="NIT Delhi TPO"
        >
          <ShieldCheck className="w-3 h-3" />
          <span>NITD TPO</span>
        </button>
        <button
          type="button"
          onClick={() => onFill('tpo.pict@college.com', 'Admin@123')}
          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors"
          title="PICT Pune TPO"
        >
          <ShieldCheck className="w-3 h-3" />
          <span>PICT TPO</span>
        </button>
        <button
          type="button"
          onClick={() => onFill('recruiter@google.com', 'Recruiter@123')}
          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 transition-colors"
          title="Google Recruiter"
        >
          <Building2 className="w-3 h-3" />
          <span>Recruiter</span>
        </button>
        <button
          type="button"
          onClick={() => onFill('analyst@portal.com', 'Analyst@123')}
          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
          title="Placement Analyst"
        >
          <ShieldCheck className="w-3 h-3" />
          <span>Analyst</span>
        </button>
        <button
          type="button"
          onClick={() => onFill('aarav.sharma1@college.com', 'Student@123')}
          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
          title="Sample Student"
        >
          <User className="w-3 h-3" />
          <span>Student</span>
        </button>
      </div>
    </div>
  );
}

const Login = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { login } = useAuth();

  const [formData, setFormData] = useState({
    email: location.state?.verifiedEmail || '',
    password: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [unverifiedEmail, setUnverifiedEmail] = useState(null);
  const [unapprovedNotice, setUnapprovedNotice] = useState(null);
  const [sendingVerifyNow, setSendingVerifyNow] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (unapprovedNotice) {
      setUnapprovedNotice(null);
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.email.trim()) {
      newErrors.email = 'Email address is required';
    } else if (!/^\S+@\S+\.\S+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setUnverifiedEmail(null);
    setUnapprovedNotice(null);
    try {
      const data = await login(formData.email.trim(), formData.password);
      toast.success(`Welcome back, ${data.user.name}!`);

      // Redirect based on role
      let redirectPath = location.state?.from?.pathname;
      if (!redirectPath) {
        if (data.user.role === 'superadmin') {
          redirectPath = '/superadmin/dashboard';
        } else if (data.user.role === 'aspirant') {
          redirectPath = '/aspirant/explore';
        } else if (['admin', 'tpo'].includes(data.user.role)) {
          redirectPath = '/admin/dashboard';
        } else if (data.user.role === 'recruiter') {
          redirectPath = '/recruiter/dashboard';
        } else if (data.user.role === 'analyst') {
          redirectPath = '/analyst/dashboard';
        } else {
          redirectPath = '/student/dashboard';
        }
      }
      navigate(redirectPath, { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed. Please check your credentials.';
      toast.error(msg);
      if (err.response?.data?.unverified) {
        setUnverifiedEmail(err.response.data.email || formData.email.trim());
      }
      if (err.response?.data?.unapproved) {
        setUnapprovedNotice({
          message: err.response.data.message,
          collegeName: err.response.data.collegeName,
          role: err.response.data.role,
          whatNext:
            err.response.data.whatNext ||
            (err.response.data.role === 'tpo'
              ? 'An existing TPO from your college will review and approve your account. Once approved, you can log in immediately.'
              : err.response.data.role === 'student'
              ? 'Your college Training & Placement Office will verify your student credentials and activate your placement portal account.'
              : 'Your account is pending review by the system administrator.'),
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyNow = async () => {
    const targetEmail = unverifiedEmail || formData.email.trim();
    if (!targetEmail) return;
    setSendingVerifyNow(true);
    try {
      await api.post('/auth/resend-otp', {
        email: targetEmail.toLowerCase(),
        purpose: 'verify_email',
      });
      toast.success('Fresh verification code sent to your inbox!');
      navigate('/verify-email', { state: { email: targetEmail } });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send verification code');
      navigate('/verify-email', { state: { email: targetEmail } });
    } finally {
      setSendingVerifyNow(false);
    }
  };

  // Helper quick-fill credentials for demo / quick test
  const fillCredentials = (email, password) => {
    setFormData({ email, password });
    setErrors({});
  };

  const inputClass = (hasError) =>
    `block w-full pl-10 pr-3 py-2.5 text-sm rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-rose-300 focus:ring-rose-500/30 focus:border-rose-500'
        : 'border-slate-300 focus:ring-brand-500/30 focus:border-brand-600'
    }`;

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Brand panel */}
      <aside className="hidden lg:flex flex-col justify-between bg-brand-900 text-white px-12 py-12 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        <div className="relative flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-brand-700">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span className="text-lg font-semibold tracking-tight">Placement Portal</span>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight">
            One place for the whole campus hiring cycle.
          </h1>
          <ul className="mt-8 space-y-5 text-sm text-brand-100">
            <li className="flex gap-3">
              <User className="h-5 w-5 shrink-0 text-brand-300" />
              <span>
                <strong className="block font-semibold text-white">Students</strong>
                Apply with one resume, take tests and track every round.
              </span>
            </li>
            <li className="flex gap-3">
              <ShieldCheck className="h-5 w-5 shrink-0 text-brand-300" />
              <span>
                <strong className="block font-semibold text-white">Placement officers</strong>
                Approve drives, run the pipeline and export reports.
              </span>
            </li>
            <li className="flex gap-3">
              <Building2 className="h-5 w-5 shrink-0 text-brand-300" />
              <span>
                <strong className="block font-semibold text-white">Recruiters</strong>
                Post requirements, rank applicants and send offers.
              </span>
            </li>
          </ul>
        </div>

        <p className="relative text-xs text-brand-200/80">
          &copy; {new Date().getFullYear()} Placement Portal
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex min-h-screen flex-col justify-center px-6 py-12 sm:px-12 lg:min-h-0">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">Placement Portal</span>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in</h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Use the email address registered with your college or company.
          </p>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit} noValidate>
            {/* Email Field */}
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                Email address
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  id="login-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="name@college.com"
                  className={inputClass(errors.email)}
                />
              </div>
              {errors.email && (
                <p className="mt-1 text-xs font-medium text-rose-600">{errors.email}</p>
              )}
            </div>

            {/* Unverified Email Alert & Verify Now action */}
            {unverifiedEmail && (
              <div className="flex flex-col justify-between gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 sm:flex-row sm:items-center">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold">Email not verified yet</p>
                    <p className="text-[11px] text-amber-700">Please verify your email address to log in.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleVerifyNow}
                  disabled={sendingVerifyNow}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 self-start rounded-md bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-50 sm:self-auto"
                >
                  <span>{sendingVerifyNow ? 'Sending code...' : 'Verify now'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Unapproved Account Notice with What Happens Next */}
            {unapprovedNotice && (
              <div className="space-y-2.5 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold leading-snug text-amber-950">Approval pending</p>
                    <p className="mt-1 text-xs leading-relaxed text-amber-800">{unapprovedNotice.message}</p>
                  </div>
                </div>
                <div className="-mx-4 -mb-4 rounded-b-lg border-t border-amber-200 bg-amber-100/60 px-4 py-2.5">
                  <p className="text-[11px] font-medium text-amber-900">
                    <span className="mr-1.5 font-semibold uppercase tracking-wider text-amber-950">What happens next:</span>
                    <span className="text-amber-800">{unapprovedNotice.whatNext}</span>
                  </p>
                </div>
              </div>
            )}

            {/* Password Field */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-sm font-medium text-brand-700 hover:text-brand-800 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  id="login-password"
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  className={inputClass(errors.password)}
                />
              </div>
              {errors.password && (
                <p className="mt-1 text-xs font-medium text-rose-600">{errors.password}</p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:ring-offset-2 disabled:opacity-60"
            >
              {isSubmitting ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <>
                  <span>Sign in</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Credential Helpers (Development only, stripped in production build) */}
          {import.meta.env.DEV && DevQuickCredentials && (
            <DevQuickCredentials onFill={fillCredentials} />
          )}

          <p className="mt-8 text-sm text-slate-600">
            New here?{' '}
            <Link to="/register" className="font-medium text-brand-700 hover:text-brand-800 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
};

export default Login;

