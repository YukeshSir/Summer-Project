import { Link, useLocation, useNavigate } from "react-router-dom";
import { HardHat, LogOut, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  isAuthenticated,
  getStoredUser,
  getDashboardPathForRole,
  clearAuth,
} from "../../utils/authUtils"; // adjust path to match your structure

// "/#id" links work from any page: they go to the landing page, then the
// effect below scrolls to the section. `id` is the section the link points
// to, used to highlight the active link while scrolling.
const navLinks = [
  { label: "Home", to: "/#home", id: "home" },
  { label: "Services", to: "/#services", id: "services" },
  { label: "Projects", to: "/#recent-projects", id: "recent-projects" },
  { label: "Contractors", to: "/#contractors", id: "contractors" },
  { label: "About", to: "/#about", id: "about" },
  { label: "Contact", to: "/#contact", id: "contact" },
];

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();

  const [authed, setAuthed] = useState(isAuthenticated());
  const [user, setUser] = useState(getStoredUser());
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeId, setActiveId] = useState("home");

  // Re-check auth, close the mobile menu, and handle scrolling on every
  // navigation (including hash changes like /#contact).
  useEffect(() => {
    setAuthed(isAuthenticated());
    setUser(getStoredUser());
    setMenuOpen(false);

    if (location.hash) {
      const id = location.hash.slice(1);
      // Wait a tick so the target section has rendered.
      const timer = setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
      }, 0);
      return () => clearTimeout(timer);
    }
    window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  // Highlight the link of the section currently at the top of the viewport.
  // Only meaningful on the landing page.
  useEffect(() => {
    if (location.pathname !== "/") {
      setActiveId(null);
      return;
    }

    const update = () => {
      const atBottom =
        window.innerHeight + window.scrollY >= document.body.offsetHeight - 4;
      if (atBottom) {
        setActiveId("contact");
        return;
      }

      let best = null;
      let bestTop = -Infinity;
      for (const { id } of navLinks) {
        const el = document.getElementById(id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top;
        if (top <= 120 && top > bestTop) {
          best = id;
          bestTop = top;
        }
      }
      setActiveId(best ?? "home");
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [location.pathname]);

  const handleDashboard = () => {
    navigate(getDashboardPathForRole(user?.role));
  };

  const handleLogout = () => {
    clearAuth();
    window.location.href = "/";
  };

  const handleLogoClick = () => {
    if (location.pathname === "/") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const greeting = user?.firstName || user?.username || "there";

  return (
    <header className="sticky top-0 z-50 border-b border-[#E5E2DA] bg-[#F7F5F0]">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
        {/* Logo */}
        <Link
          to="/"
          onClick={handleLogoClick}
          className="flex shrink-0 items-center gap-2.5"
          aria-label="BuildConnect home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#244C3B]">
            <HardHat size={19} className="text-white" strokeWidth={2.25} />
          </span>
          <span className="cw-display text-xl font-bold tracking-tight text-[#244C3B]">
            Build<span className="text-[#D97745]">Connect</span>
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav
          className="cw-body hidden h-full items-center gap-7 text-sm font-medium lg:flex"
          aria-label="Main"
        >
          {navLinks.map(({ label, to, id }) => {
            const active = activeId === id;
            return (
              <Link
                key={label}
                to={to}
                aria-current={active ? "location" : undefined}
                className={`inline-flex h-full items-center border-b-2 transition-colors ${
                  active
                    ? "border-[#244C3B] text-[#244C3B]"
                    : "border-transparent text-[#303A34] hover:text-[#244C3B]"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop auth actions */}
        <div className="cw-body hidden items-center gap-3 lg:flex">
          {authed ? (
            <>
              <span className="text-sm text-[#777A72]">Hi, {greeting}</span>

              <button
                onClick={handleDashboard}
                className="rounded-md bg-[#244C3B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1c3b2d]"
              >
                Dashboard
              </button>

              <button
                onClick={handleLogout}
                aria-label="Log out"
                className="flex h-9 w-9 items-center justify-center rounded-md text-[#777A72] transition-colors hover:text-[#244C3B]"
              >
                <LogOut size={17} />
              </button>
            </>
          ) : (
            <>
              <Link
                to="/Login"
                className="rounded-md px-4 py-2.5 text-sm font-semibold text-[#303A34] transition-colors hover:text-[#244C3B]"
              >
                Login
              </Link>

              <Link
                to="/Sign-up/customer"
                className="rounded-md bg-[#244C3B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1c3b2d]"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          className="flex h-10 w-10 items-center justify-center rounded-md text-[#303A34] transition-colors hover:bg-[#E8E5DC] lg:hidden"
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div
          id="mobile-menu"
          className="cw-body border-t border-[#E5E2DA] bg-[#F7F5F0] px-5 pb-6 pt-2 lg:hidden"
        >
          <nav className="flex flex-col" aria-label="Mobile">
            {navLinks.map(({ label, to, id }) => (
              <Link
                key={label}
                to={to}
                className={`border-b border-[#E5E2DA] py-3.5 text-sm font-medium transition-colors ${
                  activeId === id ? "text-[#244C3B]" : "text-[#303A34]"
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>

          <div className="mt-5 flex flex-col gap-3">
            {authed ? (
              <>
                <p className="text-sm text-[#777A72]">Hi, {greeting}</p>
                <button
                  onClick={handleDashboard}
                  className="rounded-md bg-[#244C3B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1c3b2d]"
                >
                  Dashboard
                </button>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-[#E5E2DA] bg-white px-5 py-3 text-sm font-semibold text-[#303A34] transition-colors hover:border-[#244C3B]"
                >
                  <LogOut size={16} />
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/Sign-up/customer"
                  className="rounded-md bg-[#244C3B] px-5 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-[#1c3b2d]"
                >
                  Get Started
                </Link>
                <Link
                  to="/Login"
                  className="rounded-md border border-[#E5E2DA] bg-white px-5 py-3 text-center text-sm font-semibold text-[#303A34] transition-colors hover:border-[#244C3B]"
                >
                  Login
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}