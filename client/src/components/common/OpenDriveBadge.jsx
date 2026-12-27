import { Globe2 } from 'lucide-react';

/** Small pill that marks something as coming from an open, all-colleges drive. */
export default function OpenDriveBadge({ label = 'Open to all colleges', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200 ${className}`}
    >
      <Globe2 className="w-3 h-3" aria-hidden="true" />
      {label}
    </span>
  );
}
