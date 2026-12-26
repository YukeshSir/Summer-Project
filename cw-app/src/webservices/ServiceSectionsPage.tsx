import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  ChevronDown,
  ClipboardList,
  Check,
  MapPin,
  Star,
  UserCheck,
  Users,
  User,
  Search,
  type LucideIcon,
} from "lucide-react";
import type { ServiceData } from "../data/services"
import type { ContractorSummary, ProjectSummary } from "../data/serviceListings"

// Design tokens (same as the landing page):
//   cream #F7F5F0   white #FFFFFF   sand #E8E5DC   border #E5E2DA
//   green #244C3B (hover #1c3b2d)   orange accent #D97745 (text #A4501F)
//   ink #303A34     muted #777A72

/* ---------- fonts ---------- */

// Every other page ships its own <style> with these two classes. This file uses
// them too (cw-display / cw-body) but never defined them, so headings fell back
// to the browser default. Injected once, no matter how many sections render.
if (typeof document !== "undefined" && !document.getElementById("cw-fonts")) {
  const el = document.createElement("style");
  el.id = "cw-fonts";
  el.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
    .cw-display { font-family: 'Archivo', sans-serif; }
    .cw-body { font-family: 'Inter', sans-serif; }
  `;
  document.head.appendChild(el);
}

/* ---------- shared helpers ---------- */

function isLoggedIn() {
  try {
    return !!localStorage.getItem("token");
  } catch {
    return false;
  }
}

/** Same rule as the existing pages: logged-out users go to Login and come back to the form. */
export function PostProjectButton({
  path,
  children,
  variant = "primary",
}: {
  path: string;
  children: ReactNode;
  variant?: "primary" | "onDark";
}) {
  const navigate = useNavigate();
  const style =
    variant === "onDark"
      ? "bg-[#F7F5F0] text-[#244C3B] hover:bg-white focus-visible:outline-white"
      : "bg-[#244C3B] text-white hover:bg-[#1c3b2d] focus-visible:outline-[#244C3B]";
  return (
    <a
      href={path}
      onClick={(e) => {
        e.preventDefault();
        navigate(isLoggedIn() ? path : `/Login?redirect=${encodeURIComponent(path)}`);
      }}
      className={`inline-flex items-center justify-center gap-2 rounded-md px-6 py-3 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${style}`}
    >
      {children}
      <ArrowRight size={16} aria-hidden="true" />
    </a>
  );
}

function Img({
  src,
  alt,
  Icon,
  className = "",
}: {
  src?: string;
  alt: string;
  Icon: LucideIcon;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-[#E8E5DC] ${className}`}
      >
        <Icon size={32} className="text-[#244C3B]" aria-hidden="true" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}

/** Small orange line + label above a heading, like the home page sections. */
function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="cw-body mb-4 flex items-center gap-3 text-sm font-medium text-[#777A72]">
      <span className="h-0.5 w-8 bg-[#D97745]" aria-hidden="true" />
      {children}
    </p>
  );
}

const TONES = {
  cream: "bg-[#F7F5F0]",
  white: "bg-white",
  sand: "bg-[#E8E5DC]",
} as const;

function Section({
  eyebrow,
  title,
  intro,
  action,
  tone = "cream",
  children,
}: {
  eyebrow?: string;
  title: string;
  intro?: string;
  action?: ReactNode;
  tone?: keyof typeof TONES;
  children: ReactNode;
}) {
  return (
    <section className={`cw-body ${TONES[tone]}`}>
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
            <h2 className="cw-display text-3xl font-bold tracking-tight text-[#303A34] sm:text-4xl">
              {title}
            </h2>
            {intro && <p className="mt-3 text-base leading-relaxed text-[#777A72]">{intro}</p>}
          </div>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}

function SampleBadge() {
  return (
    <p className="mb-4 inline-block rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
      Sample data (development only)
    </p>
  );
}

const sectionLink =
  "inline-flex items-center gap-1.5 text-sm font-semibold text-[#244C3B] hover:underline";

/* ---------- hero ---------- */

export function ServiceHero({ service }: { service: ServiceData }) {
  const Icon = service.icon;
  return (
    <header className="cw-body bg-[#F7F5F0]">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-2 md:items-center md:gap-14 md:py-20">
        <div>
          <Eyebrow>Our services</Eyebrow>
          <h1 className="cw-display text-4xl font-bold leading-tight tracking-tight text-[#303A34] sm:text-5xl">
            {service.heading}
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-[#777A72] sm:text-lg">
            {service.description}
          </p>
          <ul className="mt-6 flex flex-wrap gap-2" aria-label="Related categories">
            {service.tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full bg-[#D97745]/10 px-3 py-1 text-xs font-medium text-[#A4501F]"
              >
                {tag}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <PostProjectButton path={service.requestPath}>Post a Project</PostProjectButton>
            <Link
              to={`/contractors?service=${service.slug}`}
              className="inline-flex items-center justify-center rounded-md border border-[#E5E2DA] bg-white px-6 py-3 text-sm font-semibold text-[#303A34] transition-colors hover:border-[#244C3B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B]"
            >
              Explore Contractors
            </Link>
          </div>
        </div>
        <div className="aspect-[4/3] overflow-hidden rounded-md border border-[#E5E2DA] bg-[#E8E5DC]">
          <Img
            src={service.heroImage}
            alt={`${service.name} work in progress`}
            Icon={Icon}
            className="h-full w-full"
          />
        </div>
      </div>
    </header>
  );
}

/* ---------- content sections ---------- */

export function ServiceOverview({ service }: { service: ServiceData }) {
  return (
    <Section eyebrow="Overview" title="About this service" tone="white">
      <div className="max-w-3xl space-y-4 text-base leading-relaxed text-[#777A72]">
        {service.about.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
    </Section>
  );
}

export function ServiceTypes({ service }: { service: ServiceData }) {
  return (
    <Section
      eyebrow="Common jobs"
      title="Types of work"
      intro={`Common ${service.name.toLowerCase()} jobs you can request.`}
    >
      <ul className="grid gap-5 sm:grid-cols-2">
        {service.workTypes.map((t) => {
          const Icon = t.icon;
          return (
            <li
              key={t.title}
              className="flex items-start gap-4 rounded-md border border-[#E5E2DA] bg-white p-5 transition-colors hover:border-[#244C3B]"
            >
              {t.image ? (
                <img
                  src={t.image}
                  alt={t.title}
                  className="h-16 w-16 shrink-0 rounded-md object-cover"
                />
              ) : (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[#244C3B]">
                  <Icon size={20} className="text-white" aria-hidden="true" />
                </span>
              )}
              <div>
                <h3 className="cw-display text-lg font-semibold text-[#303A34]">{t.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[#777A72]">{t.description}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

export function ServiceInclusions({ service }: { service: ServiceData }) {
  return (
    <Section eyebrow="Scope of work" title="What's included" tone="white">
      <ul className="grid max-w-4xl gap-x-10 sm:grid-cols-2">
        {service.included.map((item) => (
          <li key={item} className="flex items-start gap-3 border-b border-[#E5E2DA] py-3.5">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#244C3B]">
              <Check size={13} strokeWidth={3} className="text-white" aria-hidden="true" />
            </span>
            <span className="text-[15px] font-medium leading-snug text-[#303A34]">{item}</span>
          </li>
        ))}
      </ul>
      <p className="mt-8 max-w-4xl rounded-md border border-[#E5E2DA] bg-[#F7F5F0] p-4 text-sm leading-relaxed text-[#777A72]">
        {service.scopeNote}
      </p>
    </Section>
  );
}

const steps: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: ClipboardList,
    title: "Post your requirements",
    text: "Describe the work you need, the location and your timeline.",
  },
  {
    icon: Search,
    title: "Compare contractors",
    text: "Explore suitable professionals and review their quotations.",
  },
  {
    icon: UserCheck,
    title: "Choose your contractor",
    text: "Discuss the work and finalize an agreement.",
  },
];

export function HowItWorks() {
  return (
    <Section eyebrow="The process" title="How it works" tone="sand">
      <ol className="grid gap-8 md:grid-cols-3 md:gap-0 md:divide-x md:divide-[#244C3B]/15">
        {steps.map((s, i) => {
          const Icon = s.icon;
          return (
            <li key={s.title} className="md:px-8 md:first:pl-0 md:last:pr-0">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-[#244C3B]">
                  <Icon size={19} className="text-white" aria-hidden="true" />
                </span>
                <span className="cw-display text-2xl font-bold text-[#D97745]">0{i + 1}</span>
              </div>
              <h3 className="cw-display mt-5 text-lg font-semibold text-[#303A34]">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#777A72]">{s.text}</p>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

/* ---------- data-driven sections ---------- */

export function RelatedProjects({
  service,
  projects,
  isSample,
}: {
  service: ServiceData;
  projects: ProjectSummary[];
  isSample: boolean;
}) {
  return (
    <Section
      eyebrow="Recent work"
      title="Previous projects"
      tone="white"
      action={
        <Link to={`/projects?service=${service.slug}`} className={sectionLink}>
          View All Projects <ArrowRight size={14} aria-hidden="true" />
        </Link>
      }
    >
      {isSample && projects.length > 0 && <SampleBadge />}
      {projects.length === 0 ? (
        <p className="rounded-md border border-dashed border-[#CFCBBE] bg-[#F7F5F0] p-6 text-sm text-[#777A72]">
          No completed {service.name.toLowerCase()} projects have been published yet.
        </p>
      ) : (
        <ul className="grid gap-6 md:grid-cols-3">
          {projects.map((p) => (
            <li
              key={p.id}
              className="flex flex-col overflow-hidden rounded-md border border-[#E5E2DA] bg-[#F7F5F0]"
            >
              {p.image && (
                <Img src={p.image} alt={p.title} Icon={service.icon} className="h-40 w-full" />
              )}
              <div className="flex flex-1 flex-col p-5">
                <h3 className="cw-display text-lg font-semibold text-[#303A34]">{p.title}</h3>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#777A72]">
                  <MapPin size={12} className="text-[#D97745]" aria-hidden="true" /> {p.location}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[#777A72]">{p.description}</p>
                <Link
                  to={`/projects/${p.id}`}
                  className="mt-auto pt-5 text-sm font-semibold text-[#244C3B] hover:underline"
                >
                  View Project
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export function RecommendedContractors({
  service,
  contractors,
  isSample,
}: {
  service: ServiceData;
  contractors: ContractorSummary[];
  isSample: boolean;
}) {
  return (
    <Section
      eyebrow="Hire with confidence"
      title="Recommended contractors"
      intro={`Contractors who specialize in ${service.name.toLowerCase()}.`}
      action={
        <Link to={`/contractors?service=${service.slug}`} className={sectionLink}>
          Explore Contractors <ArrowRight size={14} aria-hidden="true" />
        </Link>
      }
    >
      {isSample && contractors.length > 0 && <SampleBadge />}
      {contractors.length === 0 ? (
        <p className="rounded-md border border-dashed border-[#CFCBBE] bg-white p-6 text-sm text-[#777A72]">
          No contractors are listed for this service yet. Post a project and contractors can
          send you quotations.
        </p>
      ) : (
        <ul className="grid gap-6 md:grid-cols-3">
          {contractors.map((c) => {
            const TypeIcon = c.type === "Team" ? Users : User;
            return (
              <li
                key={c.id}
                className="flex flex-col rounded-md border border-[#E5E2DA] bg-white p-5"
              >
                <div className="flex items-start gap-4">
                  {c.photo ? (
                    <img src={c.photo} alt="" className="h-14 w-14 shrink-0 rounded-md object-cover" />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-[#244C3B]">
                      <TypeIcon size={22} className="text-white" aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <h3 className="cw-display truncate text-lg font-semibold text-[#303A34]">
                      {c.name}
                    </h3>
                    <span className="mt-1.5 inline-block rounded bg-[#F7F5F0] px-2 py-0.5 text-xs font-semibold text-[#244C3B] ring-1 ring-[#E5E2DA]">
                      {c.type}
                    </span>
                  </div>
                </div>

                <p className="mt-4 flex items-center gap-1.5 text-sm text-[#777A72]">
                  <MapPin size={13} className="shrink-0 text-[#D97745]" aria-hidden="true" />
                  <span className="truncate">{c.location}</span>
                </p>
                <p className="mt-3">
                  <span className="inline-block rounded-full bg-[#D97745]/10 px-2.5 py-1 text-xs font-medium text-[#A4501F]">
                    {c.specialization}
                  </span>
                </p>

                {/* Only rendered when real values exist */}
                {(c.rating !== undefined && !!c.reviewCount) || c.verified ? (
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#E5E2DA] pt-4 text-[13px]">
                    {c.rating !== undefined && !!c.reviewCount && (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#303A34]">
                        <Star size={14} className="fill-[#D97745] text-[#D97745]" aria-hidden="true" />
                        {c.rating.toFixed(1)}
                        <span className="font-normal text-[#777A72]">({c.reviewCount} reviews)</span>
                      </span>
                    )}
                    {c.verified && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#244C3B]">
                        <BadgeCheck size={14} aria-hidden="true" /> Verified
                      </span>
                    )}
                  </div>
                ) : null}

                {c.workPreview && c.workPreview.length > 0 && (
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {c.workPreview.slice(0, 3).map((src) => (
                      <img
                        key={src}
                        src={src}
                        alt=""
                        loading="lazy"
                        className="aspect-square rounded-md object-cover"
                      />
                    ))}
                  </div>
                )}

                <Link
                  to={`/contractors/${c.id}`}
                  className="mt-5 inline-flex items-center justify-center gap-2 rounded-md bg-[#244C3B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1c3b2d]"
                >
                  View Profile
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

export function ServiceFAQs({ service }: { service: ServiceData }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <Section eyebrow="Questions" title="Frequently asked questions" tone="white">
      <div className="max-w-3xl divide-y divide-[#E5E2DA] rounded-md border border-[#E5E2DA] bg-white">
        {service.faqs.map((f, i) => {
          const isOpen = open === i;
          return (
            <div key={f.question}>
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-${i}`}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-[#303A34] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#244C3B]"
                >
                  {f.question}
                  <ChevronDown
                    size={18}
                    aria-hidden="true"
                    className={`shrink-0 text-[#777A72] transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
              </h3>
              {isOpen && (
                <p id={`faq-${i}`} className="px-5 pb-5 text-sm leading-relaxed text-[#777A72]">
                  {f.answer}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}

export function ServiceCTA({ service }: { service: ServiceData }) {
  // Light closing band (sand) with a green button.
  return (
    <section className="cw-body border-y border-[#E5E2DA] bg-[#E8E5DC]">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-5 py-14 sm:px-8 md:flex-row md:items-center">
        <div className="max-w-xl">
          <span className="mb-4 block h-0.5 w-8 bg-[#D97745]" aria-hidden="true" />
          <h2 className="cw-display text-3xl font-bold tracking-tight text-[#303A34] sm:text-4xl">
            Ready to Start Your Project?
          </h2>
          <p className="mt-3 text-base text-[#777A72]">
            Connect with suitable professionals and get your work started with BuildConnect.
          </p>
        </div>
        <PostProjectButton path={service.requestPath}>
          Post Your Project
        </PostProjectButton>
      </div>
    </section>
  );
}