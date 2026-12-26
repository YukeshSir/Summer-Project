import React from "react";
import { HardHat } from "lucide-react";

const NotFound = () => {
  return (
    <section className="flex min-h-screen w-full items-center justify-center bg-[#F7F5F0] p-6">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      <div className="w-full max-w-md">

        {/* Logo */}
        <div className="mb-7 flex items-center justify-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#244C3B]">
            <HardHat size={19} className="text-white" strokeWidth={2.25} />
          </div>
          <span className="cw-display text-xl font-bold tracking-tight text-[#244C3B]">
            Build<span className="text-[#D97745]">Connect</span>
          </span>
        </div>

        <div className="rounded-md border border-[#E5E2DA] bg-white p-8 text-center">

          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-md bg-[#E8E5DC] text-[#244C3B]">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.35-4.35" />
              <path d="M8.5 11h5" />
            </svg>
          </div>

          <p className="cw-body flex items-center justify-center gap-3 text-[13px] font-semibold uppercase tracking-[0.15em] text-[#777A72]">
            <span className="h-0.5 w-6 bg-[#D97745]" aria-hidden="true" />
            Error 404
            <span className="h-0.5 w-6 bg-[#D97745]" aria-hidden="true" />
          </p>
          <h1 className="cw-display mt-2 text-[26px] font-bold text-[#303A34]">
            Page not found
          </h1>
          <p className="cw-body mb-6 mt-2 text-[13.5px] leading-relaxed text-[#777A72]">
            The page you&apos;re looking for doesn&apos;t exist or may have
            been moved.
          </p>

          <div className="space-y-3">
            <a
              href="/"
              className="cw-body block w-full rounded-md bg-[#244C3B] py-3.5 text-[14.5px] font-semibold text-white transition-colors hover:bg-[#1c3b2d]"
            >
              Back to home
            </a>
            <a
              href="/login"
              className="cw-body block w-full rounded-md border-[1.5px] border-[#E5E2DA] bg-white py-3.5 text-[14.5px] font-semibold text-[#303A34] transition-colors hover:border-[#244C3B]"
            >
              Sign in
            </a>
          </div>

          <p className="cw-body mt-5 text-center text-[13px] text-[#777A72]">
            Need help?{" "}
            <a
              href="/support"
              className="font-semibold text-[#244C3B] hover:underline"
            >
              Contact support
            </a>
          </p>
        </div>
      </div>
    </section>
  );
};

export default NotFound;