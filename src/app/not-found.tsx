import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 text-center text-ink">
      <p className="font-mono text-xs uppercase tracking-widest text-neon">404 · Route Not Found</p>
      <h1 className="mt-2 font-display text-2xl font-bold text-white">
        Ops Route Does Not Exist
      </h1>
      <p className="mt-2 max-w-md text-xs text-ink-muted">
        Check the route path or return to the PRISMX · OPS Command Center.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-ops bg-neon px-4 py-2 text-xs font-semibold text-black hover:bg-neon-hover"
      >
        Back to Command Center
      </Link>
    </div>
  );
}
