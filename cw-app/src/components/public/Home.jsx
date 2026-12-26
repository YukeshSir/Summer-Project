import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { isAuthenticated, getStoredUser, getDashboardPathForRole } from "../../utils/authUtils"; // adjust path to match your structure

const focusAreas = [
  "Painting",
  "Tiling & Flooring",
  "Carpentry & Woodwork",
  "Electrical Works",
  "Plumbing Installation",
  "Minor Renovation",
];

// Swap this for your own photograph of a contractor at work when you have one
// (e.g. /src/assets/images/hero.jpg).
const HERO_IMAGE =
  "https://images.unsplash.com/photo-1541976590-713941681591?auto=format&fit=crop&w=1200&q=75";

export default function HomePage() {
  const navigate = useNavigate();

  const handlePostProject = () => {
    if (isAuthenticated()) {
      const user = getStoredUser();
      navigate(getDashboardPathForRole(user?.role));
    } else {
      navigate("/Login", { state: { from: { pathname: "/post-project" } } });
    }
  };

  return (
    <section id="home" className="scroll-mt-20 bg-[#F7F5F0]">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      {/* Hero */}
      <div className="mx-auto max-w-7xl px-5 pb-16 pt-12 sm:px-8 sm:pb-20 sm:pt-16 lg:pb-24 lg:pt-20">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-14">
          {/* Text column */}
          <div className="lg:col-span-6">
            <p className="cw-body mb-5 flex items-center gap-3 text-sm font-medium text-[#777A72]">
              <span className="h-0.5 w-8 bg-[#D97745]" aria-hidden="true" />
              Construction &amp; renovation marketplace in Nepal
            </p>

            <h1 className="cw-display max-w-xl text-4xl font-bold leading-[1.12] tracking-tight text-[#303A34] sm:text-5xl">
              Find the Right Professionals for Your Next Project.
            </h1>

            <p className="cw-body mt-5 max-w-lg text-base leading-relaxed text-[#777A72] sm:text-lg">
              Connect with skilled local contractors for painting, flooring,
              electrical work, plumbing, and home improvements.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                onClick={handlePostProject}
                className="cw-body inline-flex items-center gap-2 rounded-md bg-[#244C3B] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#1c3b2d] sm:text-base"
              >
                Post a Project
                <ArrowRight size={18} aria-hidden="true" />
              </button>

              <a
                href="#contractors"
                className="cw-body inline-flex items-center rounded-md border border-[#244C3B] px-6 py-3.5 text-sm font-semibold text-[#244C3B] transition-colors hover:bg-[#244C3B] hover:text-white sm:text-base"
              >
                Explore Contractors
              </a>
            </div>
          </div>

          {/* Photo column */}
          <div className="lg:col-span-6">
            <div className="aspect-[5/4] w-full overflow-hidden rounded-md border border-[#E5E2DA] bg-[#E8E5DC]">
              <img
                src={HERO_IMAGE}
                alt="Contractor reviewing plans on a renovation site"
                onError={(e) => (e.currentTarget.style.display = "none")}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>

      {/* What we cover */}
      <div className="border-y border-[#E5E2DA] bg-[#E8E5DC]">
        <div className="cw-body mx-auto flex max-w-7xl flex-col gap-3 px-5 py-5 sm:px-8 lg:flex-row lg:items-center lg:gap-8">
          <p className="shrink-0 text-xs font-semibold uppercase tracking-[0.14em] text-[#777A72]">
            Jobs we focus on
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-[#303A34]">
            {focusAreas.map((area) => (
              <li key={area}>{area}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}