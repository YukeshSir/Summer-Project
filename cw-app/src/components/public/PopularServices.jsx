import {
  Zap,
  PaintRoller,
  Hammer,
  HomeIcon as HomeLucide,
  Grid3x3,
  Wrench,
  ArrowRight,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

// Put your photos in /src/assets/images/ (or change the paths below).
// If a photo is missing, the card shows an icon placeholder instead of a broken image.
const featuredServices = [
  {
    slug: "paintings",
    icon: PaintRoller,
    title: "Painting",
    description:
      "Interior and exterior painting, wall preparation, and finishing for homes and offices.",
    image: "/src/assets/images/1_painting.png",
  },
  {
    slug: "tiling-and-flooring",
    icon: Grid3x3,
    title: "Tiling and Flooring",
    description:
      "Floor and wall tiling, marble, and wooden flooring laid level and sealed properly.",
    image: "/src/assets/images/2_tiling.png",
  },
  {
    slug: "carpentry-and-woodwork",
    icon: Hammer,
    title: "Carpentry and Woodwork",
    description:
      "Doors, windows, wardrobes, and custom furniture built to your measurements.",
    image: "/src/assets/images/3_carpentry.png",
  },
  {
    slug: "electrical-works",
    icon: Zap,
    title: "Electrical Works",
    description:
      "Wiring, lighting, switchboards, and safety checks by experienced electricians.",
    image: "/src/assets/images/4_electrical.png",
  },
  {
    slug: "plumbing-installation",
    icon: Wrench,
    title: "Plumbing Installation",
    description:
      "Pipe fitting, bathroom and kitchen fixtures, water tanks, and leak repairs.",
    image: "/src/assets/images/5_plumbing.png",
  },
  {
    slug: "minor-renovation",
    icon: HomeLucide,
    title: "Minor Renovation",
    description:
      "Small upgrades and repairs, such as a refreshed room, a new partition, or a bathroom update.",
    image: "/src/assets/images/6_empty_room.png",
  },
];

// Same check the dashboards use: a saved login token.
function isLoggedIn() {
  try {
    return !!localStorage.getItem("token");
  } catch {
    return false;
  }
}

function ServiceImage({ src, alt, Icon }) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className="flex h-full w-full items-center justify-center bg-[#E8E5DC]"
        role="img"
        aria-label={alt}
      >
        <Icon size={36} className="text-[#D97745]" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover"
    />
  );
}

// Shown when a visitor who isn't logged in clicks "See Details".
// Both buttons carry ?redirect= so they land back on the service afterwards.
function AuthPrompt({ service, onClose }) {
  const PromptIcon = service.icon;
  const redirect = encodeURIComponent(`/webservices/${service.slug}`);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cw-auth-title"
    >
      <div className="absolute inset-0 bg-[#303A34]/50" onClick={onClose} />

      <div className="relative w-full max-w-sm rounded-md border border-[#E5E2DA] bg-white p-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-md text-[#777A72] hover:bg-[#F7F5F0] hover:text-[#303A34]"
        >
          <X size={18} />
        </button>

        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-md bg-[#244C3B]">
          <PromptIcon size={20} className="text-white" />
        </div>

        <h3
          id="cw-auth-title"
          className="cw-display text-xl font-semibold text-[#303A34]"
        >
          Create an account to see details
        </h3>
        <p className="cw-body mt-2 text-sm leading-relaxed text-[#777A72]">
          Sign up for free to see everything about {service.title.toLowerCase()}{" "}
          and get started. Already have an account? Log in instead.
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <a
            href={`/Sign-up/customer?redirect=${redirect}`}
            autoFocus
            className="cw-body inline-flex items-center justify-center rounded-md bg-[#244C3B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1c3b2d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B]"
          >
            Create an account
          </a>
          <a
            href={`/Login?redirect=${redirect}`}
            className="cw-body inline-flex items-center justify-center rounded-md border border-[#E5E2DA] px-5 py-3 text-sm font-semibold text-[#303A34] transition-colors hover:border-[#244C3B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B]"
          >
            I already have an account · Log in
          </a>
        </div>
      </div>
    </div>
  );
}

export default function PopularServices() {
  const sectionRef = useRef(null);
  const [pendingService, setPendingService] = useState(null);

  // Service pages link back here with /#projects (the old anchor for this
  // section), so keep that working.
  useEffect(() => {
    if (window.location.hash !== "#projects") return;
    const id = requestAnimationFrame(() =>
      sectionRef.current?.scrollIntoView()
    );
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <section
      id="services"
      ref={sectionRef}
      className="scroll-mt-20 bg-[#F7F5F0] py-16 sm:py-20"
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      {/* Legacy anchor so existing /#projects links still land on this section */}
      <div id="projects" className="scroll-mt-20" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-12 grid gap-5 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <p className="cw-body mb-4 flex items-center gap-3 text-sm font-medium text-[#777A72]">
              <span className="h-0.5 w-8 bg-[#D97745]" aria-hidden="true" />
              What you need done
            </p>
            <h2 className="cw-display text-3xl font-bold tracking-tight text-[#303A34] sm:text-4xl">
              Popular Services
            </h2>
          </div>
          <p className="cw-body text-sm leading-relaxed text-[#777A72] sm:text-base lg:col-span-5 lg:col-start-8">
            Small construction, repair, and renovation jobs, handled by
            contractors who do this kind of work every day.
          </p>
        </div>

        {/* "See Details" asks visitors to sign up or log in first */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featuredServices.map((service) => {
            const { slug, icon: Icon, title, description, image } = service;
            return (
              <a
                key={slug}
                href={`/webservices/${slug}`}
                onClick={(e) => {
                  if (isLoggedIn()) return; // logged in: go straight to the service
                  e.preventDefault();
                  setPendingService(service);
                }}
                className="group flex flex-col overflow-hidden rounded-md border border-[#E5E2DA] bg-white transition-colors hover:border-[#244C3B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B]"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#E8E5DC]">
                  <ServiceImage src={image} alt={title} Icon={Icon} />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="cw-display text-lg font-semibold text-[#303A34]">
                    {title}
                  </h3>
                  <p className="cw-body mt-2 text-sm leading-relaxed text-[#777A72]">
                    {description}
                  </p>
                  <span className="cw-body mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-[#244C3B]">
                    See Details
                    <ArrowRight
                      size={14}
                      aria-hidden="true"
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </div>

      {pendingService && (
        <AuthPrompt
          service={pendingService}
          onClose={() => setPendingService(null)}
        />
      )}
    </section>
  );
}