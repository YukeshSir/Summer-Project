import { ArrowRight, BadgeCheck, HardHat, MapPin, RefreshCw, Star } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../lib/axios";

// ---------------------------------------------------------------------------
// "Find Trusted Contractors" landing page section (sits after Popular Services).
// Data comes from the public endpoint GET /users/featured, which only returns
// safe public fields. Every card links to the contractor's public profile.
// ---------------------------------------------------------------------------

const FEATURED_ENDPOINT = "/users/featured";
const PROFILE_PATH = (id) => `/contractors/${id}`;
const MAX_SERVICE_CHIPS = 3;

// Profile photos are saved by multer and served from /uploads on the API server.
// Set VITE_API_ORIGIN (e.g. http://localhost:9005) if the API is on a different origin
// than api.defaults.baseURL.
const API_ORIGIN =
  import.meta.env?.VITE_API_ORIGIN ||
  (api.defaults.baseURL
    ? new URL(api.defaults.baseURL, window.location.origin).origin
    : window.location.origin);

const imageUrl = (fileName) =>
  fileName ? `${API_ORIGIN}/uploads/${encodeURIComponent(fileName)}` : "";

const TYPE_LABELS = {
  individual: "Individual",
  team: "Team",
  company: "Company",
};

function extractList(json) {
  if (Array.isArray(json)) return json;
  return [json?.data, json?.contractors, json?.results].find(Array.isArray) ?? [];
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Highest average rating first. Ties go to the contractor with more reviews, and
// contractors with no reviews yet come last.
const ratingOf = (c) => (c.rating?.count > 0 ? Number(c.rating.average) : -1);
const reviewsOf = (c) => c.rating?.count || 0;
function sortByRating(list) {
  return [...list].sort((a, b) => ratingOf(b) - ratingOf(a) || reviewsOf(b) - reviewsOf(a));
}

// yearsExperience is stored as the low end of the band chosen in the profile form
// (0, 1, 3, 6, 11), so show the band itself. Matches ContractorProfile.jsx.
function experienceLabel(years) {
  if (typeof years !== "number") return "";
  if (years < 1) return "Less than 1 year";
  if (years <= 2) return "1–2 years";
  if (years <= 5) return "3–5 years";
  if (years <= 10) return "6–10 years";
  return "More than 10 years";
}

/* ------------------------------------------------------------------ *
 * Pieces
 * ------------------------------------------------------------------ */

// Profile photo or team photograph. Falls back to the first letter of the name
// when there is no photo or the file can't be loaded.
function Avatar({ src, name }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className="cw-display flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-[#244C3B] text-2xl font-semibold text-white"
        aria-hidden="true"
      >
        {name?.trim()?.charAt(0)?.toUpperCase() || <HardHat size={24} />}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-16 w-16 shrink-0 rounded-md bg-[#E8E5DC] object-cover"
    />
  );
}

function ContractorCard({ contractor: c }) {
  const typeLabel = TYPE_LABELS[c.contractorType] ?? "Individual";
  const shownServices = c.services.slice(0, MAX_SERVICE_CHIPS);
  const extraServices = c.services.length - shownServices.length;

  // Only facts that are actually available are shown.
  const facts = [];
  const experience = experienceLabel(c.yearsExperience);
  if (experience) facts.push(`${experience} experience`);
  if (c.completedProjects > 0) {
    facts.push(`${plural(c.completedProjects, "completed project", "completed projects")}`);
  }

  return (
    <Link
      to={PROFILE_PATH(c.id)}
      aria-label={`View profile of ${c.name}`}
      className="group flex flex-col rounded-md border border-[#E5E2DA] bg-[#F7F5F0] p-5 transition-colors hover:border-[#244C3B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B]"
    >
      {/* Profile information */}
      <div className="flex items-start gap-4">
        <Avatar src={imageUrl(c.image)} name={c.name} />
        <div className="min-w-0 flex-1">
          <h3 className="cw-display truncate text-lg font-semibold text-[#303A34]">{c.name}</h3>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="cw-body rounded bg-white px-2 py-0.5 text-xs font-semibold text-[#244C3B] ring-1 ring-[#E5E2DA]">
              {typeLabel}
            </span>
            {/* Only shown when the contractor has actually been verified */}
            {c.verified && (
              <span className="cw-body inline-flex items-center gap-1 text-xs font-semibold text-[#244C3B]">
                <BadgeCheck size={14} aria-hidden="true" />
                Verified
              </span>
            )}
          </div>

          {c.location && (
            <p className="cw-body mt-1.5 flex items-center gap-1.5 text-sm text-[#777A72]">
              <MapPin size={13} className="shrink-0 text-[#D97745]" aria-hidden="true" />
              <span className="truncate">{c.location}</span>
            </p>
          )}
        </div>
      </div>

      <p className="cw-body mt-4 line-clamp-3 text-sm leading-relaxed text-[#555A52]">{c.bio}</p>

      {/* Professional information */}
      {shownServices.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Main services">
          {shownServices.map((service) => (
            <li
              key={service}
              className="cw-body rounded-full bg-[#D97745]/10 px-2.5 py-1 text-xs font-medium text-[#B35A2C]"
            >
              {service}
            </li>
          ))}
          {extraServices > 0 && (
            <li className="cw-body rounded-full bg-white px-2.5 py-1 text-xs font-medium text-[#777A72] ring-1 ring-[#E5E2DA]">
              +{extraServices} more
            </li>
          )}
        </ul>
      )}

      {(facts.length > 0 || c.rating) && (
        <div className="cw-body mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#E5E2DA] pt-4 text-[13px] text-[#555A52]">
          {/* Only shown when genuine reviews exist */}
          {c.rating && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#303A34]">
              <Star size={14} className="fill-[#D97745] text-[#D97745]" aria-hidden="true" />
              {c.rating.average.toFixed(1)}
              <span className="font-normal text-[#777A72]">
                ({plural(c.rating.count, "review", "reviews")})
              </span>
            </span>
          )}
          {facts.map((fact) => (
            <span key={fact}>{fact}</span>
          ))}
        </div>
      )}

      {/* Action. The whole card is the link, so this is styled as a button. */}
      <span className="cw-body mt-5 inline-flex items-center justify-center gap-2 rounded-md bg-[#244C3B] px-5 py-2.5 text-sm font-semibold text-white transition-colors group-hover:bg-[#1c3b2d]">
        View Profile
        <ArrowRight
          size={14}
          aria-hidden="true"
          className="transition-transform group-hover:translate-x-0.5"
        />
      </span>
    </Link>
  );
}

function SkeletonCard() {
  return (
    <div
      className="animate-pulse rounded-md border border-[#E5E2DA] bg-[#F7F5F0] p-5"
      aria-hidden="true"
    >
      <div className="flex items-start gap-4">
        <div className="h-16 w-16 rounded-md bg-[#E8E5DC]" />
        <div className="flex-1 space-y-2.5 pt-1">
          <div className="h-4 w-2/3 rounded bg-[#E8E5DC]" />
          <div className="h-3 w-1/3 rounded bg-[#E8E5DC]" />
          <div className="h-3 w-1/2 rounded bg-[#E8E5DC]" />
        </div>
      </div>
      <div className="mt-5 space-y-2">
        <div className="h-3 w-full rounded bg-[#E8E5DC]" />
        <div className="h-3 w-full rounded bg-[#E8E5DC]" />
        <div className="h-3 w-3/4 rounded bg-[#E8E5DC]" />
      </div>
      <div className="mt-6 h-10 w-full rounded-md bg-[#E8E5DC]" />
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Section
 * ------------------------------------------------------------------ */

export default function FindContractors() {
  const [contractors, setContractors] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error

  const load = useCallback(async (signal) => {
    setStatus("loading");
    try {
      const res = await api.get(FEATURED_ENDPOINT, { signal });
      setContractors(sortByRating(extractList(res.data).filter((c) => c?.id)));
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

  // Nothing to show yet: leave the section out instead of showing an empty block.
  if (status === "ready" && contractors.length === 0) return null;

  return (
    <section id="contractors" className="scroll-mt-20 bg-white py-16 sm:py-20">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-12 grid gap-5 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <p className="cw-body mb-4 flex items-center gap-3 text-sm font-medium text-[#777A72]">
              <span className="h-0.5 w-8 bg-[#D97745]" aria-hidden="true" />
              Hire with confidence
            </p>
            <h2 className="cw-display text-3xl font-bold tracking-tight text-[#303A34] sm:text-4xl">
              Find Trusted Contractors
            </h2>
          </div>
          <p className="cw-body text-sm leading-relaxed text-[#777A72] sm:text-base lg:col-span-5 lg:col-start-8">
            Individual contractors and teams ready for small construction, repair, and renovation
            jobs. Check their experience and reviews before you decide.
          </p>
        </div>

        {status === "loading" && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((n) => (
              <SkeletonCard key={n} />
            ))}
          </div>
        )}

        {status === "error" && (
          <div className="cw-body flex flex-col items-center gap-4 rounded-md border border-[#E5E2DA] bg-[#F7F5F0] px-6 py-12 text-center">
            <p className="text-sm text-[#777A72]">We couldn&rsquo;t load contractors right now.</p>
            <button
              type="button"
              onClick={() => load()}
              className="inline-flex items-center gap-2 rounded-md border border-[#E5E2DA] bg-white px-4 py-2 text-sm font-semibold text-[#303A34] hover:border-[#244C3B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B]"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Try again
            </button>
          </div>
        )}

        {status === "ready" && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {contractors.map((contractor) => (
              <ContractorCard key={contractor.id} contractor={contractor} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}