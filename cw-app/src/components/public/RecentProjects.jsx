import { ArrowRight, MapPin, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../lib/axios";
import { getStoredUser, isAuthenticated } from "../../utils/authUtils";

/* ------------------------------------------------------------------ *
 * CONFIG
 * ------------------------------------------------------------------ */
const RECENT_ENDPOINT = "/projects/recent";
const BROWSE_ALL_PATH = "/projects";
const LOGIN_PATH = "/Login";
const SIGNUP_PATH = "/Sign-up/contractor";
const CONTRACTOR_DASHBOARD_PATH = "/ContractorDashboard";
const CURRENCY = "Rs.";

// Photos are saved by multer and served statically from /uploads on the API
// server. Set VITE_API_ORIGIN (e.g. http://localhost:5000) if your API runs on a
// different origin than the one derived from api.defaults.baseURL.
const API_ORIGIN =
  import.meta.env?.VITE_API_ORIGIN ||
  (api.defaults.baseURL
    ? new URL(api.defaults.baseURL, window.location.origin).origin
    : window.location.origin);

// Where an "Apply" click ends up. The dashboard reads ?apply=<id> and opens
// that project's detail page, which already has the quotation flow.
const applyDestination = (projectId) =>
  `${CONTRACTOR_DASHBOARD_PATH}?apply=${encodeURIComponent(projectId)}`;

/* ------------------------------------------------------------------ *
 * Helpers
 * ------------------------------------------------------------------ */

function photoUrl(photo) {
  if (!photo?.fileName) return "";
  return `${API_ORIGIN}/uploads/${encodeURIComponent(photo.fileName)}`;
}

function extractList(json) {
  if (Array.isArray(json)) return json;
  const candidates = [json?.projects, json?.data, json?.data?.projects, json?.results];
  return candidates.find(Array.isArray) ?? [];
}

function normalizeProject(p) {
  return {
    id: p._id ?? p.id,
    title: p.title ?? "Untitled project",
    // The painting form saves its single "Location / Area" in `address`,
    // so fall back to it when city/province are empty.
    location: [p.city, p.province].filter(Boolean).join(", ") || p.address || "",
    budget: { min: p.budgetMin, max: p.budgetMax },
    serviceType: p.projectType ?? "",
    description: p.shortDescription ?? p.description ?? "",
    postedAt: p.createdAt ?? null,
    status: p.status ?? "open",
    photo: photoUrl(p.photos?.[0]),
  };
}

const nf = new Intl.NumberFormat("en-IN");

function formatBudget(budget) {
  if (budget === null || budget === undefined || budget === "") return "";
  if (typeof budget === "number") return `${CURRENCY} ${nf.format(budget)}`;
  if (typeof budget === "object" && (budget.min != null || budget.max != null)) {
    const { min, max } = budget;
    // Show a range only when min and max differ; otherwise a single number.
    if (min != null && max != null && min !== max) {
      return `${CURRENCY} ${nf.format(min)} – ${nf.format(max)}`;
    }
    return `${CURRENCY} ${nf.format(min ?? max)}`;
  }
  const asNumber = Number(budget);
  return Number.isFinite(asNumber) ? `${CURRENCY} ${nf.format(asNumber)}` : String(budget);
}

function formatPosted(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const days = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (days <= 0) return "Posted today";
  if (days === 1) return "Posted yesterday";
  if (days < 7) return `Posted ${days} days ago`;
  return `Posted ${date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })}`;
}

function statusKey(status) {
  return String(status).trim().toLowerCase().replace(/[\s-]+/g, "_");
}

/* ------------------------------------------------------------------ *
 * Pieces
 * ------------------------------------------------------------------ */

function ProjectCard({ project, notice, onApply }) {
  const canApply = statusKey(project.status) === "open";
  const budget = formatBudget(project.budget);
  const posted = formatPosted(project.postedAt);

  return (
    <article className="flex flex-col overflow-hidden rounded-md border border-[#E5E2DA] bg-white">
      {/* If the photo fails to load, the block is removed instead of showing
          a broken-image icon. The address that failed is written to the
          browser console so the cause can be found. */}
      {project.photo && (
        <div className="aspect-[16/10] w-full shrink-0 overflow-hidden bg-[#E8E5DC]">
          <img
            src={project.photo}
            alt={project.title}
            loading="lazy"
            onError={(e) => {
              console.warn(
                `[RecentProjects] Photo for "${project.title}" failed to load. Open this address in a new tab to see why:`,
                project.photo
              );
              e.currentTarget.parentElement.remove();
            }}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col p-5">
        <div className="cw-body flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-xs">
          {project.serviceType ? (
            <span className="rounded bg-[#D97745]/10 px-2 py-0.5 font-semibold text-[#A4501F]">
              {project.serviceType}
            </span>
          ) : (
            <span />
          )}
          {posted && <span className="text-[#777A72]">{posted}</span>}
        </div>

        <h3 className="cw-display mt-3 line-clamp-2 text-lg font-semibold leading-snug text-[#303A34]">
          {project.title}
        </h3>

        {project.description && (
          <p className="cw-body mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#777A72]">
            {project.description}
          </p>
        )}

        <p className="cw-body mt-3 flex items-center gap-1.5 text-sm text-[#777A72]">
          <MapPin size={15} className="shrink-0" aria-hidden="true" />
          <span className="truncate">{project.location || "Location not set"}</span>
        </p>

        <div className="mt-auto pt-5">
          <div className="flex items-center justify-between gap-3 border-t border-[#E5E2DA] pt-4">
            <div className="cw-body min-w-0">
              <p className="text-xs text-[#777A72]">Budget</p>
              <p className="truncate text-sm font-semibold text-[#303A34]">
                {budget || "Not specified"}
              </p>
            </div>

            {canApply && (
              <button
                type="button"
                onClick={onApply}
                className="cw-body shrink-0 rounded-md bg-[#244C3B] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1c3b2d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B]"
              >
                Apply
              </button>
            )}
          </div>
        </div>

        {notice && (
          <p role="status" className="cw-body mt-2 text-xs text-red-700">
            {notice}
          </p>
        )}
      </div>
    </article>
  );
}

function SkeletonCard() {
  return (
    <div
      className="flex animate-pulse flex-col overflow-hidden rounded-md border border-[#E5E2DA] bg-white"
      aria-hidden="true"
    >
      <div className="aspect-[16/10] w-full bg-[#E8E5DC]" />
      <div className="flex-1 p-5">
        <div className="h-5 w-20 rounded bg-[#E8E5DC]" />
        <div className="mt-4 h-5 w-5/6 rounded bg-[#E8E5DC]" />
        <div className="mt-2 h-4 w-2/3 rounded bg-[#E8E5DC]" />
        <div className="mt-6 h-4 w-1/2 rounded bg-[#E8E5DC]" />
        <div className="mt-6 h-9 rounded bg-[#E8E5DC]" />
      </div>
    </div>
  );
}

// Shown when a visitor who isn't logged in clicks Apply.
function LoginPrompt({ project, onLogin, onSignup, onClose }) {
  const primaryRef = useRef(null);

  useEffect(() => {
    primaryRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#303A34]/50 px-5"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cw-login-title"
        className="relative w-full max-w-md rounded-md border border-[#E5E2DA] bg-white p-6"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-md text-[#777A72] hover:bg-[#F7F5F0] hover:text-[#303A34]"
        >
          <X size={18} />
        </button>

        <h3 id="cw-login-title" className="cw-display text-xl font-semibold text-[#303A34]">
          Log in to apply
        </h3>
        <p className="cw-body mt-2 text-sm leading-relaxed text-[#777A72]">
          You need a contractor account to apply for
          {project?.title ? ` “${project.title}”` : " this project"}. Log in or create one, and
          you&rsquo;ll go straight to the project.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            ref={primaryRef}
            type="button"
            onClick={onLogin}
            className="cw-body flex-1 rounded-md bg-[#244C3B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1c3b2d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B]"
          >
            Log in
          </button>
          <button
            type="button"
            onClick={onSignup}
            className="cw-body flex-1 rounded-md border border-[#E5E2DA] px-4 py-2.5 text-sm font-semibold text-[#303A34] hover:border-[#244C3B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B]"
          >
            Create account
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Component
 * ------------------------------------------------------------------ */

export default function RecentProjects() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [loginFor, setLoginFor] = useState(null); // project shown in the login prompt
  const [notice, setNotice] = useState(null); // { id, message }

  const load = useCallback(async (signal) => {
    setStatus("loading");
    try {
      const res = await api.get(RECENT_ENDPOINT, { signal });
      const list = extractList(res.data).filter(Boolean).slice(0, 4);

      // Development only: say what the API sent for each project's photos, so a
      // missing photo can be traced in the browser console.
      if (import.meta.env?.DEV) {
        list.forEach((p) => {
          const photos = Array.isArray(p.photos)
            ? p.photos.length === 0
              ? "empty: no photo was saved with this project"
              : `${p.photos.length} saved, first file: ${p.photos[0]?.fileName ?? "(no fileName)"}`
            : "MISSING from the API response: add `photos` to the .select(...) in getRecentProjects";
          console.info(`[RecentProjects] "${p.title}" photos ->`, photos);
          if (p.photos?.[0]) console.info("   image address:", photoUrl(p.photos[0]));
        });
      }

      setProjects(list.map(normalizeProject));
      setStatus("ready");
    } catch (err) {
      if (err?.code === "ERR_CANCELED") return;
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function handleApply(project) {
    setNotice(null);

    // 1. Not logged in (or token expired) -> ask them to log in / sign up.
    if (!isAuthenticated()) {
      setLoginFor(project);
      return;
    }

    // 2. Logged in, but not as a contractor.
    if (getStoredUser()?.role !== "contractor") {
      setNotice({
        id: project.id,
        message: "Only contractor accounts can apply. Log in with a contractor account.",
      });
      return;
    }

    // 3. Contractor -> the dashboard opens this project and its quotation flow.
    navigate(applyDestination(project.id));
  }

  // After login/signup the visitor lands on the project, not back here.
  function goToAuth(path) {
    if (!loginFor?.id) {
      navigate(path);
      return;
    }
    const redirect = encodeURIComponent(applyDestination(loginFor.id));
    navigate(`${path}?redirect=${redirect}`);
  }

  return (
    <section
      id="recent-projects"
      className="scroll-mt-20 border-y border-[#E5E2DA] bg-[#E8E5DC] py-16 sm:py-20"
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-12 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="cw-body mb-4 flex items-center gap-3 text-sm font-medium text-[#777A72]">
              <span className="h-0.5 w-8 bg-[#D97745]" aria-hidden="true" />
              Latest requests
            </p>
            <h2 className="cw-display text-3xl font-bold tracking-tight text-[#303A34] sm:text-4xl">
              Recently Posted Projects
            </h2>
          </div>

          <a
            href={BROWSE_ALL_PATH}
            className="cw-body inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-[#244C3B] hover:underline"
          >
            View All Projects
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>

        {status === "loading" && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((n) => (
              <SkeletonCard key={n} />
            ))}
          </div>
        )}

        {status === "error" && (
          <div className="cw-body flex flex-col items-center gap-4 rounded-md border border-[#E5E2DA] bg-white px-6 py-12 text-center">
            <p className="text-sm text-[#777A72]">
              We couldn&rsquo;t load recent projects right now.
            </p>
            <button
              type="button"
              onClick={() => load()}
              className="inline-flex items-center gap-2 rounded-md border border-[#E5E2DA] px-4 py-2 text-sm font-semibold text-[#303A34] hover:border-[#244C3B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B]"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Try again
            </button>
          </div>
        )}

        {status === "ready" && projects.length === 0 && (
          <div className="cw-body rounded-md border border-[#E5E2DA] bg-white px-6 py-12 text-center text-sm text-[#777A72]">
            No projects have been posted yet.
          </div>
        )}

        {status === "ready" && projects.length > 0 && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {projects.map((project, i) => (
              <ProjectCard
                key={project.id ?? i}
                project={project}
                notice={notice && notice.id === project.id ? notice.message : null}
                onApply={() => handleApply(project)}
              />
            ))}
          </div>
        )}
      </div>

      {loginFor && (
        <LoginPrompt
          project={loginFor}
          onLogin={() => goToAuth(LOGIN_PATH)}
          onSignup={() => goToAuth(SIGNUP_PATH)}
          onClose={() => setLoginFor(null)}
        />
      )}
    </section>
  );
}