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
import type { ServiceData } from "../../data/services";
import type { ContractorSummary, ProjectSummary } from "../../data/serviceListings";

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
  const focus =
    variant === "onDark"
      ? "focus-visible:outline-white"
      : "focus-visible:outline-[#FF5A36]";
  return (
    <a
      href={path}
      onClick={(e) => {
        e.preventDefault();
        navigate(isLoggedIn() ? path : `/Login?redirect=${encodeURIComponent(path)}`);
      }}
      className={`inline-flex items-center justify-center gap-2 rounded-lg bg-[#FF5A36] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#e84a28] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${focus}`}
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
        className={`flex items-center justify-center bg-[#FF5A36]/10 ${className}`}
      >
        <Icon size={32} className="text-[#FF5A36]" aria-hidden="true" />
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

function Section({
  title,
  intro,
  action,
  tone = "light",
  children,
}: {
  title: string;
  intro?: string;
  action?: ReactNode;
  tone?: "light" | "white";
  children: ReactNode;
}) {
  return (
    <section className={tone === "white" ? "bg-white" : "bg-[#F8FAFC]"}>
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h2 className="cw-display text-2xl font-extrabold text-[#14161A] sm:text-3xl">
              {title}
            </h2>
            {intro && <p className="mt-2 text-base text-gray-600">{intro}</p>}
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

/* ---------- breadcrumb + hero ---------- */

export function Breadcrumb({ service }: { service: ServiceData }) {
  return (
    <nav aria-label="Breadcrumb" className="border-b border-gray-200 bg-white">
      <ol className="mx-auto flex max-w-6xl items-center gap-2 px-5 py-3 text-sm text-gray-500 sm:px-8">
        <li>
          <Link to="/" className="hover:text-[#FF5A36]">Home</Link>
        </li>
        <li aria-hidden="true">/</li>
        <li>
          <Link to="/#projects" className="hover:text-[#FF5A36]">Services</Link>
        </li>
        <li aria-hidden="true">/</li>
        <li aria-current="page" className="font-medium text-[#14161A]">
          {service.name}
        </li>
      </ol>
    </nav>
  );
}

export function ServiceHero({ service }: { service: ServiceData }) {
  const Icon = service.icon;
  return (
    <header className="bg-[#14161A]">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-2 md:items-center md:py-16">
        <div>
          <h1 className="cw-display text-3xl font-extrabold leading-tight text-white sm:text-4xl">
            {service.heading}
          </h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-gray-300">
            {service.description}
          </p>
          <ul className="mt-5 flex flex-wrap gap-2" aria-label="Related categories">
            {service.tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full border border-white/15 px-3 py-1 text-xs font-medium text-[#FF9B7F]"
              >
                {tag}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <PostProjectButton path={service.requestPath} variant="onDark">
              Post a Project
            </PostProjectButton>
            <Link
              to={`/contractors?service=${service.slug}`}
              className="inline-flex items-center justify-center rounded-lg border border-white/25 px-6 py-3 text-sm font-semibold text-white transition-colors hover:border-white/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Explore Contractors
            </Link>
          </div>
        </div>
        <div className="aspect-[4/3] overflow-hidden rounded-xl bg-white/5">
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
    <Section title="About this service" tone="white">
      <div className="max-w-3xl space-y-4 text-base leading-relaxed text-gray-600">
        {service.about.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
    </Section>
  );
}

export function ServiceTypes({ service }: { service: ServiceData }) {
  return (
    <Section title="Types of work" intro={`Common ${service.name.toLowerCase()} jobs you can request.`}>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {service.workTypes.map((t) => (
          <li
            key={t.title}
            className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm"
          >
            <Img src={t.image} alt={t.title} Icon={t.icon} className="h-36 w-full" />
            <div className="p-4">
              <h3 className="cw-display text-base font-extrabold text-[#14161A]">{t.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-gray-600">{t.description}</p>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function ServiceInclusions({ service }: { service: ServiceData }) {
  return (
    <Section title="What's included" tone="white">
      <ul className="grid max-w-3xl gap-3">
        {service.included.map((item) => (
          <li key={item} className="flex items-start gap-3">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FF5A36]/10">
              <Check size={14} className="text-[#FF5A36]" aria-hidden="true" />
            </span>
            <span className="text-base text-gray-700">{item}</span>
          </li>
        ))}
      </ul>
      <p className="mt-6 max-w-3xl rounded-lg border border-gray-200 bg-[#F8FAFC] p-4 text-sm leading-relaxed text-gray-600">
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
    <Section title="How it works">
      <ol className="grid gap-5 md:grid-cols-3">
        {steps.map((s, i) => {
          const Icon = s.icon;
          return (
            <li key={s.title} className="flex gap-4 rounded-xl border border-gray-200 bg-white p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#14161A]">
                <Icon size={20} className="text-[#FF9B7F]" aria-hidden="true" />
              </span>
              <div>
                <h3 className="cw-display text-base font-extrabold text-[#14161A]">
                  {i + 1}. {s.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-gray-600">{s.text}</p>
              </div>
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
      title="Previous projects"
      tone="white"
      action={
        <Link
          to={`/projects?service=${service.slug}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#FF5A36] hover:underline"
        >
          View All Projects <ArrowRight size={14} aria-hidden="true" />
        </Link>
      }
    >
      {isSample && projects.length > 0 && <SampleBadge />}
      {projects.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 p-6 text-sm text-gray-600">
          No completed {service.name.toLowerCase()} projects have been published yet.
        </p>
      ) : (
        <ul className="grid gap-5 md:grid-cols-3">
          {projects.map((p) => (
            <li key={p.id} className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
              <Img src={p.image} alt={p.title} Icon={service.icon} className="h-40 w-full" />
              <div className="flex flex-1 flex-col p-4">
                <h3 className="cw-display text-base font-extrabold text-[#14161A]">{p.title}</h3>
                <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                  <MapPin size={12} aria-hidden="true" /> {p.location}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-gray-600">{p.description}</p>
                <Link
                  to={`/projects/${p.id}`}
                  className="mt-auto pt-4 text-sm font-semibold text-[#FF5A36] hover:underline"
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
      title="Recommended contractors"
      intro={`Contractors who specialize in ${service.name.toLowerCase()}.`}
      action={
        <Link
          to={`/contractors?service=${service.slug}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#FF5A36] hover:underline"
        >
          Explore Contractors <ArrowRight size={14} aria-hidden="true" />
        </Link>
      }
    >
      {isSample && contractors.length > 0 && <SampleBadge />}
      {contractors.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-sm text-gray-600">
          No contractors are listed for this service yet. Post a project and contractors can
          send you quotations.
        </p>
      ) : (
        <ul className="grid gap-5 md:grid-cols-3">
          {contractors.map((c) => {
            const TypeIcon = c.type === "Team" ? Users : User;
            return (
              <li key={c.id} className="flex flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-3">
                  {c.photo ? (
                    <img src={c.photo} alt="" className="h-12 w-12 rounded-full object-cover" />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#14161A]">
                      <TypeIcon size={20} className="text-[#FF9B7F]" aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <h3 className="cw-display truncate text-base font-extrabold text-[#14161A]">
                      {c.name}
                    </h3>
                    <p className="text-xs text-gray-500">{c.type}</p>
                  </div>
                </div>

                <p className="mt-4 text-sm font-medium text-gray-800">{c.specialization}</p>
                <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                  <MapPin size={12} aria-hidden="true" /> {c.location}
                </p>

                {/* Only rendered when real values exist */}
                {(c.rating !== undefined && !!c.reviewCount) || c.verified ? (
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                    {c.rating !== undefined && !!c.reviewCount && (
                      <span className="inline-flex items-center gap-1 text-gray-700">
                        <Star size={13} className="fill-[#FF9B7F] text-[#FF9B7F]" aria-hidden="true" />
                        {c.rating.toFixed(1)} ({c.reviewCount} reviews)
                      </span>
                    )}
                    {c.verified && (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <BadgeCheck size={14} aria-hidden="true" /> Verified
                      </span>
                    )}
                  </div>
                ) : null}

                {c.workPreview && c.workPreview.length > 0 && (
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {c.workPreview.slice(0, 3).map((src) => (
                      <img key={src} src={src} alt="" loading="lazy" className="aspect-square rounded-md object-cover" />
                    ))}
                  </div>
                )}

                <Link
                  to={`/contractors/${c.id}`}
                  className="mt-auto inline-flex justify-center rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-[#14161A] transition-colors hover:border-[#FF5A36] hover:text-[#FF5A36]"
                  style={{ marginTop: "1.25rem" }}
                >
                  View Profile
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
    <Section title="Frequently asked questions" tone="white">
      <div className="max-w-3xl divide-y divide-gray-200 rounded-xl border border-gray-200">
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
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-[#14161A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FF5A36]"
                >
                  {f.question}
                  <ChevronDown
                    size={18}
                    aria-hidden="true"
                    className={`shrink-0 text-gray-500 transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
              </h3>
              {isOpen && (
                <p id={`faq-${i}`} className="px-5 pb-5 text-sm leading-relaxed text-gray-600">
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
  return (
    <section className="bg-[#14161A]">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-12 sm:px-8 md:flex-row md:items-center">
        <div className="max-w-xl">
          <h2 className="cw-display text-2xl font-extrabold text-white sm:text-3xl">
            Ready to Start Your Project?
          </h2>
          <p className="mt-2 text-base text-gray-300">
            Connect with suitable professionals and get your work started with BuildConnect.
          </p>
        </div>
        <PostProjectButton path={service.requestPath} variant="onDark">
          Post Your Project
        </PostProjectButton>
      </div>
    </section>
  );
}