import { ArrowRight, Check } from "lucide-react";
import { Link } from "react-router-dom";

const benefits = [
  "Create a profile and showcase your previous work",
  "Receive project requests from customers",
  "Submit quotations and win new jobs",
];

export default function ContractorCTA() {
  return (
    <section id="join" className="scroll-mt-20 bg-[#244C3B] py-16 sm:py-20">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-7">
            <p className="cw-body mb-4 flex items-center gap-3 text-sm font-medium text-white/70">
              <span className="h-0.5 w-8 bg-[#D97745]" aria-hidden="true" />
              For contractors
            </p>

            <h2 className="cw-display max-w-xl text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Are You a Skilled Contractor?
            </h2>

            <p className="cw-body mt-4 max-w-xl text-base leading-relaxed text-white/80">
              Showcase your work, connect with customers, and find new
              opportunities through BuildConnect.
            </p>

            <ul className="cw-body mt-6 space-y-3 text-sm text-white/90 sm:text-base">
              {benefits.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <Check
                    size={18}
                    className="mt-0.5 shrink-0 text-[#D97745]"
                    strokeWidth={2.5}
                    aria-hidden="true"
                  />
                  {item}
                </li>
              ))}
            </ul>

            <Link
              to="/Sign-up/contractor"
              className="cw-body mt-8 inline-flex items-center gap-2 rounded-md bg-[#F7F5F0] px-6 py-3.5 text-sm font-semibold text-[#244C3B] transition-colors hover:bg-white sm:text-base"
            >
              Join as a Contractor
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>

          <div className="lg:col-span-5">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-md bg-[#1c3b2d]">
              <img
                src="https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1000&q=70"
                alt="Contractors working on a building site"
                loading="lazy"
                onError={(e) => (e.currentTarget.style.display = "none")}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}