import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Check,
  ArrowRight,
  ArrowLeft,
  HardHat,
  Camera,
  X,
  PaintRoller,
  Grid3x3,
  Hammer,
  Zap,
  Wrench,
} from "lucide-react";
import { createProject } from "../services/projectService";

// ---------------------------------------------------------------------------
// Post a project:
//   0. Choose a service  ->  then that service's own form.
// Five services: Painting, Tiling & Flooring, Carpentry, Electrical and Plumbing. Each is a short 3-step form:
//   1. Basic Info  ->  2. <Service> Details  ->  3. Budget & Timeline
// Steps 1 and 3 are shared. Only step 2 differs per service.
// Measurements are optional and "I don't know" is always an answer.
//
// To add another service later: set `available: true` below, add an entry to
// DETAIL_STEP, a validator in STEP_VALIDATORS, and a step block next to the
// Painting and Tiling ones where `steps[stepIndex].key` is checked.
// `name` must match the service name the backend (Project-Controller.ts) expects.
// ---------------------------------------------------------------------------

const SERVICE_OPTIONS = [
  { key: "painting", name: "Painting", icon: PaintRoller, title: "Painting", description: "Interior and exterior painting and wall preparation.", available: true },
  { key: "tiling-and-flooring", name: "Tiling and Flooring", icon: Grid3x3, title: "Tiling and flooring", description: "Floor and wall tiling, marble and wooden flooring.", available: true },
  { key: "carpentry-and-woodwork", name: "Carpentry and Woodwork", icon: Hammer, title: "Carpentry and woodwork", description: "Doors, windows, wardrobes and custom furniture.", available: true },
  { key: "electrical-works", name: "Electrical Works", icon: Zap, title: "Electrical works", description: "Wiring, lighting, switchboards and safety checks.", available: true },
  { key: "plumbing-installation", name: "Plumbing Installation", icon: Wrench, title: "Plumbing installation", description: "Pipe fitting, fixtures, water tanks and leak repairs.", available: true },
];

// Every service shares the first and last step; only the middle one differs.
const DETAIL_STEP = {
  painting: { key: "painting", label: "Painting Details" },
  "tiling-and-flooring": { key: "tiling", label: "Tiling Details" },
  "carpentry-and-woodwork": { key: "carpentry", label: "Carpentry Details" },
  "electrical-works": { key: "electrical", label: "Electrical Details" },
  "plumbing-installation": { key: "plumbing", label: "Plumbing Details" },
};
const stepsFor = (service) => [
  { key: "basic", label: "Basic Info" },
  DETAIL_STEP[service] || DETAIL_STEP.painting,
  { key: "budget", label: "Budget & Timeline" },
];

const SURFACES = [
  "Bedroom",
  "Living Room",
  "Kitchen",
  "Bathroom",
  "Entire House",
  "Exterior Walls",
  "Office / Commercial Space",
  "Other",
];

// "Number of rooms" only makes sense for these (kept in sync with Project-Controller.ts)
const ROOM_SURFACES = ["Bedroom", "Living Room", "Kitchen", "Bathroom", "Entire House", "Office / Commercial Space"];

const WALL_AREAS = ["Below 500 sq. ft.", "500–1,000 sq. ft.", "1,000–2,000 sq. ft.", "Above 2,000 sq. ft.", "I don't know"];
const PAINTING_TYPES = ["New Painting", "Repainting", "Touch-up / Repair"];
const PAINT_TYPES = ["Emulsion", "Distemper", "Enamel", "Not Sure"];
const URGENCIES = ["Flexible", "Within a Week", "As Soon As Possible"];

// Tiling and Flooring (kept in sync with Project-Controller.ts)
const TILING_TARGETS = ["Floor", "Wall", "Bathroom", "Kitchen", "Living room", "Balcony", "Other"];
const TILING_WORK_TYPES = ["New installation", "Replacement", "Repair"];
const TILING_SIZES = ["Below 100 sq. ft.", "100–300 sq. ft.", "300–500 sq. ft.", "Above 500 sq. ft.", "I don't know"];
const SURFACE_CONDITIONS = ["Bare surface", "Existing tiles", "Damaged/cracked surface", "Other / Not sure"];
const TILE_MATERIALS = ["Ceramic", "Porcelain", "Marble", "Granite", "Wooden flooring", "Not sure"];
const REMOVAL_OPTIONS = ["Yes", "No", "Not sure"];

// Carpentry and Woodwork (kept in sync with Project-Controller.ts)
const CARPENTRY_WORK = ["Door", "Window", "Wardrobe", "Kitchen cabinet", "Furniture", "Wooden partition", "Repair", "Other"];
const CARPENTRY_TYPES = ["New installation", "Repair", "Replacement", "Custom-made"];
const CARPENTRY_MATERIALS = ["Solid wood", "Plywood", "MDF", "Laminate", "Not sure"];
const YES_NO = ["Yes", "No"];
const REFERENCE_OPTIONS = ["Upload photo", "No"];
const MAX_REFERENCE_PHOTOS = 3;

// Electrical Works (kept in sync with Project-Controller.ts)
const ELECTRICAL_WORK = [
  "New wiring",
  "Light installation",
  "Fan installation",
  "Switch/socket installation",
  "Repair",
  "Inspection",
  "Other",
];
const ELECTRICAL_WHERE = ["Bedroom", "Living room", "Kitchen", "Bathroom", "Entire house", "Office", "Other"];
const ELECTRICAL_POINTS = ["1–5", "6–10", "11–20", "Above 20", "I don't know"];
const ELECTRICAL_TYPES = ["New installation", "Repair", "Replacement"];
const ELECTRICAL_MATERIALS = ["Yes", "No", "Some materials available", "Not sure"];
const PROBLEM_OPTIONS = ["Yes", "No", "Not sure"];

// Plumbing Installation (kept in sync with Project-Controller.ts)
const PLUMBING_WORK = [
  "Pipe installation",
  "Leak repair",
  "Tap installation",
  "Sink installation",
  "Toilet installation",
  "Shower installation",
  "Water tank installation",
  "Drainage work",
  "Other",
];
const PLUMBING_WHERE = ["Bathroom", "Kitchen", "Outdoor", "Entire house", "Other"];
const PLUMBING_TYPES = ["New installation", "Repair", "Replacement"];
const PLUMBING_CONDITIONS = ["New construction", "Existing plumbing", "Damaged/leaking", "Not sure"];
const PLUMBING_MATERIALS = ["Yes", "No", "Some available", "Not sure"];

// Text that changes with the service on the shared Basic Info step.
const BASIC_HINTS = {
  painting: {
    title: "e.g. Repaint 2-bedroom apartment",
    description: "e.g. Two bedrooms and a hallway need repainting. Walls are currently white and I'd like a light grey.",
    photoLabel: "Project photos",
    photoHint: "Photos of the walls help contractors give a better price.",
  },
  "tiling-and-flooring": {
    title: "e.g. New tiles for bathroom floor",
    description: "e.g. Old kitchen floor tiles are cracked and need replacing. I'd like new anti-slip tiles.",
    photoLabel: "Photos of the existing area",
    photoHint: "Photos of the current floor or walls help contractors give a better price.",
  },
  "plumbing-installation": {
    title: "e.g. Fix leaking kitchen tap",
    description: "e.g. The kitchen tap has been dripping for a week and the pipe under the sink is also leaking.",
    photoLabel: "Photos of the area",
    photoHint: "Photos of the leak, the fixture or the space help plumbers give a better price.",
  },
  "electrical-works": {
    title: "e.g. Install lights and fans in new bedroom",
    description: "e.g. I need 4 ceiling lights and 2 fans installed in the new rooms upstairs. Wiring is already in the walls.",
    photoLabel: "Photos of the area",
    photoHint: "Photos of the room, switchboard or the problem help electricians give a better price.",
  },
  "carpentry-and-woodwork": {
    title: "e.g. Custom wardrobe for master bedroom",
    description: "e.g. I need a built-in wardrobe with sliding doors along one wall. The bedroom door also needs repair.",
    photoLabel: "Photos of the area or item",
    photoHint: "Photos of the space, or of the item to repair, help carpenters give a better price.",
  },
};

const MAX_PHOTOS = 8;
const MAX_PHOTO_MB = 5;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const emptyForm = {
  title: "",
  shortDescription: "",
  location: "",
  surfaces: [],
  otherSurface: "",
  rooms: "",
  wallArea: "",
  paintingType: "",
  paintType: "",
  // Tiling and Flooring
  tilingAreas: [],
  tilingOther: "",
  tilingWorkType: "",
  tilingSize: "",
  surfaceCondition: "",
  tileMaterial: "",
  removal: "",
  // Carpentry and Woodwork
  carpentryWork: [],
  carpentryOther: "",
  carpentryType: "",
  carpentryItems: "",
  hasMeasurements: "",
  lengthFt: "",
  widthFt: "",
  heightFt: "",
  carpentryMaterial: "",
  referenceDesign: "",
  // Electrical Works
  electricalWork: [],
  electricalWorkOther: "",
  electricalWhere: [],
  electricalWhereOther: "",
  electricalPoints: "",
  electricalType: "",
  electricalMaterials: "",
  electricalProblem: "",
  electricalProblemText: "",
  // Plumbing Installation
  plumbingWork: [],
  plumbingWorkOther: "",
  plumbingWhere: [],
  plumbingWhereOther: "",
  plumbingType: "",
  plumbingCondition: "",
  plumbingMaterials: "",
  plumbingCount: "",
  budget: "",
  startDate: "",
  urgency: "Flexible",
};

// Shared by every service. (New key: older drafts had a different shape.)
const DRAFT_STORAGE_KEY = "postProject:draft";

const showsRooms = (surfaces) => surfaces.some((s) => ROOM_SURFACES.includes(s));

const todayISO = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

const inputClass =
  "cw-body w-full rounded-md border-[1.5px] border-[#E5E2DA] bg-white px-3.5 py-2.5 text-sm text-[#303A34] placeholder:text-[#777A72]/70 focus:outline-none focus:ring-2 focus:ring-[#244C3B]/15 focus:border-[#244C3B] transition-shadow";
const inputErrorClass = "border-red-400 focus:border-red-500 focus:ring-red-400/20";

const STEP_VALIDATORS = {
  basic: (form) => {
    const errors = {};
    if (!form.title.trim()) errors.title = "Give your project a short title";
    if (!form.shortDescription.trim()) errors.shortDescription = "Tell us briefly what work you need";
    if (!form.location.trim()) errors.location = "Tell us where the work is";
    return errors;
  },
  painting: (form) => {
    const errors = {};
    if (form.surfaces.length === 0) errors.surfaces = "Select at least one option";
    if (form.surfaces.includes("Other") && !form.otherSurface.trim()) {
      errors.otherSurface = "Tell us what else needs painting";
    }
    if (form.rooms !== "" && showsRooms(form.surfaces)) {
      const n = Number(form.rooms);
      if (!Number.isInteger(n) || n < 1 || n > 50) errors.rooms = "Enter a number from 1 to 50";
    }
    if (!form.paintingType) errors.paintingType = "Select the type of painting";
    return errors;
  },
  tiling: (form) => {
    const errors = {};
    if (form.tilingAreas.length === 0) errors.tilingAreas = "Select at least one option";
    if (form.tilingAreas.includes("Other") && !form.tilingOther.trim()) {
      errors.tilingOther = "Tell us what else needs tiling or flooring";
    }
    if (!form.tilingWorkType) errors.tilingWorkType = "Select the type of work";
    return errors;
  },
  plumbing: (form) => {
    const errors = {};
    if (form.plumbingWork.length === 0) errors.plumbingWork = "Select at least one option";
    if (form.plumbingWork.includes("Other") && !form.plumbingWorkOther.trim()) {
      errors.plumbingWorkOther = "Please describe the work";
    }
    if (form.plumbingWhere.length === 0) errors.plumbingWhere = "Select where the work is needed";
    if (form.plumbingWhere.includes("Other") && !form.plumbingWhereOther.trim()) {
      errors.plumbingWhereOther = "Tell us where else the work is needed";
    }
    if (!form.plumbingType) errors.plumbingType = "Select one option";
    if (form.plumbingCount !== "") {
      const n = Number(form.plumbingCount);
      if (!Number.isInteger(n) || n < 1 || n > 100) errors.plumbingCount = "Enter a number from 1 to 100";
    }
    return errors;
  },
  electrical: (form) => {
    const errors = {};
    if (form.electricalWork.length === 0) errors.electricalWork = "Select at least one option";
    if (form.electricalWork.includes("Other") && !form.electricalWorkOther.trim()) {
      errors.electricalWorkOther = "Tell us what else you need";
    }
    if (form.electricalWhere.length === 0) errors.electricalWhere = "Select where the work is needed";
    if (form.electricalWhere.includes("Other") && !form.electricalWhereOther.trim()) {
      errors.electricalWhereOther = "Tell us where else the work is needed";
    }
    if (!form.electricalType) errors.electricalType = "Select one option";
    return errors;
  },
  carpentry: (form) => {
    const errors = {};
    if (form.carpentryWork.length === 0) errors.carpentryWork = "Select at least one option";
    if (form.carpentryWork.includes("Other") && !form.carpentryOther.trim()) {
      errors.carpentryOther = "Tell us what else you need";
    }
    if (!form.carpentryType) errors.carpentryType = "Select the type of work";
    if (form.carpentryItems !== "") {
      const n = Number(form.carpentryItems);
      if (!Number.isInteger(n) || n < 1 || n > 100) errors.carpentryItems = "Enter a number from 1 to 100";
    }
    if (form.hasMeasurements === "Yes") {
      for (const key of ["lengthFt", "widthFt", "heightFt"]) {
        if (form[key] !== "") {
          const n = Number(form[key]);
          if (!Number.isFinite(n) || n <= 0 || n > 1000) errors[key] = "Enter a valid number, or leave it empty";
        }
      }
    }
    return errors;
  },
  budget: (form) => {
    const errors = {};
    if (form.budget !== "") {
      const n = Number(form.budget);
      if (!Number.isFinite(n) || n <= 0) errors.budget = "Enter a valid amount, or leave it empty";
    }
    if (form.startDate && form.startDate < todayISO()) errors.startDate = "Pick today or a later date";
    return errors;
  },
};

function Field({ label, required, optional, hint, error, children }) {
  return (
    <div>
      <label className="cw-body block text-sm font-medium text-[#303A34] mb-1.5">
        {label} {required && <span className="text-[#D97745]">*</span>}
        {optional && <span className="text-[#777A72] font-normal"> (optional)</span>}
      </label>
      {children}
      {hint && !error && <p className="cw-body text-xs text-[#777A72] mt-1.5">{hint}</p>}
      {error && <p className="cw-body text-xs text-red-600 mt-1.5">{error}</p>}
    </div>
  );
}

function StepIndicator({ steps, current }) {
  return (
    <div className="relative flex items-start justify-between mb-8">
      <div className="absolute top-4 left-0 right-0 h-px bg-[#E5E2DA]" />
      {steps.map((step, i) => {
        const done = i <= current;
        return (
          <div key={step.key} className="relative z-10 flex flex-col items-center gap-2 flex-1">
            <span
              className={[
                "w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold border-2 transition-colors",
                done ? "bg-[#244C3B] border-[#244C3B] text-white" : "bg-white border-[#CFCBBE] text-[#777A72]",
              ].join(" ")}
            >
              {i < current ? <Check size={15} /> : i + 1}
            </span>
            <span
              className={[
                "cw-body text-[10px] sm:text-xs font-medium text-center",
                i === current ? "text-[#303A34]" : "text-[#777A72]",
              ].join(" ")}
            >
              {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function SectionHeading({ children, note }) {
  return (
    <div className="mb-6">
      <h2 className="cw-display text-base font-bold tracking-wide text-[#303A34] uppercase">{children}</h2>
      <span className="block w-8 h-[3px] bg-[#D97745] rounded-full mt-2" />
      {note && <p className="cw-body text-[12.5px] text-[#777A72] mt-3">{note}</p>}
    </div>
  );
}

// A selectable pill. `multi` shows a checkbox, otherwise it behaves like a radio.
function Choice({ selected, onClick, multi, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={[
        "cw-body flex items-center gap-2 rounded-md border px-3.5 py-2.5 text-sm font-medium text-left transition-colors",
        selected
          ? "border-[#244C3B] bg-[#244C3B]/10 text-[#244C3B]"
          : "border-[#E5E2DA] bg-white text-[#303A34] hover:border-[#244C3B]",
      ].join(" ")}
    >
      {multi && (
        <span
          className={[
            "w-4 h-4 rounded flex items-center justify-center border shrink-0",
            selected ? "bg-[#244C3B] border-[#244C3B]" : "border-[#CFCBBE]",
          ].join(" ")}
        >
          {selected && <Check size={11} className="text-white" />}
        </span>
      )}
      {children}
    </button>
  );
}

function PhotoThumb({ file, onRemove }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <div className="relative w-20 h-20 rounded-md overflow-hidden border border-[#E5E2DA] bg-[#E8E5DC]">
      {url && <img src={url} alt="" className="w-full h-full object-cover" />}
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove photo"
        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#303A34]/80 text-white flex items-center justify-center hover:bg-[#303A34]"
      >
        <X size={12} />
      </button>
    </div>
  );
}

// Step 0: pick the kind of work. Services without a form yet are shown but disabled.
function ServicePicker({ onSelect, onCancel }) {
  return (
    <div className="bg-white rounded-md border border-[#E5E2DA] p-6 sm:p-8">
      <SectionHeading note="Pick one. We'll ask the questions that fit that kind of work.">
        Select Your Service
      </SectionHeading>

      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {SERVICE_OPTIONS.map((s) => {
          const Icon = s.icon;
          return (
            <li key={s.key}>
              <button
                type="button"
                disabled={!s.available}
                onClick={() => onSelect(s.key)}
                className={[
                  "group flex h-full w-full items-start gap-4 rounded-md border p-4 text-left transition-colors",
                  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B]",
                  s.available
                    ? "border-[#E5E2DA] hover:border-[#244C3B] hover:bg-[#F7F5F0]"
                    : "cursor-not-allowed border-[#E5E2DA] opacity-60",
                ].join(" ")}
              >
                <span
                  className={[
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-md",
                    s.available ? "bg-[#244C3B]" : "bg-[#E8E5DC]",
                  ].join(" ")}
                >
                  <Icon size={22} className={s.available ? "text-white" : "text-[#777A72]"} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="cw-display text-[15px] font-bold text-[#303A34]">{s.title}</span>
                    {!s.available && (
                      <span className="cw-body rounded border border-[#E5E2DA] bg-[#F7F5F0] px-2 py-0.5 text-[10px] font-medium text-[#777A72]">
                        Coming soon
                      </span>
                    )}
                  </span>
                  <span className="cw-body mt-1 block text-[13px] leading-snug text-[#777A72]">{s.description}</span>
                </span>
                {s.available && (
                  <ArrowRight
                    size={16}
                    aria-hidden="true"
                    className="mt-1 shrink-0 text-[#777A72] transition-transform group-hover:translate-x-0.5 group-hover:text-[#244C3B]"
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-8 border-t border-[#E5E2DA] pt-6">
        <button
          type="button"
          onClick={onCancel}
          className="cw-body inline-flex items-center gap-1.5 text-sm font-semibold text-[#777A72] hover:text-[#303A34] px-4 py-2.5 transition-colors"
        >
          <ArrowLeft size={15} />
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function PostProject({ onCancel, onPublish }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // null = nothing chosen yet, so the service picker shows first.
  // A link like /post-project?service=painting (from the Painting page) skips the picker.
  const [service, setService] = useState(() => {
    const fromUrl = searchParams.get("service");
    return SERVICE_OPTIONS.some((s) => s.available && s.key === fromUrl) ? fromUrl : null;
  });

  const [stepIndex, setStepIndex] = useState(0);

  // Text answers are saved as a draft so a refresh doesn't lose them.
  // (Photos can't be stored in a draft, so they're kept in memory only.)
  const [form, setForm] = useState(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      return saved ? { ...emptyForm, ...JSON.parse(saved) } : emptyForm;
    } catch {
      return emptyForm;
    }
  });
  const [photos, setPhotos] = useState([]);
  const [photoError, setPhotoError] = useState(null);
  const [referencePhotos, setReferencePhotos] = useState([]); // carpentry: reference design photos
  const [referenceError, setReferenceError] = useState(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [stepErrors, setStepErrors] = useState({});

  useEffect(() => {
    try {
      if (JSON.stringify(form) === JSON.stringify(emptyForm)) {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      } else {
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(form));
      }
    } catch {
      // storage unavailable: the form still works in memory
    }
  }, [form]);

  const steps = stepsFor(service);
  const serviceInfo = SERVICE_OPTIONS.find((s) => s.key === service) || null;
  const isLast = stepIndex === steps.length - 1;

  const chooseService = (key) => {
    setService(key);
    setStepIndex(0);
    setStepErrors({});
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelAll = () => {
    if (onCancel) onCancel();
    else navigate(-1);
  };

  const update = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setStepErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((key) => delete next[key]);
      return next;
    });
  };

  const toggleSurface = (item) => {
    const surfaces = form.surfaces.includes(item)
      ? form.surfaces.filter((s) => s !== item)
      : [...form.surfaces, item];
    update({
      surfaces,
      // forget answers that no longer apply
      ...(surfaces.includes("Other") ? {} : { otherSurface: "" }),
      ...(showsRooms(surfaces) ? {} : { rooms: "" }),
    });
  };

  // Multi-select helper for the electrical and plumbing questions. Clears the "Other" text when
  // "Other" is deselected.
  const toggleWithOther = (listKey, otherKey, item) => {
    const list = form[listKey].includes(item)
      ? form[listKey].filter((x) => x !== item)
      : [...form[listKey], item];
    update({ [listKey]: list, ...(list.includes("Other") ? {} : { [otherKey]: "" }) });
  };

  const setElectricalProblem = (value) => {
    const next = form.electricalProblem === value ? "" : value;
    update({ electricalProblem: next, ...(next === "Yes" ? {} : { electricalProblemText: "" }) });
  };

  const toggleCarpentryWork = (item) => {
    const carpentryWork = form.carpentryWork.includes(item)
      ? form.carpentryWork.filter((w) => w !== item)
      : [...form.carpentryWork, item];
    update({
      carpentryWork,
      ...(carpentryWork.includes("Other") ? {} : { carpentryOther: "" }),
    });
  };

  // Measurements are only asked when the customer says they have them.
  const setHasMeasurements = (value) => {
    update({
      hasMeasurements: form.hasMeasurements === value ? "" : value,
      ...(value === "Yes" && form.hasMeasurements !== "Yes" ? {} : { lengthFt: "", widthFt: "", heightFt: "" }),
    });
  };

  const setReferenceDesign = (value) => {
    const next = form.referenceDesign === value ? "" : value;
    update({ referenceDesign: next });
    if (next !== "Upload photo") {
      setReferencePhotos([]);
      setReferenceError(null);
    }
  };

  const addReferencePhotos = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    setReferenceError(null);
    const next = [...referencePhotos];
    for (const file of picked) {
      if (!PHOTO_TYPES.includes(file.type)) {
        setReferenceError("Photos must be JPG, PNG or WEBP images.");
        continue;
      }
      if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
        setReferenceError(`"${file.name}" is larger than ${MAX_PHOTO_MB} MB.`);
        continue;
      }
      if (next.length >= MAX_REFERENCE_PHOTOS) {
        setReferenceError(`You can add up to ${MAX_REFERENCE_PHOTOS} reference photos.`);
        break;
      }
      next.push(file);
    }
    setReferencePhotos(next);
  };

  const toggleTilingArea = (item) => {
    const tilingAreas = form.tilingAreas.includes(item)
      ? form.tilingAreas.filter((a) => a !== item)
      : [...form.tilingAreas, item];
    update({
      tilingAreas,
      ...(tilingAreas.includes("Other") ? {} : { tilingOther: "" }),
    });
  };

  const addPhotos = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = ""; // allow picking the same file again
    setPhotoError(null);
    const next = [...photos];
    for (const file of picked) {
      if (!PHOTO_TYPES.includes(file.type)) {
        setPhotoError("Photos must be JPG, PNG or WEBP images.");
        continue;
      }
      if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
        setPhotoError(`"${file.name}" is larger than ${MAX_PHOTO_MB} MB.`);
        continue;
      }
      if (next.length >= MAX_PHOTOS) {
        setPhotoError(`You can add up to ${MAX_PHOTOS} photos.`);
        break;
      }
      next.push(file);
    }
    setPhotos(next);
  };

  const validateCurrentStep = () => {
    const errors = STEP_VALIDATORS[steps[stepIndex].key](form);
    setStepErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const goNext = async () => {
    if (!validateCurrentStep()) return;

    if (!isLast) {
      setStepErrors({});
      setStepIndex((i) => i + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const body = new FormData();
      body.append("data", JSON.stringify({ ...form, service: serviceInfo?.name || "Painting" }));
      photos.forEach((file) => body.append("photos", file));
      if (form.referenceDesign === "Upload photo") {
        referencePhotos.forEach((file) => body.append("referencePhotos", file));
      }

      const created = await createProject(body);
      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }
      onPublish?.(created);
      navigate("/CustomerDashboard");
    } catch (err) {
      setSubmitError(err?.response?.data?.message || "Couldn't publish your project. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // On the first step, "Back" returns to the service picker.
  const goBack = () => {
    setStepErrors({});
    if (stepIndex === 0) {
      setService(null);
      setSearchParams({}, { replace: true });
      return;
    }
    setStepIndex((i) => i - 1);
  };

  const err = (key) => stepErrors[key];
  const cls = (key, extra = "") => [inputClass, extra, err(key) && inputErrorClass].filter(Boolean).join(" ");

  return (
    <div className="min-h-screen bg-[#F7F5F0] py-10 px-4 sm:px-6">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      <div className="max-w-2xl mx-auto">
        {/* Logo */}
        <div className="mb-8 flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#244C3B]">
            <HardHat size={18} className="text-white" strokeWidth={2.5} />
          </div>
          <span className="cw-display text-[18px] font-bold tracking-tight text-[#244C3B]">
            Build<span className="text-[#D97745]">Connect</span>
          </span>
        </div>

        {/* ---------------- Step 0: choose a service ---------------- */}
        {service === null && (
          <>
            <h1 className="cw-display text-xl sm:text-2xl font-bold tracking-wide text-[#303A34] mb-2 uppercase">
              Post a project
            </h1>
            <p className="cw-body text-sm text-[#777A72] mb-8">What type of project do you want to start?</p>
            <ServicePicker onSelect={chooseService} onCancel={cancelAll} />
          </>
        )}

        {/* ---------------- The chosen service's form ---------------- */}
        {service && (
          <>
            <h1 className="cw-display text-xl sm:text-2xl font-bold tracking-wide text-[#303A34] mb-2 uppercase">
              {serviceInfo?.title} service request
            </h1>
            <p className="cw-body text-sm text-[#777A72] mb-8">
              Takes about two minutes. You don't need exact measurements.
            </p>

            <StepIndicator steps={steps} current={stepIndex} />

            <div className="bg-white rounded-md border border-[#E5E2DA] p-6 sm:p-8">
              {/* Step 1: Basic info */}
              {steps[stepIndex].key === "basic" && (
                <div>
                  <SectionHeading>Basic Project Information</SectionHeading>
                  <div className="space-y-5">
                    <Field label="Project title" required error={err("title")}>
                      <input
                        className={cls("title")}
                        maxLength={100}
                        value={form.title}
                        onChange={(e) => update({ title: e.target.value })}
                        placeholder={BASIC_HINTS[service]?.title}
                      />
                    </Field>

                    <Field label="Short description of the work" required error={err("shortDescription")}>
                      <textarea
                        className={cls("shortDescription", "min-h-[110px] resize-none")}
                        maxLength={1000}
                        value={form.shortDescription}
                        onChange={(e) => update({ shortDescription: e.target.value })}
                        placeholder={BASIC_HINTS[service]?.description}
                      />
                      <p className="cw-body text-xs text-[#777A72] mt-1 text-right">{form.shortDescription.length}/1000</p>
                    </Field>

                    <Field label="Location / area" required error={err("location")}>
                      <input
                        className={cls("location")}
                        maxLength={150}
                        value={form.location}
                        onChange={(e) => update({ location: e.target.value })}
                        placeholder="e.g. Baneshwor, Kathmandu"
                      />
                    </Field>

                    <Field
                      label={BASIC_HINTS[service]?.photoLabel}
                      optional
                      hint={`${BASIC_HINTS[service]?.photoHint} Up to ${MAX_PHOTOS} photos, ${MAX_PHOTO_MB} MB each.`}
                      error={photoError}
                    >
                      <div className="flex flex-wrap gap-2.5">
                        {photos.map((file, i) => (
                          <PhotoThumb
                            key={`${file.name}-${file.lastModified}-${i}`}
                            file={file}
                            onRemove={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                          />
                        ))}
                        {photos.length < MAX_PHOTOS && (
                          <label className="cw-body w-20 h-20 cursor-pointer rounded-md border-[1.5px] border-dashed border-[#CFCBBE] hover:border-[#244C3B] flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#777A72] hover:text-[#303A34] transition-colors">
                            <Camera size={18} />
                            Add
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              multiple
                              onChange={addPhotos}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>
                    </Field>
                  </div>
                </div>
              )}

              {/* Step 2: Painting details */}
              {steps[stepIndex].key === "painting" && (
                <div>
                  <SectionHeading note="Rough answers are fine. Contractors will check the details when they visit.">
                    Painting Requirements
                  </SectionHeading>
                  <div className="space-y-6">
                    <Field label="What needs painting?" required hint="Select all that apply." error={err("surfaces")}>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {SURFACES.map((item) => (
                          <Choice
                            key={item}
                            multi
                            selected={form.surfaces.includes(item)}
                            onClick={() => toggleSurface(item)}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    {form.surfaces.includes("Other") && (
                      <Field label="What else needs painting?" required error={err("otherSurface")}>
                        <input
                          className={cls("otherSurface")}
                          maxLength={100}
                          value={form.otherSurface}
                          onChange={(e) => update({ otherSurface: e.target.value })}
                          placeholder="e.g. Staircase, boundary wall, gate"
                        />
                      </Field>
                    )}

                    {showsRooms(form.surfaces) && (
                      <Field label="Number of rooms" optional error={err("rooms")}>
                        <input
                          className={cls("rooms")}
                          inputMode="numeric"
                          value={form.rooms}
                          onChange={(e) => update({ rooms: e.target.value.replace(/\D/g, "").slice(0, 2) })}
                          placeholder="e.g. 3"
                        />
                      </Field>
                    )}

                    <Field
                      label="Approximate wall area"
                      optional
                      hint="Not sure? Choose “I don't know”. Contractors can measure on site."
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {WALL_AREAS.map((item) => (
                          <Choice
                            key={item}
                            selected={form.wallArea === item}
                            onClick={() => update({ wallArea: form.wallArea === item ? "" : item })}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    <Field label="Type of painting" required error={err("paintingType")}>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {PAINTING_TYPES.map((item) => (
                          <Choice
                            key={item}
                            selected={form.paintingType === item}
                            onClick={() => update({ paintingType: item })}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    <Field label="Preferred paint type" optional>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {PAINT_TYPES.map((item) => (
                          <Choice
                            key={item}
                            selected={form.paintType === item}
                            onClick={() => update({ paintType: form.paintType === item ? "" : item })}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>
                  </div>
                </div>
              )}

              {/* Step 2: Tiling & flooring details */}
              {steps[stepIndex].key === "tiling" && (
                <div>
                  <SectionHeading note="Rough answers are fine. The contractor will measure and check the surface when they visit.">
                    Tiling &amp; Flooring Requirements
                  </SectionHeading>
                  <div className="space-y-6">
                    <Field
                      label="What needs tiling or flooring?"
                      required
                      hint="Select all that apply."
                      error={err("tilingAreas")}
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {TILING_TARGETS.map((item) => (
                          <Choice
                            key={item}
                            multi
                            selected={form.tilingAreas.includes(item)}
                            onClick={() => toggleTilingArea(item)}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    {form.tilingAreas.includes("Other") && (
                      <Field label="What else needs tiling or flooring?" required error={err("tilingOther")}>
                        <input
                          className={cls("tilingOther")}
                          maxLength={100}
                          value={form.tilingOther}
                          onChange={(e) => update({ tilingOther: e.target.value })}
                          placeholder="e.g. Staircase, terrace, entrance hall"
                        />
                      </Field>
                    )}

                    <Field label="Type of work" required error={err("tilingWorkType")}>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {TILING_WORK_TYPES.map((item) => (
                          <Choice
                            key={item}
                            selected={form.tilingWorkType === item}
                            onClick={() => update({ tilingWorkType: item })}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    <Field
                      label="Approximate area"
                      optional
                      hint="Not sure? Choose “I don't know”. The contractor can measure on site."
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {TILING_SIZES.map((item) => (
                          <Choice
                            key={item}
                            selected={form.tilingSize === item}
                            onClick={() => update({ tilingSize: form.tilingSize === item ? "" : item })}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    <Field label="Existing surface condition" optional>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {SURFACE_CONDITIONS.map((item) => (
                          <Choice
                            key={item}
                            selected={form.surfaceCondition === item}
                            onClick={() => update({ surfaceCondition: form.surfaceCondition === item ? "" : item })}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    <Field label="Preferred material" optional>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {TILE_MATERIALS.map((item) => (
                          <Choice
                            key={item}
                            selected={form.tileMaterial === item}
                            onClick={() => update({ tileMaterial: form.tileMaterial === item ? "" : item })}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    <Field label="Is removal of existing flooring required?" optional>
                      <div className="grid grid-cols-3 gap-3">
                        {REMOVAL_OPTIONS.map((item) => (
                          <Choice
                            key={item}
                            selected={form.removal === item}
                            onClick={() => update({ removal: form.removal === item ? "" : item })}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>
                  </div>
                </div>
              )}

              {/* Step 2: Carpentry & woodwork details */}
              {steps[stepIndex].key === "carpentry" && (
                <div>
                  <SectionHeading note="Rough answers are fine. The carpenter will take exact measurements when they visit.">
                    Carpentry &amp; Woodwork Requirements
                  </SectionHeading>
                  <div className="space-y-6">
                    <Field
                      label="What type of work is needed?"
                      required
                      hint="Select all that apply."
                      error={err("carpentryWork")}
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {CARPENTRY_WORK.map((item) => (
                          <Choice
                            key={item}
                            multi
                            selected={form.carpentryWork.includes(item)}
                            onClick={() => toggleCarpentryWork(item)}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    {form.carpentryWork.includes("Other") && (
                      <Field label="What else do you need?" required error={err("carpentryOther")}>
                        <input
                          className={cls("carpentryOther")}
                          maxLength={100}
                          value={form.carpentryOther}
                          onChange={(e) => update({ carpentryOther: e.target.value })}
                          placeholder="e.g. Staircase railing, bookshelf, TV unit"
                        />
                      </Field>
                    )}

                    <Field label="Type of work" required error={err("carpentryType")}>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {CARPENTRY_TYPES.map((item) => (
                          <Choice
                            key={item}
                            selected={form.carpentryType === item}
                            onClick={() => update({ carpentryType: item })}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    <Field label="How many items?" optional error={err("carpentryItems")}>
                      <input
                        className={cls("carpentryItems")}
                        inputMode="numeric"
                        value={form.carpentryItems}
                        onChange={(e) => update({ carpentryItems: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                        placeholder="e.g. 2"
                      />
                    </Field>

                    <Field label="Do you have measurements?" optional>
                      <div className="grid grid-cols-2 gap-3 sm:max-w-xs">
                        {YES_NO.map((item) => (
                          <Choice
                            key={item}
                            selected={form.hasMeasurements === item}
                            onClick={() => setHasMeasurements(item)}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    {form.hasMeasurements === "Yes" && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 rounded-md bg-[#F7F5F0] p-4">
                        {[
                          ["lengthFt", "Approximate length"],
                          ["widthFt", "Approximate width"],
                          ["heightFt", "Approximate height"],
                        ].map(([key, label]) => (
                          <Field key={key} label={label} optional error={err(key)}>
                            <div className="relative">
                              <input
                                className={cls(key, "pr-10")}
                                inputMode="decimal"
                                value={form[key]}
                                onChange={(e) =>
                                  update({ [key]: e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 6) })
                                }
                                placeholder="e.g. 6.5"
                              />
                              <span className="cw-body absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-[#777A72]">
                                ft
                              </span>
                            </div>
                          </Field>
                        ))}
                        <p className="cw-body text-xs text-[#777A72] sm:col-span-3 -mt-2">
                          In feet. Rough numbers are fine, and you can leave any of them empty.
                        </p>
                      </div>
                    )}

                    <Field label="Preferred material" optional>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {CARPENTRY_MATERIALS.map((item) => (
                          <Choice
                            key={item}
                            selected={form.carpentryMaterial === item}
                            onClick={() =>
                              update({ carpentryMaterial: form.carpentryMaterial === item ? "" : item })
                            }
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    <Field
                      label="Do you have a reference design?"
                      optional
                      hint="A photo of a design you like is very helpful for custom furniture."
                      error={referenceError}
                    >
                      <div className="grid grid-cols-2 gap-3 sm:max-w-xs">
                        {REFERENCE_OPTIONS.map((item) => (
                          <Choice
                            key={item}
                            selected={form.referenceDesign === item}
                            onClick={() => setReferenceDesign(item)}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>

                      {form.referenceDesign === "Upload photo" && (
                        <div className="flex flex-wrap gap-2.5 mt-3">
                          {referencePhotos.map((file, i) => (
                            <PhotoThumb
                              key={`${file.name}-${file.lastModified}-${i}`}
                              file={file}
                              onRemove={() => setReferencePhotos((p) => p.filter((_, j) => j !== i))}
                            />
                          ))}
                          {referencePhotos.length < MAX_REFERENCE_PHOTOS && (
                            <label className="cw-body w-20 h-20 cursor-pointer rounded-md border-[1.5px] border-dashed border-[#CFCBBE] hover:border-[#244C3B] flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#777A72] hover:text-[#303A34] transition-colors">
                              <Camera size={18} />
                              Add
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                multiple
                                onChange={addReferencePhotos}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>
                      )}
                    </Field>
                  </div>
                </div>
              )}

              {/* Step 2: Electrical works details */}
              {steps[stepIndex].key === "electrical" && (
                <div>
                  <SectionHeading note="Rough answers are fine. You don't need to diagnose anything. The electrician will check on site.">
                    Electrical Work Requirements
                  </SectionHeading>
                  <div className="space-y-6">
                    <Field
                      label="What type of electrical work is needed?"
                      required
                      hint="Select all that apply."
                      error={err("electricalWork")}
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {ELECTRICAL_WORK.map((item) => (
                          <Choice
                            key={item}
                            multi
                            selected={form.electricalWork.includes(item)}
                            onClick={() => toggleWithOther("electricalWork", "electricalWorkOther", item)}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    {form.electricalWork.includes("Other") && (
                      <Field label="What else do you need?" required error={err("electricalWorkOther")}>
                        <input
                          className={cls("electricalWorkOther")}
                          maxLength={100}
                          value={form.electricalWorkOther}
                          onChange={(e) => update({ electricalWorkOther: e.target.value })}
                          placeholder="e.g. Install an inverter, outdoor lighting"
                        />
                      </Field>
                    )}

                    <Field
                      label="Where is the work needed?"
                      required
                      hint="Select all that apply."
                      error={err("electricalWhere")}
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {ELECTRICAL_WHERE.map((item) => (
                          <Choice
                            key={item}
                            multi
                            selected={form.electricalWhere.includes(item)}
                            onClick={() => toggleWithOther("electricalWhere", "electricalWhereOther", item)}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    {form.electricalWhere.includes("Other") && (
                      <Field label="Where else?" required error={err("electricalWhereOther")}>
                        <input
                          className={cls("electricalWhereOther")}
                          maxLength={100}
                          value={form.electricalWhereOther}
                          onChange={(e) => update({ electricalWhereOther: e.target.value })}
                          placeholder="e.g. Garage, terrace, shop"
                        />
                      </Field>
                    )}

                    <Field
                      label="How many points or fittings?"
                      optional
                      hint="Lights, fans, switches and sockets together. A rough count is fine."
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {ELECTRICAL_POINTS.map((item) => (
                          <Choice
                            key={item}
                            selected={form.electricalPoints === item}
                            onClick={() => update({ electricalPoints: form.electricalPoints === item ? "" : item })}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    <Field label="Is this new installation or repair?" required error={err("electricalType")}>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {ELECTRICAL_TYPES.map((item) => (
                          <Choice
                            key={item}
                            selected={form.electricalType === item}
                            onClick={() => update({ electricalType: item })}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    <Field label="Are materials available?" optional>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {ELECTRICAL_MATERIALS.map((item) => (
                          <Choice
                            key={item}
                            selected={form.electricalMaterials === item}
                            onClick={() =>
                              update({ electricalMaterials: form.electricalMaterials === item ? "" : item })
                            }
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    <Field label="Is there an existing electrical problem?" optional>
                      <div className="grid grid-cols-3 gap-3 sm:max-w-sm">
                        {PROBLEM_OPTIONS.map((item) => (
                          <Choice
                            key={item}
                            selected={form.electricalProblem === item}
                            onClick={() => setElectricalProblem(item)}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    {form.electricalProblem === "Yes" && (
                      <Field
                        label="Describe the problem"
                        optional
                        hint="A short description is enough. You can also add photos on the first step."
                      >
                        <textarea
                          className={cls("electricalProblemText", "min-h-[90px] resize-none")}
                          maxLength={300}
                          value={form.electricalProblemText}
                          onChange={(e) => update({ electricalProblemText: e.target.value })}
                          placeholder="e.g. The bedroom light keeps switching off."
                        />
                        <p className="cw-body text-xs text-[#777A72] mt-1 text-right">
                          {form.electricalProblemText.length}/300
                        </p>
                      </Field>
                    )}
                  </div>
                </div>
              )}

              {/* Step 2: Plumbing details */}
              {steps[stepIndex].key === "plumbing" && (
                <div>
                  <SectionHeading note="Rough answers are fine. The plumber will check everything on site.">
                    Plumbing Requirements
                  </SectionHeading>
                  <div className="space-y-6">
                    <Field
                      label="What type of plumbing work is needed?"
                      required
                      hint="Select all that apply."
                      error={err("plumbingWork")}
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {PLUMBING_WORK.map((item) => (
                          <Choice
                            key={item}
                            multi
                            selected={form.plumbingWork.includes(item)}
                            onClick={() => toggleWithOther("plumbingWork", "plumbingWorkOther", item)}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    {form.plumbingWork.includes("Other") && (
                      <Field label="Describe the work" required error={err("plumbingWorkOther")}>
                        <textarea
                          className={cls("plumbingWorkOther", "min-h-[80px] resize-none")}
                          maxLength={200}
                          value={form.plumbingWorkOther}
                          onChange={(e) => update({ plumbingWorkOther: e.target.value })}
                          placeholder="e.g. Connect a washing machine and a water filter to the kitchen line"
                        />
                      </Field>
                    )}

                    <Field
                      label="Where is the work needed?"
                      required
                      hint="Select all that apply."
                      error={err("plumbingWhere")}
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {PLUMBING_WHERE.map((item) => (
                          <Choice
                            key={item}
                            multi
                            selected={form.plumbingWhere.includes(item)}
                            onClick={() => toggleWithOther("plumbingWhere", "plumbingWhereOther", item)}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    {form.plumbingWhere.includes("Other") && (
                      <Field label="Where else?" required error={err("plumbingWhereOther")}>
                        <input
                          className={cls("plumbingWhereOther")}
                          maxLength={100}
                          value={form.plumbingWhereOther}
                          onChange={(e) => update({ plumbingWhereOther: e.target.value })}
                          placeholder="e.g. Laundry room, rooftop"
                        />
                      </Field>
                    )}

                    <Field label="Type of work" required error={err("plumbingType")}>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {PLUMBING_TYPES.map((item) => (
                          <Choice
                            key={item}
                            selected={form.plumbingType === item}
                            onClick={() => update({ plumbingType: item })}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    <Field label="What is the current condition?" optional>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {PLUMBING_CONDITIONS.map((item) => (
                          <Choice
                            key={item}
                            selected={form.plumbingCondition === item}
                            onClick={() => update({ plumbingCondition: form.plumbingCondition === item ? "" : item })}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    <Field label="Are fixtures or materials available?" optional>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {PLUMBING_MATERIALS.map((item) => (
                          <Choice
                            key={item}
                            selected={form.plumbingMaterials === item}
                            onClick={() => update({ plumbingMaterials: form.plumbingMaterials === item ? "" : item })}
                          >
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>

                    <Field
                      label="How many fixtures or locations?"
                      optional
                      hint="For example, 2 taps and 1 toilet is 3 fixtures. A rough number is fine."
                      error={err("plumbingCount")}
                    >
                      <input
                        className={cls("plumbingCount")}
                        inputMode="numeric"
                        value={form.plumbingCount}
                        onChange={(e) => update({ plumbingCount: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                        placeholder="e.g. 3"
                      />
                    </Field>
                  </div>
                </div>
              )}

              {/* Step 3: Budget & timeline */}
              {steps[stepIndex].key === "budget" && (
                <div>
                  <SectionHeading note="All optional. You'll compare quotations from contractors before choosing anyone.">
                    Budget &amp; Timeline
                  </SectionHeading>
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <Field
                        label="Estimated budget (NPR)"
                        optional
                        hint="Leave empty if you're not sure."
                        error={err("budget")}
                      >
                        <div className="relative">
                          <span className="cw-body absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#777A72]">NPR</span>
                          <input
                            className={cls("budget", "pl-12")}
                            inputMode="numeric"
                            value={form.budget}
                            onChange={(e) => update({ budget: e.target.value.replace(/[^\d]/g, "").slice(0, 9) })}
                            placeholder="e.g. 25000"
                          />
                        </div>
                      </Field>

                      <Field label="Preferred starting date" optional error={err("startDate")}>
                        <input
                          type="date"
                          min={todayISO()}
                          className={cls("startDate")}
                          value={form.startDate}
                          onChange={(e) => update({ startDate: e.target.value })}
                        />
                      </Field>
                    </div>

                    <Field label="How urgent is it?">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {URGENCIES.map((item) => (
                          <Choice key={item} selected={form.urgency === item} onClick={() => update({ urgency: item })}>
                            {item}
                          </Choice>
                        ))}
                      </div>
                    </Field>
                  </div>
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="cw-body mt-6 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700"
                >
                  {submitError}
                </div>
              )}

              <div className="flex items-center justify-between mt-8 pt-6 border-t border-[#E5E2DA]">
                <button
                  type="button"
                  onClick={goBack}
                  disabled={isSubmitting}
                  className="cw-body inline-flex items-center gap-1.5 text-sm font-semibold text-[#777A72] hover:text-[#303A34] px-4 py-2.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ArrowLeft size={15} />
                  {stepIndex === 0 ? "Change service" : "Back"}
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  disabled={isSubmitting}
                  className="cw-body inline-flex items-center gap-2 rounded-md bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold px-6 py-2.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLast ? (isSubmitting ? "Publishing..." : "Publish Project") : `Next: ${steps[stepIndex + 1].label}`}
                  {!isLast && <ArrowRight size={15} />}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}