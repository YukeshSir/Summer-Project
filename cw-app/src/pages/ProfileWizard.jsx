import React, { useState, useEffect } from "react";
import {
  Check,
  Loader2,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  HardHat,
  Upload,
  X,
  Lock,
  FileText,
  Camera,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Profile wizard — full-page "Complete your profile" form for contractors.
// Same design language as QuotationWizard. No modal.
//
//   <ProfileWizard
//     user={user}                       // prefills name, phone, email, bio...
//     existingImageUrl={string | null}  // current profile photo, if any
//     onCancel={() => ...}
//     onSubmit={(payload) => ...}       // payload contains File objects
//     submitting={boolean}
//     error={string | null}
//   />
// ---------------------------------------------------------------------------

const PROFILE_STEPS = ["Basic Info", "Professional", "Portfolio", "Credentials", "Verification"];

const CONTRACTOR_TYPES = [
  { value: "individual", label: "Individual" },
  { value: "team", label: "Team" },
  { value: "company", label: "Company" },
];

const SPECIALIZATIONS = [
  "Painting",
  "Tiling and Flooring",
  "Carpentry and Woodwork",
  "Electrical Works",
  "Plumbing Installation",
];

// Maps the trade names already stored on User.trades to the new list above.
const LEGACY_TRADE_MAP = {
  Painting: "Painting",
  "Flooring & Tiling": "Tiling and Flooring",
  Carpentry: "Carpentry and Woodwork",
  Electrical: "Electrical Works",
  Plumbing: "Plumbing Installation",
};

const EXPERIENCE_OPTIONS = [
  "Less than 1 year",
  "1–2 years",
  "3–5 years",
  "6–10 years",
  "More than 10 years",
];

const PROVINCES = [
  "Koshi",
  "Madhesh",
  "Bagmati",
  "Gandaki",
  "Lumbini",
  "Karnali",
  "Sudurpashchim",
];

// Adjust to the areas you actually want to support.
const SERVICE_AREAS = [
  "Kathmandu",
  "Lalitpur",
  "Bhaktapur",
  "Kavrepalanchok",
  "Dhading",
  "Nuwakot",
  "Sindhupalchok",
  "Makwanpur",
  "Chitwan",
  "Kaski",
];

const TEAM_SIZES = ["2–3 members", "4–5 members", "6–10 members", "More than 10 members"];

const ID_TYPES = ["Citizenship", "National ID", "Passport", "Other accepted identification"];

const INTRO_MAX = 200;
const MAX_FILE_MB = 5;

const inputClass =
  "cw-body w-full rounded-md border-[1.5px] border-[#E5E2DA] bg-white px-3.5 py-2.5 text-sm text-[#303A34] placeholder:text-[#9A9C94] focus:outline-none focus:ring-2 focus:ring-[#244C3B]/15 focus:border-[#244C3B] transition-shadow";

const optionClass = "bg-white text-[#303A34]";

function genId() {
  return Math.random().toString(36).slice(2, 10);
}

function yearOptions() {
  const now = new Date().getFullYear();
  return Array.from({ length: 31 }, (_, i) => String(now - i));
}

function experienceFromYears(years) {
  if (years == null || years === "") return "";
  const n = Number(years);
  if (Number.isNaN(n)) return "";
  if (n < 1) return EXPERIENCE_OPTIONS[0];
  if (n <= 2) return EXPERIENCE_OPTIONS[1];
  if (n <= 5) return EXPERIENCE_OPTIONS[2];
  if (n <= 10) return EXPERIENCE_OPTIONS[3];
  return EXPERIENCE_OPTIONS[4];
}

function emptyProject() {
  return { id: genId(), title: "", category: "", description: "", images: [], year: "" };
}

function emptyQualification() {
  return { id: genId(), name: "", issuer: "", year: "", file: null };
}

function isProjectStarted(p) {
  return !!(p.title.trim() || p.category || p.description.trim() || p.images.length || p.year);
}

function isQualificationStarted(q) {
  return !!(q.name.trim() || q.issuer.trim() || q.year || q.file);
}

// ---------------------------------------------------------------------------
// Small UI pieces
// ---------------------------------------------------------------------------

function Field({ label, required, hint, children }) {
  return (
    <div>
      <label className="cw-body block text-sm font-medium text-[#555A52] mb-1.5">
        {label} {required && <span className="text-[#D97745]">*</span>}
      </label>
      {children}
      {hint && <p className="cw-body text-xs text-[#777A72] mt-1.5">{hint}</p>}
    </div>
  );
}

function SectionHeading({ children, tag }) {
  return (
    <div className="mb-6">
      <div className="flex items-center gap-3">
        <h2 className="cw-display text-lg font-bold tracking-tight text-[#303A34]">
          {children}
        </h2>
        {tag && (
          <span className="cw-body text-[10.5px] font-semibold text-[#777A72] bg-[#F0EEE8] rounded-full px-2.5 py-0.5">
            {tag}
          </span>
        )}
      </div>
      <span className="block w-8 h-0.5 bg-[#D97745] mt-2" />
    </div>
  );
}

function StepIndicator({ steps, current }) {
  return (
    <div className="relative flex items-start justify-between mb-8">
      <div className="absolute top-4 left-0 right-0 h-px bg-[#E5E2DA]" />
      {steps.map((label, i) => {
        const active = i === current;
        const complete = i < current;
        return (
          <div key={label} className="relative z-10 flex flex-col items-center gap-2 flex-1">
            <span
              className={[
                "w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold border-2 transition-colors",
                active || complete
                  ? "bg-[#244C3B] border-[#244C3B] text-white"
                  : "bg-white border-[#E5E2DA] text-[#9A9C94]",
              ].join(" ")}
            >
              {complete ? <Check size={15} /> : i + 1}
            </span>
            <span
              className={[
                "cw-body text-[10px] sm:text-xs font-medium text-center",
                active ? "text-[#303A34]" : "text-[#9A9C94]",
              ].join(" ")}
            >
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function usePreview(file) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!file || !file.type?.startsWith("image/")) {
      setUrl(null);
      return;
    }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
}

function ImageThumb({ file, onRemove }) {
  const url = usePreview(file);
  return (
    <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-[#E5E2DA] bg-[#F7F5F0]">
      {url && <img src={url} alt="" className="w-full h-full object-cover" />}
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove image"
        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black"
      >
        <X size={12} />
      </button>
    </div>
  );
}

// Picks files, rejects ones over MAX_FILE_MB, and reports problems via onReject.
function FilePicker({ accept, multiple, onPick, onReject, label, icon: Icon = Upload }) {
  function handle(e) {
    const picked = Array.from(e.target.files || []);
    e.target.value = ""; // allow re-picking the same file
    const ok = [];
    for (const f of picked) {
      if (f.size > MAX_FILE_MB * 1024 * 1024) {
        onReject(`"${f.name}" is larger than ${MAX_FILE_MB} MB.`);
      } else {
        ok.push(f);
      }
    }
    if (ok.length) onPick(multiple ? ok : ok[0]);
  }

  return (
    <label className="cw-body inline-flex items-center gap-2 cursor-pointer rounded-md border-[1.5px] border-dashed border-[#D5D2C8] hover:border-[#244C3B] px-3.5 py-2.5 text-[13px] font-medium text-[#555A52] hover:text-[#303A34] transition-colors">
      <Icon size={15} />
      {label}
      <input type="file" accept={accept} multiple={multiple} onChange={handle} className="hidden" />
    </label>
  );
}

function FileChip({ file, onRemove }) {
  return (
    <div className="cw-body inline-flex items-center gap-2 rounded-md bg-[#F7F5F0] border border-[#E5E2DA] px-3 py-2 text-[13px] text-[#303A34] max-w-full">
      <FileText size={14} className="text-[#D97745] shrink-0" />
      <span className="truncate">{file.name}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove file"
        className="text-[#777A72] hover:text-[#303A34] shrink-0"
      >
        <X size={14} />
      </button>
    </div>
  );
}

function SingleFile({ file, onChange, onReject, accept, label }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {file ? (
        <FileChip file={file} onRemove={() => onChange(null)} />
      ) : (
        <FilePicker accept={accept} onPick={onChange} onReject={onReject} label={label} />
      )}
    </div>
  );
}

function ChipToggle({ selected, onClick, disabled, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={[
        "cw-body rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors disabled:opacity-30 disabled:cursor-not-allowed",
        selected
          ? "bg-[#244C3B]/10 border-[#244C3B] text-[#244C3B]"
          : "bg-white border-[#E5E2DA] text-[#555A52] hover:text-[#303A34] hover:border-[#244C3B]/50",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function ProfilePhotoPicker({ file, existingUrl, onChange, onReject }) {
  const preview = usePreview(file);
  const src = preview || existingUrl;
  return (
    <div className="flex items-center gap-4">
      <div className="w-20 h-20 rounded-full overflow-hidden bg-[#F7F5F0] border border-[#E5E2DA] flex items-center justify-center shrink-0">
        {src ? (
          <img src={src} alt="" className="w-full h-full object-cover" />
        ) : (
          <Camera size={22} className="text-[#777A72]" />
        )}
      </div>
      <div>
        <FilePicker
          accept="image/*"
          onPick={onChange}
          onReject={onReject}
          label={src ? "Change photo" : "Upload photo"}
        />
        <p className="cw-body text-xs text-[#777A72] mt-1.5">
          A clear face photo or logo. JPG or PNG, up to {MAX_FILE_MB} MB.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Validation (returns an error message, or null when the step is valid)
// ---------------------------------------------------------------------------

function validateStep(step, form, hasExistingPhoto, hasExistingId) {
  switch (step) {
    case 0: {
      if (!form.photo && !hasExistingPhoto) return "Please upload a profile picture.";
      if (!form.fullName.trim()) {
        return form.contractorType === "individual"
          ? "Please enter your full name."
          : form.contractorType === "team"
          ? "Please enter the team leader's name."
          : "Please enter the authorized representative's name.";
      }
      if (form.contractorType !== "individual" && !form.businessName.trim()) {
        return form.contractorType === "team"
          ? "Please enter your team name."
          : "Please enter your company name.";
      }
      if (form.fullName.trim().split(/\s+/).length < 2) {
        return "Please enter a first and last name.";
      }
      if (!/^\+?[0-9\s-]{8,16}$/.test(form.phone.trim())) {
        return "Please enter a valid phone number.";
      }
      if (!form.intro.trim()) return "Please write a short introduction.";
      return null;
    }
    case 1: {
      if (!form.mainSpecialization) return "Please choose your main specialization.";
      if (!form.yearsExperience) return "Please select your years of experience.";
      if (!form.province || !form.district.trim() || !form.city.trim()) {
        return "Please fill in your province, district and city / municipality.";
      }
      if (form.serviceAreas.length === 0) return "Please select at least one service area.";
      if (form.contractorType === "team" && !form.teamSize) return "Please select your team size.";
      return null;
    }
    case 2: {
      for (const p of form.projects) {
        if (isProjectStarted(p) && (!p.title.trim() || !p.category)) {
          return "Each project needs a title and a category. Fill them in or remove the project.";
        }
        if (p.images.length > 8) return "A project can have up to 8 images.";
      }
      return null;
    }
    case 3: {
      for (const q of form.qualifications) {
        if (isQualificationStarted(q) && (!q.name.trim() || !q.issuer.trim())) {
          return "Each qualification needs a name and an issuing organization. Fill them in or remove it.";
        }
      }
      return null;
    }
    case 4: {
      const started = form.idType || form.idNumber.trim() || form.idImage;
      if (started && (!form.idType || !form.idNumber.trim() || (!form.idImage && !hasExistingId))) {
        return "To request verification, add the document type, number and an image of the document.";
      }
      return null;
    }
    default:
      return null;
  }
}

function buildProfilePayload(form) {
  const verificationProvided =
    form.idType || form.idNumber.trim() || form.idImage || form.businessRegDoc || form.licenseDoc;
  return {
    contractorType: form.contractorType,
    fullName: form.fullName.trim(),
    businessName: form.contractorType === "individual" ? "" : form.businessName.trim(),
    phone: form.phone.trim(),
    email: form.email,
    intro: form.intro.trim(),
    profilePicture: form.photo, // File | null (null = keep the existing photo)

    mainSpecialization: form.mainSpecialization,
    additionalServices: form.additionalServices,
    yearsExperience: form.yearsExperience,
    location: {
      province: form.province,
      district: form.district.trim(),
      city: form.city.trim(),
    },
    serviceAreas: form.serviceAreas,
    teamSize: form.contractorType === "individual" ? "" : form.teamSize,

    portfolio: form.projects.filter(isProjectStarted).map((p) => ({
      title: p.title.trim(),
      category: p.category,
      description: p.description.trim(),
      images: p.images, // File[]
      completionYear: p.year,
    })),

    qualifications: form.qualifications.filter(isQualificationStarted).map((q) => ({
      name: q.name.trim(),
      issuingOrganization: q.issuer.trim(),
      yearObtained: q.year,
      document: q.file, // File | null
    })),

    // Private: admins only. Customers never see these, only the badge.
    verification: verificationProvided
      ? {
          idType: form.idType,
          idNumber: form.idNumber.trim(),
          idImage: form.idImage,
          businessRegistrationDocument:
            form.contractorType === "company" ? form.businessRegDoc : null,
          licenseDocument: form.licenseDoc,
        }
      : null,
  };
}

// ---------------------------------------------------------------------------
// Wizard
// ---------------------------------------------------------------------------

export default function ProfileWizard({
  user,
  existingImageUrl,
  initialStep = 0, // which step to open on (the profile page's Edit buttons use this)
  editing = false, // true once the profile exists
  onCancel,
  onSubmit,
  submitting,
  error,
}) {
  const [step, setStep] = useState(initialStep);
  const [stepError, setStepError] = useState(null);

  const [form, setForm] = useState(() => ({
    photo: null,
    contractorType: user?.contractorType || "individual",
    fullName: [user?.firstName, user?.lastName].filter(Boolean).join(" "),
    businessName: user?.businessName || "",
    phone: user?.phone || "+977 ",
    email: user?.email || "",
    intro: user?.bio || "",

    mainSpecialization: user?.mainSpecialization || LEGACY_TRADE_MAP[user?.trades?.[0]] || "",
    additionalServices: user?.additionalServices?.length
      ? user.additionalServices
      : (user?.trades || [])
          .slice(1)
          .map((t) => LEGACY_TRADE_MAP[t])
          .filter(Boolean),
    yearsExperience: experienceFromYears(user?.yearsExperience),
    province: user?.workingLocation?.province || "",
    district: user?.workingLocation?.district || "",
    city: user?.workingLocation?.city || user?.serviceCity || "",
    serviceAreas: user?.serviceAreas || [],
    teamSize: user?.teamSize || "",

    projects: [emptyProject()],
    qualifications: [emptyQualification()],

    idType: "",
    idNumber: "",
    idImage: null,
    businessRegDoc: null,
    licenseDoc: null,
  }));

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleIn(key, value) {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].includes(value)
        ? prev[key].filter((v) => v !== value)
        : [...prev[key], value],
    }));
  }

  function updateItem(listKey, id, field, value) {
    setForm((prev) => ({
      ...prev,
      [listKey]: prev[listKey].map((it) => (it.id === id ? { ...it, [field]: value } : it)),
    }));
  }

  function removeItem(listKey, id, makeEmpty) {
    setForm((prev) => {
      const next = prev[listKey].filter((it) => it.id !== id);
      return { ...prev, [listKey]: next.length ? next : [makeEmpty()] };
    });
  }

  function handleNext() {
    const err = validateStep(step, form, !!existingImageUrl, hasExistingId);
    if (err) {
      setStepError(err);
      return;
    }
    setStepError(null);
    setStep((s) => Math.min(s + 1, PROFILE_STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleBack() {
    setStepError(null);
    setStep((s) => Math.max(s - 1, 0));
  }

  function handleFinalSubmit() {
    // Re-check every step so nothing slips through by jumping around.
    for (let i = 0; i < PROFILE_STEPS.length; i++) {
      const err = validateStep(i, form, !!existingImageUrl, hasExistingId);
      if (err) {
        setStep(i);
        setStepError(err);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }
    setStepError(null);
    onSubmit(buildProfilePayload(form));
  }

  const hasExistingId = !!user?.verificationSubmitted?.id;
  const savedProjects = user?.portfolio?.length || 0;
  const savedQualifications = user?.qualifications?.length || 0;
  const isLastStep = step === PROFILE_STEPS.length - 1;
  const textareaClass = `${inputClass} resize-none`;
  const isIndividual = form.contractorType === "individual";
  const isTeam = form.contractorType === "team";
  const isCompany = form.contractorType === "company";
  const years = yearOptions();
  const reject = (msg) => setStepError(msg);

  const nameLabel = isIndividual
    ? "Full name"
    : isTeam
    ? "Team leader / contact person"
    : "Authorized representative";
  const businessLabel = isTeam ? "Team name" : "Company name";

  return (
    <div className="min-h-screen bg-[#F7F5F0] py-10 px-4 sm:px-6">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@600;800&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      <div className="max-w-2xl mx-auto">
        {/* Logo */}
        <div className="mb-8 flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#244C3B]">
            <HardHat size={18} className="text-white" strokeWidth={2.5} />
          </div>
          <span className="cw-display text-[15px] font-extrabold tracking-tight text-[#244C3B]">
            Build<span className="text-[#D97745]">Connect</span>
          </span>
        </div>

        <h1 className="cw-display text-2xl sm:text-3xl font-bold tracking-tight text-[#303A34] mb-2">
          {editing ? "Edit your profile" : "Complete your profile"}
        </h1>
        <p className="cw-body text-sm text-[#777A72] mb-8">
          {editing
            ? "Change anything below, then save on the last step."
            : "Tell customers who you are and what you do."}
        </p>

        <StepIndicator steps={PROFILE_STEPS} current={step} />

        <div className="bg-white rounded-lg border border-[#E5E2DA] shadow-sm p-6 sm:p-8">
          {/* ---------------- Step 1: Basic information ---------------- */}
          {step === 0 && (
            <div>
              <SectionHeading>Basic Information</SectionHeading>
              <div className="space-y-5">
                <Field label="Profile picture" required>
                  <ProfilePhotoPicker
                    file={form.photo}
                    existingUrl={existingImageUrl}
                    onChange={(f) => setField("photo", f)}
                    onReject={reject}
                  />
                </Field>

                <Field label="Contractor type" required>
                  <div className="flex flex-wrap gap-5 pt-1">
                    {CONTRACTOR_TYPES.map((t) => (
                      <label
                        key={t.value}
                        className="cw-body inline-flex items-center gap-2 text-sm text-[#555A52] cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="contractorType"
                          value={t.value}
                          checked={form.contractorType === t.value}
                          onChange={() => setField("contractorType", t.value)}
                          className="accent-[#244C3B]"
                        />
                        {t.label}
                      </label>
                    ))}
                  </div>
                </Field>

                {!isIndividual && (
                  <Field label={businessLabel} required>
                    <input
                      className={inputClass}
                      value={form.businessName}
                      onChange={(e) => setField("businessName", e.target.value)}
                      placeholder={isTeam ? "e.g. Maharjan Painting Crew" : "e.g. BuildConnect Pvt. Ltd."}
                    />
                  </Field>
                )}

                <Field label={nameLabel} required>
                  <input
                    className={inputClass}
                    value={form.fullName}
                    onChange={(e) => setField("fullName", e.target.value)}
                    placeholder="Your full name"
                  />
                </Field>

                <div className="grid sm:grid-cols-2 gap-5">
                  <Field label="Phone number" required>
                    <input
                      type="tel"
                      className={inputClass}
                      value={form.phone}
                      onChange={(e) => setField("phone", e.target.value)}
                      placeholder="+977 98XXXXXXXX"
                    />
                  </Field>
                  <Field label="Email" hint="From your registration. It can't be changed here.">
                    <input
                      className={`${inputClass} opacity-60 cursor-not-allowed`}
                      value={form.email}
                      readOnly
                      disabled
                    />
                  </Field>
                </div>

                <Field label="Short introduction" required>
                  <textarea
                    rows={4}
                    maxLength={INTRO_MAX}
                    className={textareaClass}
                    value={form.intro}
                    onChange={(e) => setField("intro", e.target.value)}
                    placeholder="Experienced contractor specializing in painting and renovation work."
                  />
                  <p className="cw-body text-xs text-[#777A72] mt-1.5 text-right">
                    {form.intro.length}/{INTRO_MAX}
                  </p>
                </Field>
              </div>
            </div>
          )}

          {/* ---------------- Step 2: Professional details ---------------- */}
          {step === 1 && (
            <div>
              <SectionHeading>Professional Details</SectionHeading>
              <div className="space-y-5">
                <Field label="Main specialization" required>
                  <select
                    className={inputClass}
                    value={form.mainSpecialization}
                    onChange={(e) => {
                      const v = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        mainSpecialization: v,
                        additionalServices: prev.additionalServices.filter((s) => s !== v),
                      }));
                    }}
                  >
                    <option value="" className={optionClass}>
                      Select one
                    </option>
                    {SPECIALIZATIONS.map((s) => (
                      <option key={s} value={s} className={optionClass}>
                        {s}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Additional services" hint="Optional. Pick any other work you can do.">
                  <div className="flex flex-wrap gap-2">
                    {SPECIALIZATIONS.map((s) => (
                      <ChipToggle
                        key={s}
                        selected={form.additionalServices.includes(s)}
                        disabled={s === form.mainSpecialization}
                        onClick={() => toggleIn("additionalServices", s)}
                      >
                        {s}
                      </ChipToggle>
                    ))}
                  </div>
                </Field>

                <Field label="Years of experience" required>
                  <select
                    className={inputClass}
                    value={form.yearsExperience}
                    onChange={(e) => setField("yearsExperience", e.target.value)}
                  >
                    <option value="" className={optionClass}>
                      Select one
                    </option>
                    {EXPERIENCE_OPTIONS.map((o) => (
                      <option key={o} value={o} className={optionClass}>
                        {o}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Working location" required>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <select
                      className={inputClass}
                      value={form.province}
                      onChange={(e) => setField("province", e.target.value)}
                      aria-label="Province"
                    >
                      <option value="" className={optionClass}>
                        Province
                      </option>
                      {PROVINCES.map((p) => (
                        <option key={p} value={p} className={optionClass}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <input
                      className={inputClass}
                      value={form.district}
                      onChange={(e) => setField("district", e.target.value)}
                      placeholder="District"
                      aria-label="District"
                    />
                    <input
                      className={inputClass}
                      value={form.city}
                      onChange={(e) => setField("city", e.target.value)}
                      placeholder="City / Municipality"
                      aria-label="City or municipality"
                    />
                  </div>
                </Field>

                <Field label="Service areas" required hint="Where are you willing to work?">
                  <div className="flex flex-wrap gap-2">
                    {SERVICE_AREAS.map((a) => (
                      <ChipToggle
                        key={a}
                        selected={form.serviceAreas.includes(a)}
                        onClick={() => toggleIn("serviceAreas", a)}
                      >
                        {a}
                      </ChipToggle>
                    ))}
                  </div>
                </Field>

                {(isTeam || isCompany) && (
                  <Field label="Team size" required={isTeam}>
                    <select
                      className={inputClass}
                      value={form.teamSize}
                      onChange={(e) => setField("teamSize", e.target.value)}
                    >
                      <option value="" className={optionClass}>
                        Select one
                      </option>
                      {TEAM_SIZES.map((t) => (
                        <option key={t} value={t} className={optionClass}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
              </div>
            </div>
          )}

          {/* ---------------- Step 3: Portfolio ---------------- */}
          {step === 2 && (
            <div>
              <SectionHeading tag="Optional, but recommended">Portfolio / Previous Work</SectionHeading>
              {savedProjects > 0 && (
                <p className="cw-body text-[13px] text-[#777A72] -mt-3 mb-6">
                  You already have {savedProjects} saved {savedProjects === 1 ? "project" : "projects"}.
                  Projects you add here are added to them. To remove one, use the trash icon on your profile page.
                </p>
              )}
              <div className="space-y-6">
                {form.projects.map((p, idx) => (
                  <div key={p.id} className="rounded-xl border border-[#E5E2DA] p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="cw-body text-sm font-semibold text-[#303A34]">Project {idx + 1}</p>
                      {(form.projects.length > 1 || isProjectStarted(p)) && (
                        <button
                          type="button"
                          onClick={() => removeItem("projects", p.id, emptyProject)}
                          className="cw-body inline-flex items-center gap-1.5 text-[12.5px] text-[#777A72] hover:text-red-600"
                        >
                          <Trash2 size={13} />
                          Remove
                        </button>
                      )}
                    </div>

                    <Field label="Project title">
                      <input
                        className={inputClass}
                        value={p.title}
                        onChange={(e) => updateItem("projects", p.id, "title", e.target.value)}
                        placeholder="e.g. Living Room Painting"
                      />
                    </Field>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <Field label="Project category">
                        <select
                          className={inputClass}
                          value={p.category}
                          onChange={(e) => updateItem("projects", p.id, "category", e.target.value)}
                        >
                          <option value="" className={optionClass}>
                            Select one
                          </option>
                          {SPECIALIZATIONS.map((s) => (
                            <option key={s} value={s} className={optionClass}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Completion year">
                        <select
                          className={inputClass}
                          value={p.year}
                          onChange={(e) => updateItem("projects", p.id, "year", e.target.value)}
                        >
                          <option value="" className={optionClass}>
                            Select year
                          </option>
                          {years.map((y) => (
                            <option key={y} value={y} className={optionClass}>
                              {y}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>

                    <Field label="Project description">
                      <textarea
                        rows={3}
                        className={textareaClass}
                        value={p.description}
                        onChange={(e) => updateItem("projects", p.id, "description", e.target.value)}
                        placeholder="Interior wall painting of a residential living room."
                      />
                    </Field>

                    <Field label="Project images" hint="Before and after photos work well.">
                      <div className="flex flex-wrap gap-2.5">
                        {p.images.map((file, i) => (
                          <ImageThumb
                            key={`${file.name}-${i}`}
                            file={file}
                            onRemove={() =>
                              updateItem(
                                "projects",
                                p.id,
                                "images",
                                p.images.filter((_, j) => j !== i)
                              )
                            }
                          />
                        ))}
                        <FilePicker
                          accept="image/*"
                          multiple
                          onPick={(files) =>
                            updateItem("projects", p.id, "images", [...p.images, ...files])
                          }
                          onReject={reject}
                          label="Add images"
                        />
                      </div>
                    </Field>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => setField("projects", [...form.projects, emptyProject()])}
                  className="cw-body flex items-center gap-1.5 text-[13px] font-semibold text-[#244C3B] hover:text-[#1c3b2d]"
                >
                  <Plus size={15} />
                  Add Another Project
                </button>
              </div>
            </div>
          )}

          {/* ---------------- Step 4: Qualifications ---------------- */}
          {step === 3 && (
            <div>
              <SectionHeading tag="Optional">Qualifications &amp; Certificates</SectionHeading>
              <p className="cw-body text-sm text-[#777A72] -mt-3 mb-6">
                Formal qualifications aren't required. Add any training, safety certificates or
                licenses that help customers trust you.
              </p>
              {savedQualifications > 0 && (
                <p className="cw-body text-[13px] text-[#777A72] mb-6">
                  You already have {savedQualifications} saved. New ones are added to them. To remove one, use the
                  trash icon on your profile page.
                </p>
              )}
              <div className="space-y-6">
                {form.qualifications.map((q, idx) => (
                  <div key={q.id} className="rounded-xl border border-[#E5E2DA] p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="cw-body text-sm font-semibold text-[#303A34]">
                        Qualification {idx + 1}
                      </p>
                      {(form.qualifications.length > 1 || isQualificationStarted(q)) && (
                        <button
                          type="button"
                          onClick={() => removeItem("qualifications", q.id, emptyQualification)}
                          className="cw-body inline-flex items-center gap-1.5 text-[12.5px] text-[#777A72] hover:text-red-600"
                        >
                          <Trash2 size={13} />
                          Remove
                        </button>
                      )}
                    </div>

                    <Field label="Qualification / certificate name">
                      <input
                        className={inputClass}
                        value={q.name}
                        onChange={(e) => updateItem("qualifications", q.id, "name", e.target.value)}
                        placeholder="e.g. Electrical training certificate"
                      />
                    </Field>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <Field label="Issuing organization">
                        <input
                          className={inputClass}
                          value={q.issuer}
                          onChange={(e) =>
                            updateItem("qualifications", q.id, "issuer", e.target.value)
                          }
                          placeholder="e.g. CTEVT"
                        />
                      </Field>
                      <Field label="Year obtained">
                        <select
                          className={inputClass}
                          value={q.year}
                          onChange={(e) => updateItem("qualifications", q.id, "year", e.target.value)}
                        >
                          <option value="" className={optionClass}>
                            Select year
                          </option>
                          {years.map((y) => (
                            <option key={y} value={y} className={optionClass}>
                              {y}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>

                    <Field label="Certificate document" hint={`PDF or image, up to ${MAX_FILE_MB} MB.`}>
                      <SingleFile
                        file={q.file}
                        onChange={(f) => updateItem("qualifications", q.id, "file", f)}
                        onReject={reject}
                        accept="application/pdf,image/*"
                        label="Upload certificate"
                      />
                    </Field>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setField("qualifications", [...form.qualifications, emptyQualification()])
                  }
                  className="cw-body flex items-center gap-1.5 text-[13px] font-semibold text-[#244C3B] hover:text-[#1c3b2d]"
                >
                  <Plus size={15} />
                  Add Another Qualification
                </button>
              </div>
            </div>
          )}

          {/* ---------------- Step 5: Verification ---------------- */}
          {step === 4 && (
            <div>
              <SectionHeading tag="Reviewed by an admin">Verification</SectionHeading>

              <div className="flex gap-3 rounded-md border border-[#244C3B]/15 bg-[#244C3B]/5 px-4 py-3.5 mb-6">
                <Lock size={16} className="text-[#244C3B] shrink-0 mt-0.5" />
                <p className="cw-body text-[13px] text-[#555A52] leading-relaxed">
                  These documents are private. Only admins can review them to update your
                  verification status. Customers will only see the verification badge, never your
                  documents. You can skip this step and verify later.
                </p>
              </div>

              {hasExistingId && (
                <p className="cw-body text-[13px] text-[#777A72] mb-5">
                  An identity document is already on file. Upload a new image only if you want to replace it.
                </p>
              )}
              <div className="space-y-5">
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Identity document type" required>
                    <select
                      className={inputClass}
                      value={form.idType}
                      onChange={(e) => setField("idType", e.target.value)}
                    >
                      <option value="" className={optionClass}>
                        Select one
                      </option>
                      {ID_TYPES.map((t) => (
                        <option key={t} value={t} className={optionClass}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Identity document number" required>
                    <input
                      className={inputClass}
                      value={form.idNumber}
                      onChange={(e) => setField("idNumber", e.target.value)}
                      autoComplete="off"
                    />
                  </Field>
                </div>

                <Field
                  label="Identity document image"
                  required
                  hint={`JPG, PNG or PDF, up to ${MAX_FILE_MB} MB.`}
                >
                  <SingleFile
                    file={form.idImage}
                    onChange={(f) => setField("idImage", f)}
                    onReject={reject}
                    accept="image/*,application/pdf"
                    label="Upload document"
                  />
                </Field>

                {isCompany && (
                  <Field label="Business registration document">
                    <SingleFile
                      file={form.businessRegDoc}
                      onChange={(f) => setField("businessRegDoc", f)}
                      onReject={reject}
                      accept="application/pdf,image/*"
                      label="Upload registration"
                    />
                  </Field>
                )}

                <Field label="Relevant license" hint="Only if your work requires one.">
                  <SingleFile
                    file={form.licenseDoc}
                    onChange={(f) => setField("licenseDoc", f)}
                    onReject={reject}
                    accept="application/pdf,image/*"
                    label="Upload license"
                  />
                </Field>
              </div>
            </div>
          )}

          {(stepError || (isLastStep && error)) && (
            <div
              role="alert"
              className="cw-body mt-6 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600"
            >
              {stepError || error}
            </div>
          )}

          {/* Footer nav */}
          <div className="flex items-center justify-between mt-8 pt-6 border-t border-[#E5E2DA]">
            <button
              type="button"
              onClick={step === 0 ? onCancel : handleBack}
              disabled={submitting}
              className="cw-body inline-flex items-center gap-1.5 text-sm font-semibold text-[#777A72] hover:text-[#303A34] px-4 py-2.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ArrowLeft size={15} />
              {step === 0 ? "Cancel" : "Back"}
            </button>

            {!isLastStep ? (
              <button
                type="button"
                onClick={handleNext}
                className="cw-body inline-flex items-center gap-2 rounded-md bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold px-6 py-2.5 text-sm transition-colors shadow-sm"
              >
                Next: {PROFILE_STEPS[step + 1]}
                <ArrowRight size={15} />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinalSubmit}
                disabled={submitting}
                className="cw-body inline-flex items-center gap-2 rounded-md bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold px-6 py-2.5 text-sm transition-colors shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting && <Loader2 size={14} className="animate-spin" />}
                {submitting ? "Saving..." : "Save Profile"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}