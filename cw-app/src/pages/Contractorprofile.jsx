import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  MapPin,
  ShieldCheck,
  Star,
  Phone,
  Clock,
  Users,
  Briefcase,
  ThumbsUp,
  Award,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Images,
  Loader2,
  AlertCircle,
  CalendarDays,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Public contractor profile: what a customer sees after "View Profile".
// Route: /contractors/:id   (no login needed to view)
// Data:  GET /users/:id        public fields only (no email, phone or documents)
//        GET /users/:id/contact  phone number, logged-in users only
// ---------------------------------------------------------------------------

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:9005";

const TYPE_LABEL = { individual: "Individual", team: "Team", company: "Company" };

function experienceLabel(years) {
  if (years == null || years === "") return "";
  const n = Number(years);
  if (n < 1) return "Less than 1 year";
  if (n <= 2) return "1–2 years";
  if (n <= 5) return "3–5 years";
  if (n <= 10) return "6–10 years";
  return "More than 10 years";
}

const img = (fileName) => `${API_BASE}/uploads/${fileName}`;

function Card({ title, children, className = "" }) {
  return (
    <section className={`rounded-2xl bg-white border border-[#1E3A2C]/10 p-5 sm:p-6 ${className}`}>
      {title && <h2 className="text-[15px] font-bold text-[#1E3A2C] mb-3">{title}</h2>}
      {children}
    </section>
  );
}

function Tag({ children, strong }) {
  return (
    <span
      className={`text-[12px] font-medium rounded-full px-3 py-1 ${
        strong ? "bg-[#1E3A2C] text-white" : "bg-[#F4E1D6] text-[#B4532C]"
      }`}
    >
      {children}
    </span>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-[#F6F4EE] px-4 py-3">
      <span className="w-9 h-9 rounded-lg bg-white flex items-center justify-center shrink-0">
        <Icon size={16} className="text-[#1E3A2C]" />
      </span>
      <div className="min-w-0">
        <p className="text-[14px] font-bold text-[#1E3A2C] truncate">{value}</p>
        <p className="text-[11.5px] text-[#1E3A2C]/55">{label}</p>
      </div>
    </div>
  );
}

function Lightbox({ project, index, onIndex, onClose }) {
  const images = project.images?.length ? project.images : project.photo ? [project.photo] : [];
  const current = images[index];

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onIndex((index + 1) % images.length);
      if (e.key === "ArrowLeft") onIndex((index - 1 + images.length) % images.length);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [index, images.length, onIndex, onClose]);

  if (!current) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-4"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
      >
        <X size={20} />
      </button>

      <div className="relative max-w-3xl w-full" onClick={(e) => e.stopPropagation()}>
        <img
          src={img(current.fileName)}
          alt={project.title || ""}
          className="w-full max-h-[70vh] object-contain rounded-lg"
        />
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => onIndex((index - 1 + images.length) % images.length)}
              aria-label="Previous photo"
              className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={() => onIndex((index + 1) % images.length)}
              aria-label="Next photo"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}
        <div className="mt-3 text-center text-white">
          <p className="text-sm font-semibold">{project.title || project.caption}</p>
          {project.description && <p className="text-[12.5px] text-white/70 mt-1">{project.description}</p>}
          {images.length > 1 && (
            <p className="text-[11.5px] text-white/50 mt-1">
              {index + 1} / {images.length}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ContractorProfile() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [c, setC] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [imgFailed, setImgFailed] = useState(false);

  const [phone, setPhone] = useState(null);
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneError, setPhoneError] = useState(null);

  const [lightbox, setLightbox] = useState(null); // { project, index }

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/users/${id}`);
      if (res.status === 404 || res.status === 400) throw new Error("We couldn't find this contractor.");
      if (!res.ok) throw new Error("Something went wrong. Please try again.");
      setC(await res.json());
    } catch (e) {
      setError(e.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    window.scrollTo({ top: 0 });
  }, [load]);

  async function showPhone() {
    const token = localStorage.getItem("token");
    if (!token) {
      // Phone numbers are only shown to logged-in users.
      navigate("/");
      return;
    }
    setPhoneBusy(true);
    setPhoneError(null);
    try {
      const res = await fetch(`${API_BASE}/users/${id}/contact`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Couldn't load the phone number. Please try again.");
      const data = await res.json();
      if (!data.phone) throw new Error("This contractor hasn't added a phone number yet.");
      setPhone(data.phone);
    } catch (e) {
      setPhoneError(e.message);
    } finally {
      setPhoneBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F4EE] flex items-center justify-center gap-2 text-[#1E3A2C]/60">
        <Loader2 size={18} className="animate-spin" />
        <span className="text-sm">Loading profile...</span>
      </div>
    );
  }

  if (error || !c) {
    return (
      <div className="min-h-screen bg-[#F6F4EE] flex flex-col items-center justify-center gap-3 px-4 text-center">
        <AlertCircle size={22} className="text-[#B4532C]" />
        <p className="text-sm font-semibold text-[#1E3A2C]">{error || "Contractor not found."}</p>
        <div className="flex gap-4">
          <button onClick={load} className="text-[13px] font-semibold text-[#B4532C] hover:underline">
            Try again
          </button>
          <button onClick={() => navigate(-1)} className="text-[13px] font-semibold text-[#1E3A2C] hover:underline">
            Go back
          </button>
        </div>
      </div>
    );
  }

  // ----- derive display values -----
  const fullName = [c.firstName, c.lastName].filter(Boolean).join(" ");
  const type = c.contractorType || "individual";
  const heading = c.businessName || fullName;
  const subline =
    type === "individual"
      ? c.businessName && c.businessName !== fullName
        ? fullName
        : ""
      : fullName
      ? `Led by ${fullName}`
      : "";
  const loc = c.workingLocation || {};
  const locationLine = [loc.city || c.serviceCity, loc.district, loc.province].filter(Boolean).join(", ");
  const initials = ((c.firstName?.[0] || "") + (c.lastName?.[0] || "")).toUpperCase() || "?";
  const avatar = c.image?.fileName && !imgFailed ? img(c.image.fileName) : null;

  const verified = c.verificationStatus === "verified";
  const checks = [
    { on: c.verification?.identity, label: "Identity checked" },
    { on: c.verification?.business, label: "Business registration checked" },
    { on: c.verification?.license, label: "Licence checked" },
  ].filter((x) => x.on);

  // Same source as the landing page card: real reviews (stats), not the stored default.
  const stats = c.stats || {};
  const ratingCount = stats.reviewCount ?? c.rating?.count ?? 0;
  const ratingAvg = Number(stats.averageRating ?? c.rating?.average ?? 0);
  const experience = experienceLabel(c.yearsExperience);
  const memberSince = c.createdAt
    ? new Date(c.createdAt).toLocaleDateString("en-GB", { month: "long", year: "numeric" })
    : "";

  const additional = c.additionalServices || [];
  const areas = c.serviceAreas || [];
  const portfolio = c.portfolio || [];
  const qualifications = c.qualifications || [];

  const PhoneButton = ({ full }) =>
    phone ? (
      <a
        href={`tel:${phone.replace(/\s+/g, "")}`}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A2C] text-white font-semibold text-sm px-5 py-3 ${
          full ? "w-full" : ""
        }`}
      >
        <Phone size={15} />
        {phone}
      </a>
    ) : (
      <button
        type="button"
        onClick={showPhone}
        disabled={phoneBusy}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A2C] hover:bg-[#16301F] disabled:opacity-70 text-white font-semibold text-sm px-5 py-3 transition-colors ${
          full ? "w-full" : ""
        }`}
      >
        {phoneBusy ? <Loader2 size={15} className="animate-spin" /> : <Phone size={15} />}
        Show phone number
      </button>
    );

  return (
    <div className="min-h-screen bg-[#F6F4EE] text-[#1E3A2C] pb-24 lg:pb-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E3A2C]/70 hover:text-[#1E3A2C] mb-5"
        >
          <ArrowLeft size={15} />
          Back
        </button>

        {/* ---------------- Header ---------------- */}
        <section className="rounded-2xl bg-white border border-[#1E3A2C]/10 p-5 sm:p-7 mb-5">
          <div className="flex flex-col sm:flex-row gap-5 sm:gap-6">
            <div className="w-28 h-28 rounded-2xl overflow-hidden bg-[#F4E1D6] flex items-center justify-center shrink-0 text-3xl font-bold text-[#B4532C]">
              {avatar ? (
                <img src={avatar} alt="" className="w-full h-full object-cover" onError={() => setImgFailed(true)} />
              ) : (
                initials
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[24px] font-extrabold leading-tight">{heading}</h1>
                {verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 text-[11.5px] font-semibold px-2.5 py-1">
                    <ShieldCheck size={13} />
                    Verified
                  </span>
                )}
              </div>
              <p className="text-[13.5px] text-[#1E3A2C]/60 mt-0.5">
                {[TYPE_LABEL[type], subline].filter(Boolean).join(" · ")}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 text-[13px]">
                {locationLine && (
                  <span className="inline-flex items-center gap-1.5 text-[#1E3A2C]/70">
                    <MapPin size={14} className="text-[#B4532C]" />
                    {locationLine}
                  </span>
                )}
                {ratingCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Star size={14} className="text-[#B4532C] fill-[#B4532C]" />
                    <span className="font-bold">{ratingAvg.toFixed(1)}</span>
                    <span className="text-[#1E3A2C]/55">
                      ({ratingCount} {ratingCount === 1 ? "review" : "reviews"})
                    </span>
                  </span>
                ) : (
                  <span className="text-[#1E3A2C]/55">New on BuildConnect</span>
                )}
              </div>

              {c.mainSpecialization && (
                <div className="flex flex-wrap gap-1.5 mt-4">
                  <Tag strong>{c.mainSpecialization}</Tag>
                  {additional.map((s) => (
                    <Tag key={s}>{s}</Tag>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6">
            <Stat icon={Clock} label="Experience" value={experience || "Not added"} />
            <Stat
              icon={Briefcase}
              label="Jobs completed here"
              value={stats.completedProjects ? stats.completedProjects : "None yet"}
            />
            <Stat
              icon={ThumbsUp}
              label="Would hire again"
              value={stats.wouldHireAgainPct != null ? `${stats.wouldHireAgainPct}%` : "No reviews yet"}
            />
            {(type === "team" || type === "company") && c.teamSize ? (
              <Stat icon={Users} label="Team size" value={c.teamSize} />
            ) : (
              <Stat icon={CalendarDays} label="Member since" value={memberSince || "Recently"} />
            )}
          </div>
        </section>

        <div className="grid lg:grid-cols-[1fr_300px] gap-5 items-start">
          {/* ---------------- Left column ---------------- */}
          <div className="space-y-5 min-w-0">
            <Card title="About">
              {c.bio ? (
                <p className="text-[14px] leading-relaxed text-[#1E3A2C]/80 whitespace-pre-line">{c.bio}</p>
              ) : (
                <p className="text-[13.5px] text-[#1E3A2C]/45">This contractor hasn't written an introduction yet.</p>
              )}
            </Card>

            <Card title={`Past work${portfolio.length ? ` (${portfolio.length})` : ""}`}>
              {portfolio.length === 0 ? (
                <p className="text-[13.5px] text-[#1E3A2C]/45">No past projects added yet.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {portfolio.map((p) => {
                    const photos = p.images?.length ? p.images : p.photo?.fileName ? [p.photo] : [];
                    const cover = photos[0]?.fileName;
                    return (
                      <button
                        key={p._id}
                        type="button"
                        disabled={!cover}
                        onClick={() => setLightbox({ project: { ...p, images: photos }, index: 0 })}
                        className="text-left group"
                      >
                        <div className="relative aspect-square rounded-xl overflow-hidden bg-[#F6F4EE]">
                          {cover && (
                            <img
                              src={img(cover)}
                              alt={p.title || ""}
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                            />
                          )}
                          {photos.length > 1 && (
                            <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 text-[10.5px] font-semibold text-white bg-black/60 rounded-full px-2 py-0.5">
                              <Images size={11} />
                              {photos.length}
                            </span>
                          )}
                        </div>
                        <p className="text-[13px] font-semibold mt-1.5 truncate">{p.title || p.caption}</p>
                        <p className="text-[11.5px] text-[#1E3A2C]/50 truncate">
                          {[p.trade, p.completionYear].filter(Boolean).join(" · ")}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card title="Where they work">
              <div className="space-y-3">
                {locationLine && (
                  <p className="flex items-center gap-2 text-[13.5px]">
                    <MapPin size={14} className="text-[#B4532C] shrink-0" />
                    Based in {locationLine}
                  </p>
                )}
                {areas.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {areas.map((a) => (
                      <span key={a} className="text-[12px] rounded-full bg-[#F6F4EE] px-3 py-1 text-[#1E3A2C]/75">
                        {a}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[13.5px] text-[#1E3A2C]/45">No service areas added yet.</p>
                )}
              </div>
            </Card>

            {qualifications.length > 0 && (
              <Card title="Qualifications & certificates">
                <div>
                  {qualifications.map((q) => (
                    <div key={q._id} className="flex items-center gap-3 py-2.5 border-b border-[#1E3A2C]/8 last:border-0">
                      <span className="w-9 h-9 rounded-lg bg-[#F6F4EE] flex items-center justify-center shrink-0">
                        <Award size={16} className="text-[#B4532C]" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-semibold truncate">{q.name}</p>
                        <p className="text-[12px] text-[#1E3A2C]/55 truncate">
                          {[q.issuer, q.year].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            <Card title="Reviews">
              {ratingCount > 0 ? (
                <div className="flex items-center gap-4">
                  <p className="text-[34px] font-extrabold leading-none">{ratingAvg.toFixed(1)}</p>
                  <div>
                    <div className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          size={15}
                          className={n <= Math.round(ratingAvg) ? "text-[#B4532C] fill-[#B4532C]" : "text-[#1E3A2C]/20"}
                        />
                      ))}
                    </div>
                    <p className="text-[12.5px] text-[#1E3A2C]/55 mt-1">
                      Based on {ratingCount} {ratingCount === 1 ? "review" : "reviews"}
                      {stats.wouldHireAgainPct != null ? ` · ${stats.wouldHireAgainPct}% would hire again` : ""}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-[13.5px] text-[#1E3A2C]/45">
                  No reviews yet. Reviews appear here after customers finish a job with this contractor.
                </p>
              )}
            </Card>
          </div>

          {/* ---------------- Right column ---------------- */}
          <aside className="space-y-5 lg:sticky lg:top-6">
            <Card className="hidden lg:block">
              <p className="text-[15px] font-bold mb-1">Contact {c.firstName}</p>
              <p className="text-[12.5px] text-[#1E3A2C]/55 mb-4">
                Call to discuss your job. Compare quotations before you decide.
              </p>
              <PhoneButton full />
              {phoneError && <p className="text-[12px] text-red-600 mt-2">{phoneError}</p>}
              {!phone && !localStorage.getItem("token") && (
                <p className="text-[11.5px] text-[#1E3A2C]/45 mt-2">You need to log in to see the phone number.</p>
              )}
            </Card>

            <Card title="Trust & verification">
              {verified || checks.length > 0 ? (
                <ul className="space-y-2.5">
                  {verified && (
                    <li className="flex items-center gap-2.5 text-[13px]">
                      <span className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center">
                        <Check size={12} className="text-emerald-700" />
                      </span>
                      Verified by BuildConnect
                    </li>
                  )}
                  {checks.map((x) => (
                    <li key={x.label} className="flex items-center gap-2.5 text-[13px]">
                      <span className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center">
                        <Check size={12} className="text-emerald-700" />
                      </span>
                      {x.label}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-[#1E3A2C]/50">
                  This contractor hasn't been verified yet. Ask to see past work before you hire.
                </p>
              )}
              {verified && c.verifiedAt && (
                <p className="text-[11.5px] text-[#1E3A2C]/45 mt-3">
                  Verified {new Date(c.verifiedAt).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}
                </p>
              )}
              <p className="text-[11.5px] text-[#1E3A2C]/45 mt-3">
                Documents stay private. Only our team reviews them.
              </p>
            </Card>
          </aside>
        </div>
      </div>

      {/* Mobile: contact button stays in reach */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 bg-white border-t border-[#1E3A2C]/10 px-4 py-3">
        <PhoneButton full />
        {phoneError && <p className="text-[12px] text-red-600 mt-1.5 text-center">{phoneError}</p>}
      </div>

      {lightbox && (
        <Lightbox
          project={lightbox.project}
          index={lightbox.index}
          onIndex={(i) => setLightbox((l) => ({ ...l, index: i }))}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}