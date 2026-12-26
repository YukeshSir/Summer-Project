import { ArrowLeft, ArrowRight, Check, PaintRoller } from "lucide-react";
import heroImage from "../assets/images/1_painting.png";

// Where "Post a painting request" sends a logged-in user.
// /post-project is the real request form route, and ?service=painting skips the
// service picker.
const REQUEST_PATH = "/post-project?service=painting";

// All the page's content lives here, so another service page can copy this file
// and only change these values.
const about = [
  "Whether it's a single room, a whole house, or an office, our painters handle the job from start to finish. We prepare the surface properly first, because that is what makes paint last.",
  "You choose the colours and finish. We bring the tools, protect your floors and furniture, and clean up when we're done.",
];

const highlights = ["Homes and offices", "Surface preparation first", "You choose the colours"];

const included = [
  "Interior wall and ceiling painting",
  "Exterior wall painting and weatherproof coating",
  "Surface preparation: scraping, sanding, and crack filling",
  "Primer and putty application",
  "Colour consultation and finish selection",
  "Doors, windows, and wood or metal surface painting",
  "Covering and protecting floors and furniture",
  "Site cleanup after the work",
];

const steps = [
  { title: "Post your request", text: "Tell us what needs painting, the size, and when you want it done." },
  { title: "Get matched", text: "Painters review your request and get in touch with their offers." },
  { title: "Compare and hire", text: "Choose the painter that fits your budget and schedule." },
];

// Short reminders for the side card. They repeat what the About text already promises.
const goodToKnow = [
  "Surfaces are prepared before any paint goes on",
  "You choose the colours and the finish",
  "Floors and furniture are protected",
  "The site is cleaned up afterwards",
];

function isLoggedIn() {
  try {
    return !!localStorage.getItem("token");
  } catch {
    return false;
  }
}

function handleRequestClick(e) {
  if (isLoggedIn()) return; // logged in: follow the link to the request form
  e.preventDefault();
  window.location.href = `/Login?redirect=${encodeURIComponent(REQUEST_PATH)}`;
}

// White card used everywhere on this page (same as the dashboard cards).
function Card({ title, children, className = "" }) {
  return (
    <section className={`rounded-md border border-[#E5E2DA] bg-white p-5 sm:p-6 ${className}`}>
      {title && (
        <h2 className="cw-display mb-4 flex items-center gap-3 text-lg font-bold tracking-tight text-[#303A34]">
          <span className="h-0.5 w-6 bg-[#D97745]" aria-hidden="true" />
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}

function RequestButton({ className = "" }) {
  return (
    <a
      href={REQUEST_PATH}
      onClick={handleRequestClick}
      className={`inline-flex items-center justify-center gap-2 rounded-md bg-[#244C3B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1c3b2d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B] ${className}`}
    >
      Post a painting request
      <ArrowRight size={15} aria-hidden="true" />
    </a>
  );
}

export default function Paintings() {
  return (
    <main className="cw-body min-h-screen bg-[#F7F5F0] text-[#303A34]">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      <div className="mx-auto max-w-5xl space-y-4 px-4 py-8 sm:px-6 sm:py-10">
        {/* Back to the Popular services section on the home page */}
        <a
          href="/#projects"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#777A72] transition-colors hover:text-[#244C3B]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to home
        </a>

        {/* ------------------------------ Header card ------------------------------ */}
        <section className="grid overflow-hidden rounded-md border border-[#E5E2DA] bg-white md:grid-cols-2">
          <div className="flex flex-col justify-center p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-md bg-[#F7F5F0] text-[#244C3B]"
                aria-hidden="true"
              >
                <PaintRoller size={20} />
              </span>
              <span className="rounded-full bg-[#D97745]/10 px-2.5 py-1 text-[11px] font-semibold text-[#A4501F]">
                Popular service
              </span>
            </div>

            <h1 className="cw-display mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
              Painting
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-[#777A72]">
              Interior and exterior painting, wall preparation, and finishing
              for homes and offices.
            </p>

            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Highlights">
              {highlights.map((h) => (
                <li
                  key={h}
                  className="rounded-full bg-[#F7F5F0] px-3 py-1 text-[12px] font-medium text-[#555A52]"
                >
                  {h}
                </li>
              ))}
            </ul>

            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <RequestButton />
              <a
                href="#how-it-works"
                className="text-sm font-semibold text-[#244C3B] underline-offset-4 hover:underline"
              >
                See how it works
              </a>
            </div>
          </div>

          <div className="min-h-[220px] bg-[#E8E5DC]">
            <img
              src={heroImage}
              alt="Painter painting a wall"
              className="h-full w-full object-cover"
            />
          </div>
        </section>

        {/* ------------------------------ Content ------------------------------ */}
        <div className="grid items-start gap-4 lg:grid-cols-[1fr_280px]">
          <div className="min-w-0 space-y-4">
            <Card title="About this service">
              <div className="space-y-3 text-[14px] leading-relaxed text-[#777A72]">
                {about.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </Card>

            <Card title="What's included">
              <ul className="grid gap-x-8 sm:grid-cols-2">
                {included.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 border-b border-[#E5E2DA] py-3 last:border-0 sm:[&:nth-last-child(2)]:border-0"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#244C3B]/10">
                      <Check size={12} className="text-[#244C3B]" strokeWidth={3} aria-hidden="true" />
                    </span>
                    <span className="text-[13.5px] font-medium leading-snug text-[#303A34]">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>

            <div id="how-it-works" className="scroll-mt-6">
              <Card title="How it works">
                <ol className="grid gap-3 sm:grid-cols-3">
                  {steps.map((s, i) => (
                    <li key={s.title} className="rounded-md bg-[#F7F5F0] p-4">
                      <span className="cw-display flex h-7 w-7 items-center justify-center rounded-full bg-[#244C3B] text-[12px] font-bold text-white">
                        {i + 1}
                      </span>
                      <h3 className="cw-display mt-3 text-[15px] font-bold text-[#303A34]">
                        {s.title}
                      </h3>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-[#777A72]">
                        {s.text}
                      </p>
                    </li>
                  ))}
                </ol>
              </Card>
            </div>
          </div>

          {/* ------------------------------ Side card ------------------------------ */}
          <aside className="space-y-4 lg:sticky lg:top-6">
            <Card>
              <p className="cw-display text-[16px] font-bold tracking-tight text-[#303A34]">
                Ready to get your place painted?
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#777A72]">
                Post a request and painters will come to you.
              </p>
              <RequestButton className="mt-4 w-full" />
            </Card>

            <Card title="Good to know">
              <ul className="space-y-2.5">
                {goodToKnow.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[12.5px] leading-snug text-[#555A52]">
                    <Check size={14} className="mt-0.5 shrink-0 text-[#244C3B]" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </Card>
          </aside>
        </div>
      </div>
    </main>
  );
}