import React from 'react';
import { Building2, GraduationCap, ShieldCheck, User } from 'lucide-react';

const audiences = [
  { icon: User, title: 'Students', text: 'Apply with one resume, take tests and track every round.' },
  { icon: ShieldCheck, title: 'Placement officers', text: 'Approve drives, run the pipeline and export reports.' },
  { icon: Building2, title: 'Recruiters', text: 'Post requirements, rank applicants and send offers.' },
];

/**
 * Shared layout for the public auth pages (login, register).
 * Brand panel on large screens, form area on the right. `width` controls the form column.
 */
const AuthShell = ({ children, width = 'max-w-sm' }) => (
  <div className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
    <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand-900 px-12 py-12 text-white lg:sticky lg:top-0 lg:flex lg:h-screen">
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
          {audiences.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3">
              <Icon className="h-5 w-5 shrink-0 text-brand-300" />
              <span>
                <strong className="block font-semibold text-white">{title}</strong>
                {text}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-xs text-brand-200/80">
        &copy; {new Date().getFullYear()} Placement Portal
      </p>
    </aside>

    <main className="flex min-h-screen flex-col px-6 py-10 sm:px-12 lg:min-h-0">
      <div className={`m-auto w-full ${width}`}>
        <div className="mb-8 flex items-center gap-2.5 lg:hidden">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span className="text-lg font-semibold tracking-tight text-slate-900">Placement Portal</span>
        </div>
        {children}
      </div>
    </main>
  </div>
);

export default AuthShell;
