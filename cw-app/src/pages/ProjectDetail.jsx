import { ArrowLeft, ArrowRight, HardHat } from "lucide-react";

// ---------------------------------------------------------------------------
// ProjectDetail — full-page view of a customer's project, shown to a
// contractor BEFORE they apply. Same visual language as the landing page and
// the contractor dashboard (cream background, white cards, green actions).
//
//   <ProjectDetail
//     project={project}
//     onBack={() => ...}
//     onApply={() => ...}
//     alreadyApplied={false}
//   />
// ---------------------------------------------------------------------------

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:9005";

const npr = (n) => `NPR ${Number(n).toLocaleString("en-IN")}`;

const fmtDate = (d) => {
  if (!d) return "";
  const date = new Date(d);
  return Number.isNaN(date.getTime())
    ? String(d)
    : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

const humanize = (key) =>
  key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

// Labels/units for the per-trade detail keys saved by PostProject.
const FIELD_META = {
  // Painting request form
  surfaces: { label: "Areas to paint" },
  otherSurface: { label: "Other area" },
  wallArea: { label: "Approximate wall area" },
  paintingType: { label: "Type of painting" },
  paintType: { label: "Preferred paint type" },

  // Tiling and Flooring request form (workType and removal already have labels below)
  areas: { label: "What needs tiling or flooring" },
  otherArea: { label: "Other area" },
  areaSize: { label: "Approximate area" },
  surfaceCondition: { label: "Existing surface condition" },
  preferredMaterial: { label: "Preferred material" },

  // Carpentry and Woodwork request form (workType and preferredMaterial are shared labels)
  workNeeded: { label: "Work needed" },
  otherWork: { label: "Other work" },
  itemCount: { label: "Number of items" },
  hasMeasurements: { label: "Measurements available" },
  length: { label: "Approximate length", unit: "ft" },
  width: { label: "Approximate width", unit: "ft" },
  height: { label: "Approximate height", unit: "ft" },
  referenceDesign: { label: "Reference design" },

  // Electrical Works request form (workNeeded, otherWork and workType are shared labels)
  locations: { label: "Where the work is needed" },
  otherLocation: { label: "Other location" },
  pointCount: { label: "Points or fittings" },
  materialsAvailable: { label: "Materials available" },
  existingProblem: { label: "Existing electrical problem" },
  problemDescription: { label: "Problem description" },

  // Plumbing Installation request form (workNeeded, otherWork, locations, otherLocation,
  // workType and materialsAvailable are shared labels)
  currentCondition: { label: "Current condition" },
  fixtureCount: { label: "Number of fixtures or locations" },

  scope: { label: "What to paint" },
  areaSqft: { label: "Approximate area", unit: "sq. ft." },
  rooms: { label: "Number of rooms" },
  floors: { label: "Number of floors" },
  ceiling: { label: "Ceiling included" },
  doorsWindows: { label: "Doors/windows included" },
  wallCondition: { label: "Current wall condition" },
  surface: { label: "Type" },
  removal: { label: "Existing floor removal required" },
  tileSupplier: { label: "Tile supplied by" },
  tileQuality: { label: "Tile quality" },
  workType: { label: "Type of work" },
  bathrooms: { label: "Number of bathrooms" },
  fixtures: { label: "Number of fixtures" },
  pipeWork: { label: "Approximate pipe work", unit: "ft" },
  replacing: { label: "Existing plumbing being replaced" },
  materialsBy: { label: "Materials supplied by" },
  lightPoints: { label: "Light points" },
  socketPoints: { label: "Switch/socket points" },
  fanPoints: { label: "Fan points" },
  newWiring: { label: "New wiring required" },
  replaceWiring: { label: "Existing wiring replacement" },
  item: { label: "Item" },
  quantity: { label: "Quantity" },
  dimensions: { label: "Approximate dimensions" },
  material: { label: "Material" },
  finish: { label: "Finish" },
  roofMaterial: { label: "Roof material" },
  area: { label: "Area to waterproof" },
  activeLeak: { label: "Active leak now" },
};

const fieldMeta = (trade, key) => ({
  label: FIELD_META[key]?.label || humanize(key),
  unit: FIELD_META[key]?.unit || "",
});

function SectionHeading({ children }) {
  return (
    <div className="mb-5">
      <h2 className="cw-display text-lg font-semibold text-[#303A34]">{children}</h2>
      <span className="block w-8 h-[3px] bg-[#D97745] rounded-full mt-2" />
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-[#E5E2DA] last:border-0">
      <span className="cw-body text-[13px] text-[#777A72] shrink-0">{label}</span>
      <span className="cw-body text-sm font-medium text-[#303A34] text-right break-words min-w-0">
        {value || "—"}
      </span>
    </div>
  );
}

function Card({ children }) {
  return (
    <div className="bg-white rounded-md border border-[#E5E2DA] p-5 sm:p-7 mb-5">{children}</div>
  );
}

function PhotoGrid({ photos }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {photos.map((p) => (
        <a
          key={p.fileName}
          href={`${API_BASE}/uploads/${p.fileName}`}
          target="_blank"
          rel="noreferrer"
          className="block aspect-square rounded-md overflow-hidden border border-[#E5E2DA] bg-[#F7F5F0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B]"
        >
          <img
            src={`${API_BASE}/uploads/${p.fileName}`}
            alt=""
            className="w-full h-full object-cover hover:opacity-90 transition-opacity"
          />
        </a>
      ))}
    </div>
  );
}

export default function ProjectDetail({ project, onBack, onApply, alreadyApplied = false }) {
  if (!project) return null;

  const location =
    project.location ||
    [project.address, project.city, project.province].filter(Boolean).join(", ");

  const client =
    project.client ||
    project.customerName ||
    project.customer?.name ||
    [project.customer?.firstName, project.customer?.lastName].filter(Boolean).join(" ");

  const requirements = Array.isArray(project.requirements) ? project.requirements : [];
  const details = project.details && typeof project.details === "object" ? project.details : {};
  const detailTrades = Object.keys(details).filter(
    (t) => details[t] && Object.keys(details[t]).length > 0
  );

  const photos = (Array.isArray(project.photos) ? project.photos : []).filter((p) => p?.fileName);
  const referencePhotos = (Array.isArray(project.referencePhotos) ? project.referencePhotos : []).filter(
    (p) => p?.fileName
  );

  // The budget is optional now. One estimate is stored as min = max.
  const hasBudget = Number(project.budgetMin || 0) > 0 || Number(project.budgetMax || 0) > 0;
  const budget = !hasBudget
    ? "Not specified"
    : project.budgetMin && project.budgetMax && Number(project.budgetMin) !== Number(project.budgetMax)
    ? `${npr(project.budgetMin)} – ${npr(project.budgetMax)}`
    : npr(project.budgetMax || project.budgetMin);

  return (
    <div className="min-h-screen bg-[#F7F5F0] py-10 px-4 sm:px-6">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      <div className="max-w-3xl mx-auto">
        {/* Logo */}
        <div className="mb-8 flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#244C3B]">
            <HardHat size={18} className="text-white" strokeWidth={2.5} />
          </div>
          <span className="cw-display text-[17px] font-bold tracking-tight text-[#244C3B]">
            Build<span className="text-[#D97745]">Connect</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="cw-body inline-flex items-center gap-1.5 text-sm font-semibold text-[#777A72] hover:text-[#303A34] mb-5 transition-colors"
        >
          <ArrowLeft size={15} />
          Back to projects
        </button>

        <h1 className="cw-display text-2xl sm:text-3xl font-bold tracking-tight text-[#303A34] mb-2">
          {project.title}
        </h1>
        <p className="cw-body text-sm text-[#777A72] mb-8">
          {[project.projectType, project.constructionType].filter(Boolean).join(" · ")}
        </p>

        {/* Overview */}
        <Card>
          <SectionHeading>Overview</SectionHeading>
          <p className="cw-body text-sm text-[#555A52] leading-relaxed whitespace-pre-line">
            {project.shortDescription || project.description || "No description provided."}
          </p>
        </Card>

        {/* Photos */}
        {photos.length > 0 && (
          <Card>
            <SectionHeading>Photos</SectionHeading>
            <PhotoGrid photos={photos} />
          </Card>
        )}

        {/* Reference design (carpentry) */}
        {referencePhotos.length > 0 && (
          <Card>
            <SectionHeading>Reference design</SectionHeading>
            <PhotoGrid photos={referencePhotos} />
          </Card>
        )}

        {/* Project info */}
        <Card>
          <SectionHeading>Project information</SectionHeading>
          <Row label="Posted by" value={client} />
          <Row label="Service" value={project.projectType} />
          <Row label="Job type" value={project.constructionType} />
          <Row label="Location" value={location} />
          <Row label="Budget" value={budget} />
          <Row label="Start date" value={fmtDate(project.startDate)} />
          <Row label="Duration" value={project.duration} />
          <Row label="Urgency" value={project.urgency} />
          <Row label="Posted on" value={fmtDate(project.createdAt)} />
          <Row label="Status" value={project.status} />
        </Card>

        {/* Services needed */}
        {requirements.length > 0 && (
          <Card>
            <SectionHeading>Services needed</SectionHeading>
            <div className="flex flex-wrap gap-2">
              {requirements.map((r) => (
                <span
                  key={r}
                  className="cw-body rounded-full bg-[#D97745]/10 px-3 py-1.5 text-[13px] font-medium text-[#A4501F]"
                >
                  {r}
                </span>
              ))}
            </div>
          </Card>
        )}

        {/* Per-trade work details */}
        {detailTrades.map((trade) => (
          <Card key={trade}>
            <SectionHeading>{trade} details</SectionHeading>
            {Object.entries(details[trade]).map(([key, value]) => {
              const { label, unit } = fieldMeta(trade, key);
              const shown = Array.isArray(value) ? value.join(", ") : String(value);
              return <Row key={key} label={label} value={`${shown}${unit ? ` ${unit}` : ""}`} />;
            })}
          </Card>
        ))}

        {/* Apply bar */}
        <div className="flex items-center justify-between gap-4 pt-2">
          <button
            type="button"
            onClick={onBack}
            className="cw-body inline-flex items-center gap-1.5 text-sm font-semibold text-[#777A72] hover:text-[#303A34] px-4 py-2.5 transition-colors"
          >
            <ArrowLeft size={15} />
            Back
          </button>
          <button
            type="button"
            onClick={onApply}
            disabled={alreadyApplied}
            className="cw-body inline-flex items-center gap-2 rounded-md bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold px-6 py-2.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {alreadyApplied ? "Already applied" : "Apply for this project"}
            {!alreadyApplied && <ArrowRight size={15} />}
          </button>
        </div>
      </div>
    </div>
  );
}