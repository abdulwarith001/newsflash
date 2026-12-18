import Link from 'next/link';

export default function NotFound() {
  return (
    <main
      className="flex min-h-dvh flex-col items-center justify-center px-6 py-16 text-center"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      <div className="max-w-md space-y-4">
        <p className="nf-dateline-mark text-base">Dispatch not found</p>
        <h1 className="font-editorial text-4xl font-bold leading-tight tracking-tight">
          This desk route does not exist
        </h1>
        <p className="text-base leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          The page you requested could not be located. Return to the live Nigeria map to browse
          all 36 states, FCT, and 774 local government areas.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-lg px-5 py-2.5 text-sm font-semibold transition-opacity duration-200 hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-text)',
            }}
          >
            Return to Nigeria Desk
          </Link>
        </div>
      </div>
    </main>
  );
}
