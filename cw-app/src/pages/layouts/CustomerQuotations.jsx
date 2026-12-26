import React, { useState, useEffect, useCallback, useRef } from "react";
import {
    Bell,
    FileText,
    ArrowLeft,
    ArrowRight,
    HardHat,
    CheckCircle2,
    Clock,
    Loader2,
    Phone,
    Mail,
    MapPin,
    Star,
    ShieldCheck,
    Briefcase,
    Info,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:9005";
const POLL_MS = 30 * 1000;

// Backend routes (all under /projects, see project-router.ts):
//   GET   /projects/my-quotations          -> quotations sent to the logged-in customer
//   PATCH /projects/quotations/:id/seen    -> clears the notification
//   POST  /projects/quotations/:id/select  -> customer picks this contractor

// Same look as the landing page: warm paper background, deep green buttons,
// terracotta accent, thin borders, small radius, Archivo headings, Inter body.
function FontStyle() {
    return (
        <style>{`
            @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
            .cw-display { font-family: 'Archivo', sans-serif; }
            .cw-body { font-family: 'Inter', sans-serif; }
        `}</style>
    );
}

function authHeaders() {
    const token = localStorage.getItem("token");
    return {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
}

function formatNPR(amount) {
    return `NPR ${Number(amount || 0).toLocaleString("en-IN")}`;
}

function parseDate(value) {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
}

function fmtDate(value) {
    if (!value) return "—";
    const d = parseDate(value);
    if (!d) return value;
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function timeAgo(dateStr) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return fmtDate(dateStr);
}

function contractorName(q) {
    return q.contractorInfo?.businessName || q.contractorInfo?.contactPerson || "A contractor";
}

// Price text. A quotation that needs a site inspection may have no amount yet.
function priceLabel(q) {
    if (Number(q.grandTotal) > 0) return formatNPR(q.grandTotal);
    return q.inspectionStatus === "inspection_required" ? "After site inspection" : formatNPR(0);
}

// New quotations store the duration as text ("2-3 days"). Older ones have a completion date.
function completionText(q, days) {
    if (q.estimatedDuration) return q.estimatedDuration;
    if (q.inspectionStatus === "inspection_required") return "After inspection";
    return days ? `${days} days` : fmtDate(q.estimatedCompletionDate);
}

const MATERIALS_LABELS = {
    contractor: "Contractor supplies the materials",
    customer: "You supply the materials",
    shared: "Shared between you and the contractor",
};

const INSPECTION_NOTES = {
    preliminary: {
        label: "Preliminary price",
        text: "This is an estimate. The final price may change after the contractor inspects the site.",
    },
    inspection_required: {
        label: "Site inspection required",
        text: "The contractor needs to visit the site before confirming a final price.",
    },
};

// Renders nothing for final (or older) quotations.
function InspectionNote({ q }) {
    const note = INSPECTION_NOTES[q.inspectionStatus];
    if (!note) return null;
    return (
        <div className="cw-body mt-4 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-800">
            <Info size={14} className="mt-0.5 shrink-0" />
            <p>
                <span className="font-semibold">{note.label}.</span> {note.text}
            </p>
        </div>
    );
}

// Quotations store the project as an id (or a populated object, if you ever populate it).
export function projectIdOf(q) {
    return String(q.project?._id || q.project || "");
}

// Days from the quote date to the contractor's estimated completion date.
function completionDays(q) {
    const end = parseDate(q.estimatedCompletionDate);
    const start = parseDate(q.quotationDate) || parseDate(q.createdAt);
    if (!end || !start) return null;
    const days = Math.round((end - start) / 86400000);
    return days > 0 ? days : null;
}

// How long the offer stays valid, with a warning tone when it's close or past.
function validity(q) {
    const end = parseDate(q.validUntil);
    if (!end) return { label: "—", note: "", tone: "normal" };
    const endOfDay = new Date(end);
    endOfDay.setHours(23, 59, 59, 999);
    const daysLeft = Math.ceil((endOfDay - Date.now()) / 86400000);
    const label = fmtDate(q.validUntil);
    if (daysLeft < 0) return { label, note: "Expired", tone: "expired" };
    if (daysLeft <= 1) return { label, note: "Expires today", tone: "soon" };
    if (daysLeft <= 3) return { label, note: `${daysLeft} days left`, tone: "soon" };
    return { label, note: "", tone: "normal" };
}

// Lowest price among quotations still awaiting a decision. Only meaningful
// when there are at least two to compare, so it returns null otherwise.
function lowestTotal(list) {
    const pending = list.filter((q) => q.status === "submitted" && Number(q.grandTotal) > 0);
    if (pending.length < 2) return null;
    return Math.min(...pending.map((q) => Number(q.grandTotal)));
}

function isLowest(q, lowest) {
    return lowest != null && q.status === "submitted" && Number(q.grandTotal) === lowest;
}

// Contractor trust info. Quotations only store a snapshot of contact details,
// so this reads from `q.contractor` when the backend populates it. Nothing
// renders if the data isn't there. Field names (verified, rating, reviewCount,
// yearsExperience) must match your User model.
function getTrust(q) {
    const c = q.contractor && typeof q.contractor === "object" ? q.contractor : null;
    if (!c) return null;
    const trust = {
        verified: !!c.verified,
        rating: c.rating ?? null,
        reviewCount: c.reviewCount ?? null,
        years: c.yearsExperience ?? null,
    };
    return trust.verified || trust.rating != null || trust.years != null ? trust : null;
}

// ---------------------------------------------------------------------------
// Hook: loads quotations, polls for new ones, exposes seen/select actions.
// ---------------------------------------------------------------------------
export function useQuotations({ onSelected } = {}) {
    const [quotations, setQuotations] = useState([]);
    const [loading, setLoading] = useState(true);
    const onSelectedRef = useRef(onSelected);
    onSelectedRef.current = onSelected;

    const load = useCallback(async () => {
        try {
            const res = await fetch(`${API_BASE}/projects/my-quotations`, {
                headers: authHeaders(),
            });
            if (!res.ok) return;
            const body = await res.json();
            setQuotations(Array.isArray(body) ? body : body.data || []);
        } catch {
            /* network hiccup: next poll will retry */
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
        const timer = setInterval(load, POLL_MS);
        return () => clearInterval(timer);
    }, [load]);

    const markSeen = useCallback(async (id) => {
        // Optimistic, so the badge clears instantly.
        setQuotations((prev) =>
            prev.map((q) => (q._id === id ? { ...q, seenByCustomer: true } : q))
        );
        try {
            await fetch(`${API_BASE}/projects/quotations/${id}/seen`, {
                method: "PATCH",
                headers: authHeaders(),
            });
        } catch {
            /* non-critical */
        }
    }, []);

    const selectContractor = useCallback(
        async (id) => {
            const res = await fetch(`${API_BASE}/projects/quotations/${id}/select`, {
                method: "POST",
                headers: authHeaders(),
            });
            if (!res.ok) {
                const body = await res.json().catch(() => ({}));
                throw new Error(body.message || `Request failed: ${res.status}`);
            }
            await load();
            if (onSelectedRef.current) onSelectedRef.current();
        },
        [load]
    );

    const unseenCount = quotations.filter((q) => !q.seenByCustomer).length;

    return { quotations, loading, unseenCount, markSeen, selectContractor, reload: load };
}

// ---------------------------------------------------------------------------
// Status pill
// ---------------------------------------------------------------------------
function StatusPill({ status, response }) {
    const waiting = status === "accepted" && response === "pending";
    const styles = {
        submitted: "text-amber-700 bg-amber-50",
        accepted: waiting ? "text-amber-700 bg-amber-50" : "text-emerald-700 bg-emerald-50",
        rejected: "text-[#777A72] bg-[#E8E5DC]",
        declined: "text-[#777A72] bg-[#E8E5DC]",
    };
    const labels = {
        submitted: "Awaiting your decision",
        accepted: waiting ? "Waiting for contractor" : "Selected",
        rejected: "Not selected",
        declined: "Declined",
    };
    const key = styles[status] ? status : "submitted";
    return (
        <span className={`cw-body text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${styles[key]}`}>
            {labels[key]}
        </span>
    );
}

// ---------------------------------------------------------------------------
// Bell in the header
// ---------------------------------------------------------------------------
export function NotificationBell({ quotations = [], onOpen }) {
    const [open, setOpen] = useState(false);
    const wrapRef = useRef(null);

    const unseen = quotations.filter((q) => !q.seenByCustomer);
    const recent = quotations.slice(0, 6);

    useEffect(() => {
        function handleClick(e) {
            if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
        }
        document.addEventListener("mousedown", handleClick);
        return () => document.removeEventListener("mousedown", handleClick);
    }, []);

    return (
        <div className="relative cw-body" ref={wrapRef}>
            <button
                onClick={() => setOpen((v) => !v)}
                className="relative w-9 h-9 flex items-center justify-center rounded-full text-[#777A72] hover:bg-[#E8E5DC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#244C3B]"
                aria-label={
                    unseen.length ? `${unseen.length} new quotations` : "Notifications"
                }
            >
                <Bell size={18} />
                {unseen.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#D97745] text-white text-[10px] font-bold flex items-center justify-center">
                        {unseen.length > 9 ? "9+" : unseen.length}
                    </span>
                )}
            </button>

            {open && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-md bg-white border border-[#E5E2DA] shadow-sm z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#E5E2DA]">
                        <p className="text-[13px] font-bold text-[#303A34]">Notifications</p>
                    </div>

                    {recent.length === 0 ? (
                        <p className="px-4 py-8 text-center text-[12.5px] text-[#777A72]">
                            Nothing yet. You'll be notified when a contractor sends a quotation.
                        </p>
                    ) : (
                        <ul className="max-h-80 overflow-y-auto divide-y divide-[#E5E2DA]">
                            {recent.map((q) => (
                                <li key={q._id}>
                                    <button
                                        onClick={() => {
                                            setOpen(false);
                                            onOpen(q);
                                        }}
                                        className="w-full text-left px-4 py-3 hover:bg-[#F7F5F0] flex gap-3"
                                    >
                                        <span
                                            className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                                q.seenByCustomer ? "bg-transparent" : "bg-[#D97745]"
                                            }`}
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-[13px] font-semibold text-[#303A34] truncate">
                                                {contractorName(q)} applied
                                            </span>
                                            <span className="block text-[12px] text-[#777A72] truncate">
                                                {q.projectTitle || "Your project"} · {priceLabel(q)}
                                            </span>
                                            <span className="block text-[11px] text-[#777A72] mt-0.5">
                                                {timeAgo(q.createdAt)}
                                            </span>
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Quotation card: just enough to compare offers at a glance.
// ---------------------------------------------------------------------------
function Stat({ label, value, note, tone = "normal" }) {
    const noteColor =
        tone === "expired"
            ? "text-red-700"
            : tone === "soon"
            ? "text-amber-700"
            : tone === "good"
            ? "text-emerald-700"
            : "text-[#777A72]";
    return (
        <div className="rounded-md bg-[#F7F5F0] border border-[#E5E2DA] px-3.5 py-3 min-w-0">
            <p className="text-[11px] font-semibold text-[#777A72]">{label}</p>
            <p className="text-[14px] font-semibold text-[#303A34] mt-0.5 truncate">{value}</p>
            {note && <p className={`text-[11px] font-semibold mt-0.5 ${noteColor}`}>{note}</p>}
        </div>
    );
}

function QuotationCard({ quotation: q, onOpen, lowest }) {
    const days = completionDays(q);
    const valid = validity(q);
    const trust = getTrust(q);
    const dimmed = q.status === "rejected" || q.status === "declined";
    const cheapest = isLowest(q, lowest);

    return (
        <div
            role="button"
            tabIndex={0}
            onClick={() => onOpen(q)}
            onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpen(q);
                }
            }}
            className={`cw-body rounded-md border bg-white p-4 sm:p-5 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#244C3B] ${
                q.seenByCustomer
                    ? "border-[#E5E2DA] hover:border-[#244C3B]"
                    : "border-[#D97745]/60 hover:border-[#D97745]"
            } ${dimmed ? "opacity-70" : ""}`}
        >
            {/* Contractor + status */}
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-md bg-[#E8E5DC] flex items-center justify-center shrink-0">
                        <HardHat size={18} className="text-[#244C3B]" />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <p className="cw-display text-[15px] font-semibold text-[#303A34] truncate">
                                {contractorName(q)}
                            </p>
                            {!q.seenByCustomer && (
                                <span className="text-[10px] font-bold text-white bg-[#D97745] rounded-full px-1.5 py-0.5 shrink-0">
                                    New
                                </span>
                            )}
                        </div>
                        <p className="text-[12px] text-[#777A72] truncate">Quotation {q.quotationNumber}</p>
                    </div>
                </div>
                <StatusPill status={q.status} response={q.contractorResponse} />
            </div>

            {/* Project */}
            <div className="mt-4">
                <p className="text-[14px] font-semibold text-[#303A34]">
                    {q.projectTitle || "Your project"}
                </p>
                {q.siteLocation && (
                    <p className="flex items-center gap-1.5 text-[12.5px] text-[#777A72] mt-0.5">
                        <MapPin size={12} className="shrink-0" />
                        <span className="truncate">{q.siteLocation}</span>
                    </p>
                )}
            </div>

            {/* Compare: price, timeline, validity */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4">
                <Stat
                    label="Total"
                    value={priceLabel(q)}
                    note={cheapest ? "Lowest price" : ""}
                    tone="good"
                />
                <Stat
                    label="Completion"
                    value={completionText(q, days)}
                    note={!q.estimatedDuration && days ? fmtDate(q.estimatedCompletionDate) : ""}
                />
                <Stat label="Valid until" value={valid.label} note={valid.note} tone={valid.tone} />
            </div>

            <InspectionNote q={q} />

            {/* Trust (only when the backend provides it) */}
            {trust && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-4 text-[12px] text-[#777A72]">
                    {trust.verified && (
                        <span className="flex items-center gap-1 font-semibold text-emerald-700">
                            <ShieldCheck size={13} />
                            Verified
                        </span>
                    )}
                    {trust.rating != null && (
                        <span className="flex items-center gap-1">
                            <Star size={13} className="fill-amber-400 text-amber-400" />
                            <span className="font-semibold text-[#303A34]">{trust.rating}</span>
                            {trust.reviewCount != null && (
                                <span>({trust.reviewCount} reviews)</span>
                            )}
                        </span>
                    )}
                    {trust.years != null && (
                        <span className="flex items-center gap-1">
                            <Briefcase size={13} />
                            {trust.years} {Number(trust.years) === 1 ? "year" : "years"} experience
                        </span>
                    )}
                </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between gap-3 mt-4 pt-3.5 border-t border-[#E5E2DA]">
                <p className="text-[12px] text-[#777A72]">Submitted {timeAgo(q.createdAt)}</p>
                <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#244C3B]">
                    View quotation
                    <ArrowRight size={13} />
                </span>
            </div>
        </div>
    );
}

// ---------------------------------------------------------------------------
// Quotations page (sidebar tab): everything, grouped by project.
// ---------------------------------------------------------------------------
const STATUS_RANK = { accepted: 0, submitted: 1, rejected: 2, declined: 3 };

function groupByProject(quotations) {
    const map = new Map();
    for (const q of quotations) {
        const id = projectIdOf(q);
        if (!map.has(id)) map.set(id, []);
        map.get(id).push(q);
    }

    const groups = [...map.entries()].map(([id, list]) => {
        // Selected first, then awaiting-decision by lowest price, then declined.
        const sorted = [...list].sort((a, b) => {
            const r = (STATUS_RANK[a.status] ?? 1) - (STATUS_RANK[b.status] ?? 1);
            if (r !== 0) return r;
            if (a.status === "submitted") return Number(a.grandTotal) - Number(b.grandTotal);
            return new Date(b.createdAt) - new Date(a.createdAt);
        });
        return {
            id,
            title: list[0].projectTitle || "Your project",
            list: sorted,
            pendingCount: list.filter((q) => q.status === "submitted").length,
            selected: list.find((q) => q.status === "accepted") || null,
            latest: Math.max(...list.map((q) => new Date(q.createdAt).getTime())),
        };
    });

    // Projects that still need a decision come first, then newest activity.
    return groups.sort(
        (a, b) => Number(b.pendingCount > 0) - Number(a.pendingCount > 0) || b.latest - a.latest
    );
}

export function QuotationsPage({ quotations = [], loading, onOpen }) {
    const groups = groupByProject(quotations);

    return (
        <div className="cw-body p-4 md:p-8 space-y-8 max-w-4xl">
            <FontStyle />
            <div>
                <h1 className="cw-display text-[26px] font-bold tracking-tight text-[#303A34]">Quotations</h1>
                <p className="text-[#777A72] mt-1 text-[13.5px]">
                    Compare offers from contractors and pick the one that fits your project.
                </p>
            </div>

            {loading && quotations.length === 0 && (
                <div className="flex items-center justify-center gap-2 py-16 text-[#777A72]">
                    <Loader2 size={16} className="animate-spin" />
                    <p className="text-[13px]">Loading quotations...</p>
                </div>
            )}

            {!loading && quotations.length === 0 && (
                <div className="rounded-md bg-white border border-dashed border-[#E5E2DA] flex flex-col items-center text-center py-14 px-6">
                    <div className="w-12 h-12 rounded-md bg-[#E8E5DC] flex items-center justify-center mb-3">
                        <FileText size={20} className="text-[#244C3B]" />
                    </div>
                    <p className="text-[14px] font-semibold text-[#303A34]">No quotations yet</p>
                    <p className="text-[12.5px] text-[#777A72] mt-1 max-w-[280px]">
                        When a contractor applies to your project, their quotation appears here.
                    </p>
                </div>
            )}

            {groups.map((group) => {
                const lowest = lowestTotal(group.list);
                return (
                    <section key={group.id} className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                            <div className="min-w-0">
                                <h2 className="cw-display text-[17px] font-semibold text-[#303A34] truncate">
                                    {group.title}
                                </h2>
                                <p className="text-[12.5px] text-[#777A72] mt-0.5">
                                    {group.list.length} {group.list.length === 1 ? "quotation" : "quotations"}
                                    {group.pendingCount > 1 && " · sorted by lowest price"}
                                </p>
                            </div>
                            {group.selected ? (
                                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full text-emerald-700 bg-emerald-50">
                                    Contractor selected
                                </span>
                            ) : group.pendingCount > 0 ? (
                                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full text-amber-700 bg-amber-50">
                                    {group.pendingCount} awaiting your decision
                                </span>
                            ) : null}
                        </div>

                        {group.list.map((q) => (
                            <QuotationCard key={q._id} quotation={q} onOpen={onOpen} lowest={lowest} />
                        ))}
                    </section>
                );
            })}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Compact strip for the Overview: shows only while quotations are pending.
// ---------------------------------------------------------------------------
export function QuotationsPreview({ quotations = [], onOpen, onViewAll }) {
    if (quotations.length === 0) return null;

    const lowest = lowestTotal(quotations);
    const latest = [...quotations]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 3);
    const count = quotations.length;

    return (
        <div className="cw-body rounded-md bg-white border border-[#E5E2DA] p-6">
            <FontStyle />
            <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                    <p className="cw-display text-[16px] font-semibold text-[#303A34]">
                        {count} {count === 1 ? "quotation" : "quotations"} waiting for your decision
                    </p>
                    <p className="text-[12.5px] text-[#777A72] mt-0.5">
                        Review the offers and select a contractor to start your project.
                    </p>
                </div>
                <button
                    onClick={onViewAll}
                    className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#244C3B] hover:underline shrink-0"
                >
                    View all
                    <ArrowRight size={13} />
                </button>
            </div>

            <ul className="divide-y divide-[#E5E2DA]">
                {latest.map((q) => {
                    const days = completionDays(q);
                    return (
                        <li key={q._id}>
                            <button
                                onClick={() => onOpen(q)}
                                className="w-full text-left py-3 flex items-center gap-3 hover:bg-[#F7F5F0] -mx-2 px-2 rounded-md"
                            >
                                <div className="w-9 h-9 rounded-md bg-[#E8E5DC] flex items-center justify-center shrink-0">
                                    <HardHat size={16} className="text-[#244C3B]" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2">
                                        <p className="text-[13.5px] font-semibold text-[#303A34] truncate">
                                            {contractorName(q)}
                                        </p>
                                        {!q.seenByCustomer && (
                                            <span className="text-[10px] font-bold text-white bg-[#D97745] rounded-full px-1.5 py-0.5 shrink-0">
                                                New
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[12px] text-[#777A72] truncate">
                                        {completionText(q, days)} ·{" "}
                                        {timeAgo(q.createdAt)}
                                    </p>
                                </div>
                                <div className="text-right shrink-0">
                                    <p className="text-[13.5px] font-semibold text-[#303A34]">
                                        {priceLabel(q)}
                                    </p>
                                    {isLowest(q, lowest) && (
                                        <p className="text-[11px] font-semibold text-emerald-700">Lowest price</p>
                                    )}
                                </div>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

// ---------------------------------------------------------------------------
// Full-page quotation view with "Select contractor"
// ---------------------------------------------------------------------------
function TextBlock({ title, text }) {
    if (!text) return null;
    return (
        <div>
            <p className="text-[11px] font-semibold tracking-wide text-[#777A72] mb-1.5">{title}</p>
            <p className="text-[13.5px] leading-relaxed text-[#303A34]/80 whitespace-pre-line max-w-prose">
                {text}
            </p>
        </div>
    );
}

const panel = "rounded-md bg-white border border-[#E5E2DA] p-6";
const sectionLabel = "text-[11px] font-semibold tracking-wide text-[#777A72] mb-1.5";

export function QuotationView({ quotation, onBack, onSelect }) {
    const [confirming, setConfirming] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    const q = quotation;
    const info = q.contractorInfo || {};
    const items = q.lineItems || [];
    const isPending = q.status === "submitted";

    async function handleSelect() {
        setSubmitting(true);
        setError("");
        try {
            await onSelect(q._id);
            setConfirming(false);
        } catch (err) {
            setError(err.message || "Couldn't select this contractor. Try again.");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="cw-body min-h-screen w-full bg-[#F7F5F0] text-[#303A34]">
            <FontStyle />
            <div className="max-w-3xl mx-auto p-4 md:p-8 space-y-5">
                <button
                    onClick={onBack}
                    className="flex items-center gap-1.5 text-[13px] font-semibold text-[#777A72] hover:text-[#303A34]"
                >
                    <ArrowLeft size={16} />
                    Back
                </button>

                {/* Header */}
                <div className="rounded-md bg-[#244C3B] text-white p-6 md:p-7">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-12 h-12 rounded-md bg-[#D97745] flex items-center justify-center shrink-0">
                                <HardHat size={22} />
                            </div>
                            <div className="min-w-0">
                                <h1 className="cw-display text-xl font-semibold truncate">{contractorName(q)}</h1>
                                <p className="text-[13px] text-white/70 truncate">
                                    Quotation {q.quotationNumber} for {q.projectTitle || "your project"}
                                </p>
                            </div>
                        </div>
                        <StatusPill status={q.status} response={q.contractorResponse} />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-5 mt-6">
                        <div>
                            <p className="text-[11px] font-semibold tracking-wide text-white/60">Total price</p>
                            <p className="cw-display text-[19px] font-semibold mt-1">{priceLabel(q)}</p>
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold tracking-wide text-white/60">
                                Estimated completion
                            </p>
                            <p className="text-[14px] font-semibold mt-1">{completionText(q, null)}</p>
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold tracking-wide text-white/60">Valid until</p>
                            <p className="text-[14px] font-semibold mt-1">{fmtDate(q.validUntil)}</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 mt-5 text-[12.5px] text-white/70">
                        {info.phone && (
                            <span className="flex items-center gap-1.5">
                                <Phone size={13} /> {info.phone}
                            </span>
                        )}
                        {info.email && (
                            <span className="flex items-center gap-1.5">
                                <Mail size={13} /> {info.email}
                            </span>
                        )}
                        {info.address && (
                            <span className="flex items-center gap-1.5">
                                <MapPin size={13} /> {info.address}
                            </span>
                        )}
                    </div>
                </div>

                <InspectionNote q={q} />

                {/* Simple quotation: one price */}
                {items.length === 0 && (
                    <div className={panel}>
                        <p className={sectionLabel}>Price</p>
                        <p className="cw-display text-[19px] font-semibold text-[#303A34]">{priceLabel(q)}</p>
                        {q.priceNote && (
                            <p className="text-[13.5px] leading-relaxed text-[#303A34]/80 mt-1.5 max-w-prose">
                                {q.priceNote}
                            </p>
                        )}
                        {(q.discount > 0 || q.taxAmount > 0 || q.otherCharges > 0) && (
                            <div className="mt-4 pt-4 border-t border-[#E5E2DA] max-w-xs space-y-1.5 text-[13px] text-[#777A72]">
                                <div className="flex justify-between">
                                    <span>Price</span>
                                    <span>{formatNPR(q.subtotal)}</span>
                                </div>
                                {q.discount > 0 && (
                                    <div className="flex justify-between">
                                        <span>Discount</span>
                                        <span>− {formatNPR(q.discount)}</span>
                                    </div>
                                )}
                                {q.taxAmount > 0 && (
                                    <div className="flex justify-between">
                                        <span>VAT ({q.taxPercent}%)</span>
                                        <span>{formatNPR(q.taxAmount)}</span>
                                    </div>
                                )}
                                {q.otherCharges > 0 && (
                                    <div className="flex justify-between">
                                        <span>Additional charges</span>
                                        <span>{formatNPR(q.otherCharges)}</span>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* Line items (detailed quotations only) */}
                {items.length > 0 && (
                <div className={panel}>
                    <p className="text-[11px] font-semibold tracking-wide text-[#777A72] mb-3">Work items</p>
                    <div className="overflow-x-auto">
                        <table className="w-full text-[13px] min-w-[460px]">
                            <thead>
                                <tr className="text-left text-[11.5px] text-[#777A72] border-b border-[#E5E2DA]">
                                    <th className="pb-2 font-semibold">Description</th>
                                    <th className="pb-2 font-semibold text-right">Qty</th>
                                    <th className="pb-2 font-semibold text-right">Rate</th>
                                    <th className="pb-2 font-semibold text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((li, i) => (
                                    <tr key={i} className="border-b border-[#E5E2DA]/60 last:border-0">
                                        <td className="py-2.5 pr-3 text-[#303A34]">{li.description}</td>
                                        <td className="py-2.5 text-right text-[#777A72] whitespace-nowrap">
                                            {li.quantity} {li.unit}
                                        </td>
                                        <td className="py-2.5 text-right text-[#777A72] whitespace-nowrap">
                                            {formatNPR(li.rate)}
                                        </td>
                                        <td className="py-2.5 text-right font-semibold text-[#303A34] whitespace-nowrap">
                                            {formatNPR(li.amount)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="mt-4 pt-4 border-t border-[#E5E2DA] ml-auto max-w-xs space-y-1.5 text-[13px]">
                        <div className="flex justify-between text-[#777A72]">
                            <span>Subtotal</span>
                            <span>{formatNPR(q.subtotal)}</span>
                        </div>
                        {q.discount > 0 && (
                            <div className="flex justify-between text-[#777A72]">
                                <span>Discount</span>
                                <span>− {formatNPR(q.discount)}</span>
                            </div>
                        )}
                        {q.taxAmount > 0 && (
                            <div className="flex justify-between text-[#777A72]">
                                <span>Tax ({q.taxPercent}%)</span>
                                <span>{formatNPR(q.taxAmount)}</span>
                            </div>
                        )}
                        {q.otherCharges > 0 && (
                            <div className="flex justify-between text-[#777A72]">
                                <span>Other charges</span>
                                <span>{formatNPR(q.otherCharges)}</span>
                            </div>
                        )}
                        <div className="flex justify-between font-semibold text-[#303A34] text-[14px] pt-1.5 border-t border-[#E5E2DA]">
                            <span>Total</span>
                            <span>{priceLabel(q)}</span>
                        </div>
                    </div>
                </div>
                )}

                {/* Terms */}
                <div className={`${panel} space-y-5`}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        {q.advancePaymentPercent > 0 && (
                            <div>
                                <p className={sectionLabel}>Advance payment</p>
                                <p className="text-[14px] font-semibold text-[#303A34]">
                                    {q.advancePaymentPercent}%
                                    {q.grandTotal > 0 &&
                                        ` (${formatNPR((q.grandTotal * q.advancePaymentPercent) / 100)})`}
                                </p>
                            </div>
                        )}
                        {q.startDate && (
                            <div>
                                <p className={sectionLabel}>Estimated start</p>
                                <p className="text-[14px] font-semibold text-[#303A34]">{fmtDate(q.startDate)}</p>
                            </div>
                        )}
                        {MATERIALS_LABELS[q.materialsResponsibility] && (
                            <div>
                                <p className={sectionLabel}>Materials</p>
                                <p className="text-[14px] font-semibold text-[#303A34]">
                                    {MATERIALS_LABELS[q.materialsResponsibility]}
                                </p>
                                {q.materialsNote && (
                                    <p className="text-[12.5px] text-[#777A72] mt-0.5">{q.materialsNote}</p>
                                )}
                            </div>
                        )}
                        {q.warranty && (
                            <div>
                                <p className={sectionLabel}>Warranty</p>
                                <p className="text-[14px] font-semibold text-[#303A34]">{q.warranty}</p>
                            </div>
                        )}
                    </div>
                    <TextBlock title="Payment schedule" text={q.paymentSchedule} />
                    <TextBlock title="Included" text={q.inclusions} />
                    <TextBlock title="Not included" text={q.exclusions} />
                    <TextBlock title="About the work" text={q.workNotes} />
                    <TextBlock title="Notes from the contractor" text={q.additionalNotes} />
                    <TextBlock title="Terms and conditions" text={q.termsAndConditions} />
                    {q.contractorSignatureName && (
                        <p className="text-[12px] text-[#777A72] pt-2 border-t border-[#E5E2DA]">
                            Signed by {q.contractorSignatureName} on {fmtDate(q.signedDate)}
                        </p>
                    )}
                </div>

                {/* Decision */}
                {isPending && (
                    <div className={panel}>
                        {!confirming ? (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <p className="cw-display text-[15px] font-semibold text-[#303A34]">
                                        Ready to hire {contractorName(q)}?
                                    </p>
                                    <p className="text-[12.5px] text-[#777A72] mt-0.5">
                                        Selecting this quotation assigns the contractor and declines the others.
                                    </p>
                                </div>
                                <button
                                    onClick={() => setConfirming(true)}
                                    className="flex items-center justify-center gap-1.5 bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold px-4 py-2.5 rounded-md text-[12.5px] transition-colors shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244C3B]"
                                >
                                    <CheckCircle2 size={14} />
                                    Select contractor
                                </button>
                            </div>
                        ) : (
                            <div>
                                <p className="cw-display text-[15px] font-semibold text-[#303A34]">
                                    Select {contractorName(q)}{Number(q.grandTotal) > 0 ? ` for ${priceLabel(q)}` : ""}?
                                </p>
                                <p className="text-[12.5px] text-[#777A72] mt-1">
                                    The contractor will be asked to confirm. Other quotations on this project will be marked as not selected.
                                </p>
                                {error && <p className="text-[12.5px] text-red-700 mt-2">{error}</p>}
                                <div className="flex items-center gap-2.5 mt-4">
                                    <button
                                        onClick={handleSelect}
                                        disabled={submitting}
                                        className="flex items-center gap-1.5 bg-[#244C3B] hover:bg-[#1c3b2d] disabled:opacity-60 text-white font-semibold px-4 py-2.5 rounded-md text-[12.5px] transition-colors"
                                    >
                                        {submitting && <Loader2 size={14} className="animate-spin" />}
                                        {submitting ? "Selecting…" : "Yes, select contractor"}
                                    </button>
                                    <button
                                        onClick={() => setConfirming(false)}
                                        disabled={submitting}
                                        className="bg-white border border-[#E5E2DA] hover:border-[#244C3B] text-[#303A34] font-semibold px-4 py-2.5 rounded-md text-[12.5px]"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {q.status === "accepted" && q.contractorResponse === "pending" && (
                    <div className="rounded-md bg-amber-50 border border-amber-200 p-5 flex items-center gap-3">
                        <Clock size={18} className="text-amber-700 shrink-0" />
                        <p className="text-[13.5px] font-semibold text-amber-800">
                            You selected {contractorName(q)}. Waiting for them to confirm that they can take the job.
                        </p>
                    </div>
                )}

                {q.status === "accepted" && q.contractorResponse !== "pending" && (
                    <div className="rounded-md bg-emerald-50 border border-emerald-200 p-5 flex items-center gap-3">
                        <CheckCircle2 size={18} className="text-emerald-700 shrink-0" />
                        <p className="text-[13.5px] font-semibold text-emerald-800">
                            {contractorName(q)} confirmed the job. They're assigned to your project.
                        </p>
                    </div>
                )}

                {q.status === "declined" && (
                    <div className="rounded-md bg-[#E8E5DC] border border-[#E5E2DA] p-5">
                        <p className="text-[13.5px] font-semibold text-[#303A34]">
                            {contractorName(q)} declined this job.
                        </p>
                        {q.declineReason && (
                            <p className="text-[13px] text-[#777A72] mt-1.5">Reason: {q.declineReason}</p>
                        )}
                        <p className="text-[12.5px] text-[#777A72] mt-2">
                            Your other quotations are active again, so you can choose another contractor.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}