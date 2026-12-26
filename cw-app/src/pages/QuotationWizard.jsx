import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  HardHat,
  Info,
  Loader2,
  MapPin,
  Plus,
  Trash2,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Quotation form: one page, four short sections. Takes about 2-3 minutes.
// Same props as the old 7-step wizard, so ContractorDashboard needs no changes.
//
//   <QuotationWizard
//     project={project}           // read-only summary at the top
//     user={user}                 // contractor, shown as "submitting as"
//     onCancel={() => ...}
//     onSubmit={(payload) => ...} // POST /projects/:id/apply
//     submitting={boolean}
//     error={string | null}
//   />
//
// Contractor details, client name, project details, quotation number and
// quotation date are NOT sent from here. The server fills them in from the
// logged-in contractor and the project, and recalculates every total itself.
// ---------------------------------------------------------------------------

const UNIT_OPTIONS = ["sq.ft", "sq.m", "pcs", "hr", "day", "kg", "ltr", "lump sum"];

const INSPECTION_OPTIONS = [
  {
    value: "final",
    title: "Final quotation",
    hint: "I can give a reliable price from the project details.",
    customerNote:
      "The contractor says this is a reliable price based on the project details you provided.",
  },
  {
    value: "preliminary",
    title: "Preliminary quotation",
    hint: "The price may change after I inspect the site.",
    customerNote:
      "This is an estimate. The final price may change after the contractor inspects the site.",
  },
  {
    value: "inspection_required",
    title: "Site inspection required",
    hint: "I need to visit the location before giving a final price.",
    customerNote:
      "The contractor needs to visit the site before confirming a final price. Any amount shown is only a starting estimate.",
  },
];

const MATERIALS_OPTIONS = [
  {
    value: "contractor",
    title: "I will supply the materials",
    hint: "Materials are included in my price.",
  },
  {
    value: "customer",
    title: "The customer supplies the materials",
    hint: "My price is for labour and work only.",
  },
  {
    value: "shared",
    title: "Shared",
    hint: "Some materials from me, some from the customer.",
  },
];

/* ------------------------------------------------------------------ *
 * Helpers
 * ------------------------------------------------------------------ */

const nf = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const fmt = (n) => `NPR ${nf.format(Number.isFinite(n) ? n : 0)}`;
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const todayISO = () => new Date().toISOString().slice(0, 10);

let itemCounter = 0;
const newItem = () => ({
  id: `item-${++itemCounter}`,
  description: "",
  quantity: "1",
  unit: "sq.ft",
  rate: "",
});

// "" -> { empty: true, value: 0 }.  Not a number -> { empty: false, value: NaN }.
function parseNum(v) {
  const t = String(v ?? "").replace(/,/g, "").trim();
  if (t === "") return { empty: true, value: 0 };
  const n = Number(t);
  return { empty: false, value: Number.isFinite(n) ? n : NaN };
}

// Valid, non-negative number or 0. Used only for the live preview.
const safe = (v) => {
  const { value } = parseNum(v);
  return Number.isFinite(value) && value >= 0 ? value : 0;
};

function computeTotals(f) {
  const base =
    f.pricingMode === "simple"
      ? safe(f.totalAmount)
      : round2(f.items.reduce((s, it) => s + round2(safe(it.quantity) * safe(it.rate)), 0));
  const discount = Math.min(safe(f.discount), base);
  const afterDiscount = round2(base - discount);
  const taxPct = f.vatApplies ? Math.min(safe(f.vatPercent), 100) : 0;
  const taxAmount = round2((afterDiscount * taxPct) / 100);
  const other = safe(f.otherCharges);
  return {
    base,
    discount,
    taxPct,
    taxAmount,
    other,
    grandTotal: round2(afterDiscount + taxAmount + other),
  };
}

function validate(f) {
  const e = {};
  const needsAmount = f.inspectionStatus !== "inspection_required";

  // ---- Section 1: price ----
  if (f.pricingMode === "simple") {
    const t = parseNum(f.totalAmount);
    if (Number.isNaN(t.value) || t.value < 0) {
      e.totalAmount = "Enter a valid amount in NPR (0 or more).";
    } else if (needsAmount && (t.empty || t.value <= 0)) {
      e.totalAmount = "Enter your total price in NPR.";
    }
  } else {
    if (f.items.length === 0 && needsAmount) {
      e.itemsGeneral = "Add at least one work item, or switch to a simple quotation.";
    }
    const rowErrors = f.items.map((it) => {
      const ie = {};
      const d = it.description.trim();
      const q = parseNum(it.quantity);
      const r = parseNum(it.rate);
      // A completely empty row is ignored when a site inspection is required.
      if (!needsAmount && !d && r.empty) return ie;
      if (!d) ie.description = "Describe this work item, or remove it.";
      if (q.empty || Number.isNaN(q.value) || q.value <= 0) ie.quantity = "Must be more than 0.";
      if (r.empty || Number.isNaN(r.value) || r.value < 0) ie.rate = "Enter a valid rate.";
      return ie;
    });
    if (rowErrors.some((x) => Object.keys(x).length > 0)) e.items = rowErrors;
  }

  const totals = computeTotals(f);
  const priceOk = !e.totalAmount && !e.items && !e.itemsGeneral;

  const discount = parseNum(f.discount);
  if (Number.isNaN(discount.value) || discount.value < 0) {
    e.discount = "Discount must be 0 or more.";
  } else if (priceOk && discount.value > totals.base) {
    e.discount = "The discount can't be more than the price.";
  }

  const other = parseNum(f.otherCharges);
  if (Number.isNaN(other.value) || other.value < 0) {
    e.otherCharges = "Enter a valid amount (0 or more).";
  }

  if (f.vatApplies) {
    const v = parseNum(f.vatPercent);
    if (v.empty || Number.isNaN(v.value) || v.value < 0 || v.value > 100) {
      e.vatPercent = "Enter a VAT rate from 0 to 100.";
    }
  }

  if (needsAmount && priceOk && !e.discount && !e.otherCharges && !e.vatPercent && totals.grandTotal <= 0) {
    if (f.pricingMode === "simple") e.totalAmount = "Your total must be more than 0.";
    else e.itemsGeneral = "Your total must be more than 0.";
  }

  if (!f.materialsResponsibility) e.materialsResponsibility = "Choose who supplies the materials.";

  // ---- Section 2: work details ----
  if (!f.inclusions.trim()) e.inclusions = "Tell the customer what is included in your price.";

  // ---- Section 3: timeline & payment ----
  // Only required when you can actually estimate. With "site inspection required" it is optional.
  if (needsAmount && !f.estimatedDuration.trim()) e.estimatedDuration = "Enter how long the work will take.";

  const adv = parseNum(f.advancePaymentPercent);
  if (Number.isNaN(adv.value) || adv.value < 0 || adv.value > 100) {
    e.advancePaymentPercent = "Enter a percentage from 0 to 100.";
  }

  const validity = parseNum(f.validityDays);
  if (
    validity.empty ||
    Number.isNaN(validity.value) ||
    !Number.isInteger(validity.value) ||
    validity.value < 1 ||
    validity.value > 90
  ) {
    e.validityDays = "Enter a whole number of days, from 1 to 90.";
  }

  if (f.startDate && f.startDate < todayISO()) e.startDate = "The start date can't be in the past.";

  // ---- Section 4 ----
  if (!f.confirmed) e.confirmed = "Please confirm before submitting.";

  return e;
}

function buildPayload(f, project) {
  const needsAmount = f.inspectionStatus !== "inspection_required";
  const items =
    f.pricingMode === "detailed"
      ? f.items
          .filter((it) => needsAmount || it.description.trim() || !parseNum(it.rate).empty)
          .map((it) => ({
            description: it.description.trim(),
            quantity: Number(it.quantity),
            unit: it.unit,
            rate: Number(it.rate),
          }))
      : [];

  return {
    projectId: project.id,
    inspectionStatus: f.inspectionStatus,
    pricingMode: f.pricingMode,
    totalAmount: f.pricingMode === "simple" ? Number(f.totalAmount || 0) : undefined,
    priceNote: f.priceNote.trim(),
    materialsResponsibility: f.materialsResponsibility,
    materialsNote: f.materialsResponsibility === "shared" ? f.materialsNote.trim() : "",
    lineItems: items,
    discount: Number(f.discount || 0),
    otherCharges: Number(f.otherCharges || 0),
    taxPercent: f.vatApplies ? Number(f.vatPercent) : 0,
    inclusions: f.inclusions.trim(),
    exclusions: f.exclusions.trim(),
    workNotes: f.workNotes.trim(),
    estimatedDuration: f.estimatedDuration.trim(),
    startDate: f.startDate,
    advancePaymentPercent: Number(f.advancePaymentPercent || 0),
    paymentSchedule: f.paymentSchedule.trim(),
    validityDays: Number(f.validityDays),
    warranty: f.warranty.trim(),
    additionalNotes: f.additionalNotes.trim(),
    declarationAccepted: true,
  };
}

/* ------------------------------------------------------------------ *
 * Small UI pieces
 * ------------------------------------------------------------------ */

const inputBase =
  "cw-body w-full rounded-md border-[1.5px] bg-white px-3.5 py-2.5 text-sm text-[#303A34] placeholder:text-[#A3A59D] focus:outline-none focus:ring-2 focus:ring-[#244C3B]/20 transition-shadow";
const inputCls = (invalid) =>
  `${inputBase} ${
    invalid
      ? "border-red-400 focus:border-red-500"
      : "border-[#E5E2DA] focus:border-[#244C3B]"
  }`;
const textareaCls = (invalid) => `${inputCls(invalid)} resize-none`;

function Field({ id, label, required, optional, hint, error, children, className = "" }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="cw-body block text-sm font-medium text-[#303A34] mb-1.5">
        {label}{" "}
        {required && <span className="text-red-600">*</span>}
        {optional && <span className="text-xs font-normal text-[#777A72]">(optional)</span>}
      </label>
      {children}
      {hint && !error && <p className="cw-body text-xs text-[#777A72] mt-1.5">{hint}</p>}
      {error && (
        <p data-field-error role="alert" className="cw-body text-xs text-red-600 mt-1.5">
          {error}
        </p>
      )}
    </div>
  );
}

function Section({ number, title, subtitle, children }) {
  return (
    <section className="bg-white rounded-md border border-[#E5E2DA] p-5 sm:p-7">
      <div className="flex items-start gap-3.5 mb-6">
        <span className="cw-display flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#244C3B] text-sm font-extrabold text-white">
          {number}
        </span>
        <div className="min-w-0">
          <h2 className="cw-display text-lg font-semibold text-[#303A34]">
            {title}
          </h2>
          {subtitle && <p className="cw-body text-sm text-[#777A72] mt-1">{subtitle}</p>}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function SummaryRow({ label, children }) {
  return (
    <div className="cw-body flex flex-col sm:flex-row sm:gap-4 text-sm">
      <dt className="sm:w-28 shrink-0 text-[#777A72]">{label}</dt>
      <dd className="text-[#303A34] min-w-0">{children}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Component
 * ------------------------------------------------------------------ */

export default function QuotationWizard({ project, user, onCancel, onSubmit, submitting, error }) {
  const pageRef = useRef(null);
  const [errors, setErrors] = useState({});
  const [showAdjust, setShowAdjust] = useState(false);
  const [form, setForm] = useState({
    inspectionStatus: "final",
    pricingMode: "simple",
    totalAmount: "",
    priceNote: "",
    materialsResponsibility: "",
    materialsNote: "",
    items: [newItem()],
    discount: "",
    otherCharges: "",
    vatApplies: false,
    vatPercent: "13",
    inclusions: "",
    exclusions: "",
    workNotes: "",
    estimatedDuration: "",
    startDate: "",
    advancePaymentPercent: "",
    paymentSchedule: "",
    validityDays: "7",
    warranty: "",
    additionalNotes: "",
    confirmed: false,
  });

  const totals = useMemo(() => computeTotals(form), [form]);
  const needsAmount = form.inspectionStatus !== "inspection_required";
  const selectedInspection = INSPECTION_OPTIONS.find((o) => o.value === form.inspectionStatus);

  const contractorName =
    user?.businessName || [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "your account";

  function clearError(...keys) {
    setErrors((prev) => {
      if (keys.every((k) => !(k in prev))) return prev;
      const next = { ...prev };
      keys.forEach((k) => delete next[k]);
      return next;
    });
  }

  function set(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    clearError(field);
  }

  function setPricing(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    clearError(field, "items", "itemsGeneral", "totalAmount", "discount");
  }

  function setItem(id, field, value) {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, [field]: value } : it)),
    }));
    clearError("items", "itemsGeneral", "discount");
  }

  function addItem() {
    setForm((prev) => ({ ...prev, items: [...prev.items, newItem()] }));
    clearError("itemsGeneral");
  }

  function removeItem(id) {
    setForm((prev) => ({ ...prev, items: prev.items.filter((it) => it.id !== id) }));
    clearError("items", "itemsGeneral", "discount");
  }

  function handleSubmit() {
    if (submitting) return;
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // Open the adjustments panel if the problem is inside it, then scroll to the first error.
      if (found.discount || found.otherCharges || found.vatPercent) setShowAdjust(true);
      requestAnimationFrame(() => {
        pageRef.current
          ?.querySelector("[data-field-error]")
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      return;
    }
    onSubmit(buildPayload(form, project));
  }

  const hasAdjustments = totals.discount > 0 || totals.other > 0 || totals.taxPct > 0;

  return (
    <div ref={pageRef} className="min-h-screen bg-[#F7F5F0] py-10 px-4 sm:px-6">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@600;800&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
        input[type=number]::-webkit-outer-spin-button,
        input[type=number]::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        input[type=number] { -moz-appearance: textfield; }
      `}</style>

      <div className="max-w-2xl mx-auto">
        {/* Logo */}
        <div className="mb-8 flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#244C3B]">
            <HardHat size={18} className="text-white" strokeWidth={2.5} />
          </div>
          <span className="cw-display text-[15px] font-extrabold tracking-tight text-[#244C3B]">
            Build<span className="text-[#D97745]">Connect</span>
          </span>
        </div>

        <h1 className="cw-display text-2xl font-bold tracking-tight text-[#303A34] mb-2">
          Submit a quotation
        </h1>
        <p className="cw-body text-sm text-[#777A72] mb-8">
          Four quick sections. Your contact details and the project details are filled in for you.
        </p>

        <div className="space-y-5">
          {/* ---------- Read-only project summary ---------- */}
          <div className="rounded-md border border-[#E5E2DA] bg-white p-5 sm:p-6">
            <p className="cw-body text-xs font-semibold uppercase tracking-wide text-[#D97745] mb-3">
              Project you&rsquo;re quoting for
            </p>
            <h2 className="cw-display text-lg font-extrabold text-[#303A34]">{project.title}</h2>

            <dl className="mt-4 space-y-2.5">
              {project.projectType && <SummaryRow label="Service">{project.projectType}</SummaryRow>}
              {project.client && <SummaryRow label="Customer">{project.client}</SummaryRow>}
              {project.location && (
                <SummaryRow label="Location">
                  <span className="inline-flex items-start gap-1.5">
                    <MapPin size={14} className="mt-0.5 shrink-0 text-[#244C3B]" />
                    {project.location}
                  </span>
                </SummaryRow>
              )}
              {project.budget && <SummaryRow label="Customer budget">{project.budget}</SummaryRow>}
              {project.summary && (
                <SummaryRow label="Description">
                  <span className="whitespace-pre-line">{project.summary}</span>
                </SummaryRow>
              )}
            </dl>

            <p className="cw-body mt-4 border-t border-[#E5E2DA] pt-4 text-xs text-[#777A72]">
              Submitting as <span className="font-semibold text-[#303A34]">{contractorName}</span>.
              Your business name, contact details and address come from your profile. The quotation
              number and date are created automatically.
            </p>
          </div>

          {/* ---------- 1. Your price ---------- */}
          <Section number="1" title="Your Price" subtitle="Tell the customer what the job will cost.">
            {/* Quotation type (site inspection) */}
            <div>
              <p className="cw-body text-sm font-medium text-[#303A34] mb-2">
                What kind of quotation is this? <span className="text-red-600">*</span>
              </p>
              <div role="radiogroup" aria-label="Quotation type" className="space-y-2.5">
                {INSPECTION_OPTIONS.map((opt) => {
                  const active = form.inspectionStatus === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        set("inspectionStatus", opt.value);
                        clearError("totalAmount", "itemsGeneral", "items");
                      }}
                      className={`w-full text-left rounded-md border-[1.5px] px-4 py-3 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#244C3B]/40 ${
                        active
                          ? "border-[#244C3B] bg-[#244C3B]/10"
                          : "border-[#E5E2DA] bg-[#F7F5F0] hover:border-[#D5D2C8]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px] ${
                            active ? "border-[#244C3B] bg-[#244C3B]" : "border-[#C9C5B8]"
                          }`}
                        >
                          {active && <Check size={12} className="text-white" strokeWidth={3} />}
                        </span>
                        <span className="min-w-0">
                          <span className="cw-body block text-sm font-semibold text-[#303A34]">
                            {opt.title}
                          </span>
                          <span className="cw-body block text-xs text-[#777A72] mt-0.5">
                            {opt.hint}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="cw-body mt-3 flex items-start gap-2 rounded-md bg-[#F7F5F0] px-3.5 py-2.5 text-xs text-[#303A34]">
                <Info size={14} className="mt-0.5 shrink-0 text-[#D97745]" />
                <p>
                  <span className="font-semibold text-[#303A34]">The customer will read: </span>
                  {selectedInspection.customerNote}
                </p>
              </div>
            </div>

            {/* Simple vs detailed */}
            <div>
              <p className="cw-body text-sm font-medium text-[#303A34] mb-2">How do you want to price it?</p>
              <div className="grid grid-cols-2 gap-1 rounded-md bg-[#F7F5F0] p-1 border border-[#E5E2DA]">
                {[
                  { value: "simple", title: "Simple", sub: "One total price" },
                  { value: "detailed", title: "Detailed", sub: "List the work items" },
                ].map((m) => {
                  const active = form.pricingMode === m.value;
                  return (
                    <button
                      key={m.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPricing("pricingMode", m.value)}
                      className={`rounded-md px-3 py-2.5 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#244C3B]/40 ${
                        active ? "bg-[#244C3B] text-white" : "text-[#777A72] hover:text-[#303A34]"
                      }`}
                    >
                      <span className="cw-body block text-sm font-semibold">{m.title}</span>
                      <span className={`cw-body block text-[11px] ${active ? "text-white/80" : ""}`}>
                        {m.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Simple mode */}
            {form.pricingMode === "simple" && (
              <>
                <Field
                  id="q-total"
                  label="Total quotation amount (NPR)"
                  required={needsAmount}
                  optional={!needsAmount}
                  hint={
                    needsAmount
                      ? undefined
                      : "You can leave this empty and give the price after you inspect the site."
                  }
                  error={errors.totalAmount}
                >
                  <input
                    id="q-total"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    className={inputCls(errors.totalAmount)}
                    value={form.totalAmount}
                    onChange={(e) => setPricing("totalAmount", e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="e.g. 25000"
                  />
                </Field>
                <Field id="q-price-note" label="What does this price cover?" optional>
                  <input
                    id="q-price-note"
                    maxLength={300}
                    className={inputCls(false)}
                    value={form.priceNote}
                    onChange={(e) => set("priceNote", e.target.value)}
                    placeholder="e.g. Labour and paint for 2 bedrooms, 2 coats"
                  />
                </Field>
              </>
            )}

            {/* Detailed mode */}
            {form.pricingMode === "detailed" && (
              <div className="space-y-3">
                {form.items.map((it, i) => {
                  const rowErr = errors.items?.[i] || {};
                  const amount = round2(safe(it.quantity) * safe(it.rate));
                  return (
                    <div key={it.id} className="rounded-md border border-[#E5E2DA] bg-[#F7F5F0] p-4">
                      <div className="flex items-center justify-between mb-3">
                        <span className="cw-body text-xs font-semibold uppercase tracking-wide text-[#777A72]">
                          Item {i + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeItem(it.id)}
                          aria-label={`Remove item ${i + 1}`}
                          className="rounded-md p-1 text-[#777A72] hover:text-[#D97745] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#244C3B]/40"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <Field
                          id={`q-desc-${it.id}`}
                          label="Work description"
                          error={rowErr.description}
                          className="col-span-2 sm:col-span-4"
                        >
                          <input
                            id={`q-desc-${it.id}`}
                            className={inputCls(rowErr.description)}
                            value={it.description}
                            onChange={(e) => setItem(it.id, "description", e.target.value)}
                            placeholder="e.g. Wall putty and 2 coats of emulsion paint"
                          />
                        </Field>
                        <Field id={`q-qty-${it.id}`} label="Quantity" error={rowErr.quantity}>
                          <input
                            id={`q-qty-${it.id}`}
                            type="number"
                            min="0"
                            step="any"
                            inputMode="decimal"
                            className={inputCls(rowErr.quantity)}
                            value={it.quantity}
                            onChange={(e) => setItem(it.id, "quantity", e.target.value)}
                            onWheel={(e) => e.currentTarget.blur()}
                          />
                        </Field>
                        <Field id={`q-unit-${it.id}`} label="Unit">
                          <select
                            id={`q-unit-${it.id}`}
                            className={inputCls(false)}
                            value={it.unit}
                            onChange={(e) => setItem(it.id, "unit", e.target.value)}
                          >
                            {UNIT_OPTIONS.map((u) => (
                              <option key={u} value={u} className="bg-white">
                                {u}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Field id={`q-rate-${it.id}`} label="Rate (NPR)" error={rowErr.rate}>
                          <input
                            id={`q-rate-${it.id}`}
                            type="number"
                            min="0"
                            step="any"
                            inputMode="decimal"
                            className={inputCls(rowErr.rate)}
                            value={it.rate}
                            onChange={(e) => setItem(it.id, "rate", e.target.value)}
                            onWheel={(e) => e.currentTarget.blur()}
                            placeholder="0"
                          />
                        </Field>
                        <div>
                          <span className="cw-body block text-sm font-medium text-[#303A34] mb-1.5">
                            Amount
                          </span>
                          <div className="cw-body rounded-md bg-[#F7F5F0] px-3.5 py-2.5 text-sm font-semibold text-[#303A34]">
                            {fmt(amount)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {errors.itemsGeneral && (
                  <p data-field-error role="alert" className="cw-body text-xs text-red-600">
                    {errors.itemsGeneral}
                  </p>
                )}

                <button
                  type="button"
                  onClick={addItem}
                  className="cw-body flex items-center gap-1.5 text-[13px] font-semibold text-[#244C3B] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#244C3B]/40 rounded-md"
                >
                  <Plus size={14} />
                  Add item
                </button>
              </div>
            )}

            {/* Materials responsibility */}
            <div>
              <p className="cw-body text-sm font-medium text-[#303A34] mb-2">
                Who supplies the materials? <span className="text-red-600">*</span>
              </p>
              <div role="radiogroup" aria-label="Materials responsibility" className="space-y-2.5">
                {MATERIALS_OPTIONS.map((opt) => {
                  const active = form.materialsResponsibility === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => set("materialsResponsibility", opt.value)}
                      className={`w-full text-left rounded-md border-[1.5px] px-4 py-3 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#244C3B]/40 ${
                        active
                          ? "border-[#244C3B] bg-[#244C3B]/10"
                          : "border-[#E5E2DA] bg-[#F7F5F0] hover:border-[#D5D2C8]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px] ${
                            active ? "border-[#244C3B] bg-[#244C3B]" : "border-[#C9C5B8]"
                          }`}
                        >
                          {active && <Check size={12} className="text-white" strokeWidth={3} />}
                        </span>
                        <span className="min-w-0">
                          <span className="cw-body block text-sm font-semibold text-[#303A34]">
                            {opt.title}
                          </span>
                          <span className="cw-body block text-xs text-[#777A72] mt-0.5">
                            {opt.hint}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {errors.materialsResponsibility && (
                <p data-field-error role="alert" className="cw-body text-xs text-red-600 mt-1.5">
                  {errors.materialsResponsibility}
                </p>
              )}
              {form.materialsResponsibility === "shared" && (
                <Field id="q-materials-note" label="Who supplies what?" optional className="mt-3">
                  <input
                    id="q-materials-note"
                    maxLength={300}
                    className={inputCls(false)}
                    value={form.materialsNote}
                    onChange={(e) => set("materialsNote", e.target.value)}
                    placeholder="e.g. I bring the paint, the customer buys the tiles"
                  />
                </Field>
              )}
            </div>

            {/* Optional adjustments */}
            <div>
              <button
                type="button"
                onClick={() => setShowAdjust((v) => !v)}
                aria-expanded={showAdjust}
                className="cw-body flex items-center gap-1.5 text-[13px] font-semibold text-[#244C3B] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#244C3B]/40 rounded-md"
              >
                <Plus size={14} className={showAdjust ? "rotate-45 transition-transform" : "transition-transform"} />
                Add a discount, extra charges or VAT
              </button>

              {showAdjust && (
                <div className="mt-4 space-y-4 rounded-md border border-[#E5E2DA] bg-[#F7F5F0] p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field id="q-discount" label="Discount (NPR)" optional error={errors.discount}>
                      <input
                        id="q-discount"
                        type="number"
                        min="0"
                        step="any"
                        inputMode="decimal"
                        className={inputCls(errors.discount)}
                        value={form.discount}
                        onChange={(e) => set("discount", e.target.value)}
                        onWheel={(e) => e.currentTarget.blur()}
                        placeholder="0"
                      />
                    </Field>
                    <Field id="q-other" label="Additional charges (NPR)" optional error={errors.otherCharges}>
                      <input
                        id="q-other"
                        type="number"
                        min="0"
                        step="any"
                        inputMode="decimal"
                        className={inputCls(errors.otherCharges)}
                        value={form.otherCharges}
                        onChange={(e) => set("otherCharges", e.target.value)}
                        onWheel={(e) => e.currentTarget.blur()}
                        placeholder="e.g. transport"
                      />
                    </Field>
                  </div>

                  <div>
                    <label className="cw-body flex items-center gap-2.5 text-sm text-[#303A34] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.vatApplies}
                        onChange={(e) => {
                          set("vatApplies", e.target.checked);
                          clearError("vatPercent");
                        }}
                        className="h-4 w-4 rounded border-[#D5D2C8] bg-[#F7F5F0] accent-[#244C3B]"
                      />
                      VAT applies to this quotation
                    </label>
                    <p className="cw-body text-xs text-[#777A72] mt-1 ml-[26px]">
                      VAT is not added unless you tick this.
                    </p>
                    {form.vatApplies && (
                      <Field id="q-vat" label="VAT rate (%)" error={errors.vatPercent} className="mt-3 sm:max-w-[10rem]">
                        <input
                          id="q-vat"
                          type="number"
                          min="0"
                          max="100"
                          step="any"
                          inputMode="decimal"
                          className={inputCls(errors.vatPercent)}
                          value={form.vatPercent}
                          onChange={(e) => set("vatPercent", e.target.value)}
                          onWheel={(e) => e.currentTarget.blur()}
                        />
                      </Field>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Live total */}
            <div className="rounded-md bg-[#F7F5F0] border border-[#E5E2DA] p-4 space-y-2">
              {(form.pricingMode === "detailed" || hasAdjustments) && (
                <div className="cw-body flex items-center justify-between text-sm">
                  <span className="text-[#777A72]">
                    {form.pricingMode === "detailed" ? "Items subtotal" : "Price"}
                  </span>
                  <span className="font-semibold text-[#303A34]">{fmt(totals.base)}</span>
                </div>
              )}
              {totals.discount > 0 && (
                <div className="cw-body flex items-center justify-between text-sm">
                  <span className="text-[#777A72]">Discount</span>
                  <span className="font-semibold text-[#303A34]">− {fmt(totals.discount)}</span>
                </div>
              )}
              {totals.taxPct > 0 && (
                <div className="cw-body flex items-center justify-between text-sm">
                  <span className="text-[#777A72]">VAT ({totals.taxPct}%)</span>
                  <span className="font-semibold text-[#303A34]">{fmt(totals.taxAmount)}</span>
                </div>
              )}
              {totals.other > 0 && (
                <div className="cw-body flex items-center justify-between text-sm">
                  <span className="text-[#777A72]">Additional charges</span>
                  <span className="font-semibold text-[#303A34]">{fmt(totals.other)}</span>
                </div>
              )}
              <div className="cw-body flex items-center justify-between pt-1">
                <span className="text-sm font-semibold text-[#303A34]">Quotation total</span>
                <span className="cw-display text-lg font-extrabold text-[#303A34]">
                  {totals.grandTotal > 0 || needsAmount ? fmt(totals.grandTotal) : "To be confirmed"}
                </span>
              </div>
            </div>
          </Section>

          {/* ---------- 2. Work details ---------- */}
          <Section number="2" title="Work Details" subtitle="Help the customer understand what they are getting.">
            <Field id="q-incl" label="What is included in your quotation?" required error={errors.inclusions}>
              <textarea
                id="q-incl"
                rows={4}
                className={textareaCls(errors.inclusions)}
                value={form.inclusions}
                onChange={(e) => set("inclusions", e.target.value)}
                placeholder="e.g. Labour, wall putty, 2 coats of emulsion paint, and cleaning after the work."
              />
            </Field>
            <Field id="q-excl" label="What is not included?" optional>
              <textarea
                id="q-excl"
                rows={3}
                className={textareaCls(false)}
                value={form.exclusions}
                onChange={(e) => set("exclusions", e.target.value)}
                placeholder="e.g. Moving furniture, repairing cracks in the wall, scaffolding."
              />
            </Field>
            <Field id="q-notes-work" label="Anything else about the work?" optional>
              <textarea
                id="q-notes-work"
                rows={3}
                className={textareaCls(false)}
                value={form.workNotes}
                onChange={(e) => set("workNotes", e.target.value)}
                placeholder="e.g. How you will do the job, brands you plan to use, how many workers."
              />
            </Field>
          </Section>

          {/* ---------- 3. Timeline and payment ---------- */}
          <Section number="3" title="Timeline & Payment" subtitle="Keep it simple. Most of this is optional.">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <Field
                id="q-duration"
                label="Estimated completion time"
                required={needsAmount}
                optional={!needsAmount}
                hint={needsAmount ? undefined : "You can add this after you inspect the site."}
                error={errors.estimatedDuration}
              >
                <input
                  id="q-duration"
                  maxLength={60}
                  className={inputCls(errors.estimatedDuration)}
                  value={form.estimatedDuration}
                  onChange={(e) => set("estimatedDuration", e.target.value)}
                  placeholder="e.g. 2–3 days, 1 week, 10–15 days"
                />
              </Field>
              <Field id="q-start" label="Estimated start date" optional error={errors.startDate}>
                <input
                  id="q-start"
                  type="date"
                  min={todayISO()}
                  className={`${inputCls(errors.startDate)}`}
                  value={form.startDate}
                  onChange={(e) => set("startDate", e.target.value)}
                />
              </Field>
              <Field id="q-advance" label="Advance payment (%)" optional error={errors.advancePaymentPercent}>
                <input
                  id="q-advance"
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  inputMode="decimal"
                  className={inputCls(errors.advancePaymentPercent)}
                  value={form.advancePaymentPercent}
                  onChange={(e) => set("advancePaymentPercent", e.target.value)}
                  onWheel={(e) => e.currentTarget.blur()}
                  placeholder="e.g. 30"
                />
              </Field>
              <Field id="q-validity" label="Quotation valid for (days)" required error={errors.validityDays}>
                <input
                  id="q-validity"
                  type="number"
                  min="1"
                  max="90"
                  step="1"
                  inputMode="numeric"
                  className={inputCls(errors.validityDays)}
                  value={form.validityDays}
                  onChange={(e) => set("validityDays", e.target.value)}
                  onWheel={(e) => e.currentTarget.blur()}
                />
              </Field>
            </div>
            <Field id="q-payment" label="Payment arrangement" optional>
              <textarea
                id="q-payment"
                rows={2}
                className={textareaCls(false)}
                value={form.paymentSchedule}
                onChange={(e) => set("paymentSchedule", e.target.value)}
                placeholder="e.g. 30% before starting, the rest after the work is finished."
              />
            </Field>
          </Section>

          {/* ---------- 4. Additional information ---------- */}
          <Section number="4" title="Additional Information" subtitle="Optional extras, then confirm and send.">
            <Field id="q-warranty" label="Warranty" optional>
              <input
                id="q-warranty"
                maxLength={300}
                className={inputCls(false)}
                value={form.warranty}
                onChange={(e) => set("warranty", e.target.value)}
                placeholder="e.g. 6 months on workmanship"
              />
            </Field>
            <Field id="q-notes" label="Notes for the customer" optional>
              <textarea
                id="q-notes"
                rows={3}
                className={textareaCls(false)}
                value={form.additionalNotes}
                onChange={(e) => set("additionalNotes", e.target.value)}
                placeholder="Anything else the customer should know before choosing you."
              />
            </Field>

            <div>
              <label
                htmlFor="q-confirm"
                className="cw-body flex items-start gap-3 rounded-md border border-[#E5E2DA] bg-[#F7F5F0] p-4 text-sm text-[#303A34] cursor-pointer"
              >
                <input
                  id="q-confirm"
                  type="checkbox"
                  checked={form.confirmed}
                  onChange={(e) => set("confirmed", e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#D5D2C8] bg-[#F7F5F0] accent-[#244C3B]"
                />
                <span>
                  I confirm the information in this quotation is accurate, and I am submitting it for
                  &ldquo;{project.title}&rdquo;.
                </span>
              </label>
              {errors.confirmed && (
                <p data-field-error role="alert" className="cw-body text-xs text-red-600 mt-1.5">
                  {errors.confirmed}
                </p>
              )}
            </div>
          </Section>

          {/* ---------- Submit ---------- */}
          {error && (
            <div
              role="alert"
              className="cw-body flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pb-6">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="cw-body inline-flex items-center justify-center gap-1.5 rounded-md px-4 py-3 text-sm font-semibold text-[#303A34] hover:text-[#303A34] disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#244C3B]/40"
            >
              <ArrowLeft size={16} />
              Back to project
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="cw-body inline-flex items-center justify-center gap-2 rounded-md bg-[#244C3B] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1c3b2d] disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#244C3B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F5F0]"
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Submitting…
                </>
              ) : (
                "Submit quotation"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}