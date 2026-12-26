import { HardHat, Phone, Mail, MapPin } from "lucide-react";
import { Link } from "react-router-dom";

// TODO: replace the "#" hrefs with your real social profile URLs.
const socialIcons = [
  {
    label: "Facebook",
    path: "M14 9h3V6h-3c-1.7 0-3 1.3-3 3v2H9v3h2v6h3v-6h2.5l.5-3H14V9.5c0-.3.2-.5.5-.5Z",
  },
  {
    label: "LinkedIn",
    path: "M6.5 8.5h3v9h-3v-9Zm1.5-4a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5ZM12 8.5h2.9v1.2h.04c.4-.75 1.4-1.55 2.9-1.55 3.1 0 3.66 2 3.66 4.7v5.15h-3v-4.57c0-1.09-.02-2.5-1.53-2.5-1.53 0-1.77 1.2-1.77 2.42v4.65h-3v-9Z",
  },
  {
    label: "Instagram",
    path: "M12 8.3a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 0 0 0-7.4Zm0 6.1a2.4 2.4 0 1 1 0-4.8 2.4 2.4 0 0 1 0 4.8Zm4.7-6.25a.87.87 0 1 1-1.73 0 .87.87 0 0 1 1.73 0ZM20 8.4c-.06-1.2-.33-2.27-1.2-3.14-.87-.87-1.94-1.14-3.14-1.2C14.4 4 9.6 4 8.34 4.06c-1.2.06-2.27.33-3.14 1.2C4.33 6.13 4.06 7.2 4 8.4 3.94 9.66 3.94 14.34 4 15.6c.06 1.2.33 2.27 1.2 3.14.87.87 1.94 1.14 3.14 1.2 1.26.06 5.94.06 7.2 0 1.2-.06 2.27-.33 3.14-1.2.87-.87 1.14-1.94 1.2-3.14.06-1.26.06-5.94 0-7.2ZM18.3 17a2.7 2.7 0 0 1-1.52 1.52c-1.05.42-3.55.32-4.78.32s-3.73.1-4.78-.32A2.7 2.7 0 0 1 5.7 17c-.42-1.05-.32-3.55-.32-4.78s-.1-3.73.32-4.78A2.7 2.7 0 0 1 7.22 5.9c1.05-.42 3.55-.32 4.78-.32s3.73-.1 4.78.32A2.7 2.7 0 0 1 18.3 7.44c.42 1.05.32 3.55.32 4.78s.1 3.73-.32 4.78Z",
  },
  {
    label: "YouTube",
    path: "M21.6 8.2a3 3 0 0 0-2.1-2.1C17.7 5.6 12 5.6 12 5.6s-5.7 0-7.5.5A3 3 0 0 0 2.4 8.2 31 31 0 0 0 2 12a31 31 0 0 0 .4 3.8 3 3 0 0 0 2.1 2.1c1.8.5 7.5.5 7.5.5s5.7 0 7.5-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 22 12a31 31 0 0 0-.4-3.8ZM10 15V9l5.2 3-5.2 3Z",
  },
];

const columns = [
  {
    heading: "Quick Links",
    links: [
      { label: "Home", to: "/#home" },
      { label: "How it works", to: "/#how-it-works" },
      { label: "Recent projects", to: "/#recent-projects" },
      { label: "Contractors", to: "/#contractors" },
    ],
  },
  {
    heading: "Services",
    links: [
      { label: "Painting", to: "/#services" },
      { label: "Tiling and Flooring", to: "/#services" },
      { label: "Carpentry and Woodwork", to: "/#services" },
      { label: "Electrical Works", to: "/#services" },
      { label: "Plumbing Installation", to: "/#services" },
      { label: "Minor Renovation", to: "/#services" },
    ],
  },
  {
    heading: "For Customers",
    links: [
      { label: "Post a project", to: "/Sign-up/customer" },
      { label: "Find contractors", to: "/#contractors" },
      { label: "Customer login", to: "/Login" },
    ],
  },
  {
    heading: "For Contractors",
    links: [
      { label: "Join as a contractor", to: "/Sign-up/contractor" },
      { label: "Browse projects", to: "/projects" },
      { label: "Contractor login", to: "/Login" },
    ],
  },
];

export default function Footer() {
  return (
    <footer id="footer" className="border-t border-[#E5E2DA] bg-[#E8E5DC] pt-16 pb-8">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 border-b border-[#244C3B]/15 pb-12 lg:grid-cols-12 lg:gap-x-8">
          {/* Brand + contact */}
          <div className="col-span-2 lg:col-span-4">
            <div id="about" className="scroll-mt-24">
              <Link to="/" className="mb-4 inline-flex items-center gap-2.5" aria-label="BuildConnect home">
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#244C3B]">
                  <HardHat size={19} className="text-white" strokeWidth={2.25} />
                </span>
                <span className="cw-display text-xl font-bold tracking-tight text-[#244C3B]">
                  Build<span className="text-[#D97745]">Connect</span>
                </span>
              </Link>

              <p className="cw-body max-w-xs text-sm leading-relaxed text-[#303A34]/75">
                BuildConnect connects customers with local contractors and
                contractor teams for small construction, repair, maintenance,
                and renovation jobs.
              </p>
            </div>

            <div id="contact" className="cw-body mt-6 scroll-mt-24 space-y-2.5 text-sm text-[#303A34]">
              <p className="flex items-center gap-2.5">
                <Phone size={15} className="text-[#244C3B]" aria-hidden="true" />
                +977 9800000000
              </p>
              <p className="flex items-center gap-2.5">
                <Mail size={15} className="text-[#244C3B]" aria-hidden="true" />
                info@buildconnect.com
              </p>
              <p className="flex items-center gap-2.5">
                <MapPin size={15} className="text-[#244C3B]" aria-hidden="true" />
                Kathmandu, Nepal
              </p>
            </div>

            <div className="mt-6 flex items-center gap-2.5">
              {socialIcons.map(({ label, path }) => (
                <a
                  key={label}
                  href="#"
                  aria-label={label}
                  className="flex h-9 w-9 items-center justify-center rounded-md border border-[#244C3B]/20 text-[#244C3B] transition-colors hover:bg-[#244C3B] hover:text-white"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d={path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {/* Link columns */}
          {columns.map((col) => (
            <div key={col.heading} className="lg:col-span-2">
              <p className="cw-body mb-4 text-sm font-semibold text-[#303A34]">{col.heading}</p>
              <ul className="space-y-2.5">
                {col.links.map(({ label, to }) => (
                  <li key={label}>
                    <Link
                      to={to}
                      className="cw-body text-sm text-[#303A34]/75 transition-colors hover:text-[#244C3B]"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="cw-body pt-6 text-center text-xs text-[#303A34]/75">
          © {new Date().getFullYear()} BuildConnect. All rights reserved.
        </p>
      </div>
    </footer>
  );
}