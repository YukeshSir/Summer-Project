import { FilePlus2, Inbox, ListChecks } from "lucide-react";

const steps = [
  {
    icon: FilePlus2,
    title: "Post Your Project",
    desc: "Describe the work you need, add photos, and set your budget and timeline.",
  },
  {
    icon: Inbox,
    title: "Receive Quotations",
    desc: "Get responses from interested contractors, each with their own quotation.",
  },
  {
    icon: ListChecks,
    title: "Choose Your Contractor",
    desc: "Compare profiles, experience, work samples, and quotations, then select the right professional.",
  },
];

export default function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 border-y border-[#E5E2DA] bg-[#E8E5DC] py-16 sm:py-20"
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-12 max-w-xl">
          <p className="cw-body mb-4 flex items-center gap-3 text-sm font-medium text-[#777A72]">
            <span className="h-0.5 w-8 bg-[#D97745]" aria-hidden="true" />
            The process
          </p>
          <h2 className="cw-display text-3xl font-bold tracking-tight text-[#303A34] sm:text-4xl">
            How It Works
          </h2>
          <p className="cw-body mt-3 text-sm leading-relaxed text-[#777A72] sm:text-base">
            Three simple steps from a job that needs doing to a contractor you
            trust.
          </p>
        </div>

        <ol className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-0">
          {steps.map(({ icon: Icon, title, desc }, i) => (
            <li
              key={title}
              className={`md:px-8 ${
                i === 0 ? "md:pl-0" : "md:border-l md:border-[#244C3B]/15"
              } ${i === steps.length - 1 ? "md:pr-0" : ""}`}
            >
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-md bg-[#244C3B]">
                  <Icon size={21} className="text-white" aria-hidden="true" />
                </span>
                <span
                  className="cw-display text-4xl font-semibold text-[#D97745]"
                  aria-hidden="true"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
              </div>

              <h3 className="cw-display mt-6 text-xl font-semibold text-[#303A34]">
                {title}
              </h3>
              <p className="cw-body mt-2 text-sm leading-relaxed text-[#777A72] sm:text-base">
                {desc}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}