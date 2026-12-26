import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
    LayoutDashboard,
    ShieldCheck,
    Users,
    FolderKanban,
    Settings,
    LogOut,
    Menu,
    X,
    HardHat,
    ArrowLeft,
    Loader2,
    AlertCircle,
    Check,
    Clock,
    FileText,
    Search,
    MapPin,
    Phone,
    Mail,
    Briefcase,
} from "lucide-react";

// ---------------------------------------------------------------------------
// API layer
//
// Every route below is admin-only and DOES NOT EXIST YET on your backend.
// Build them behind AuthCheck + an admin-role check (never trust the React
// side alone). Shapes are documented next to each call.
// ---------------------------------------------------------------------------

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:9005";

class ApiError extends Error {
    constructor(message, status) {
        super(message);
        this.status = status;
    }
}

function authHeaders(extra = {}) {
    const token = localStorage.getItem("token");
    return {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...extra,
    };
}

async function adminFetch(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: authHeaders(options.headers),
    });

    if (res.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/Login";
        throw new ApiError("Unauthorized", 401);
    }
    if (res.status === 403) {
        throw new ApiError("Your account doesn't have admin access.", 403);
    }
    if (!res.ok) {
        let message = `Request failed (${res.status})`;
        try {
            message = (await res.json())?.message || message;
        } catch {
            // ignore non-JSON error bodies
        }
        throw new ApiError(message, res.status);
    }
    if (res.status === 204) return null;
    return res.json();
}

const api = {
    // GET /admin/stats ->
    //   { users: { total, customers, contractors },
    //     projects: { total, open },
    //     pendingVerifications }
    getStats: () => adminFetch("/admin/stats"),

    // GET /admin/verifications?status=pending -> User[]
    // (contractors whose verificationStatus is "pending")
    getVerifications: () => adminFetch("/admin/verifications?status=pending"),

    // PATCH /admin/verifications/:userId  body: { status: "verified" | "unverified", note? }
    // Sets verificationStatus (+ verifiedAt / verificationNote) -> updated User
    reviewVerification: (userId, status, note) =>
        adminFetch(`/admin/verifications/${userId}`, {
            method: "PATCH",
            body: JSON.stringify({ status, note }),
        }),

    // GET /admin/users -> User[] (no password field)
    getUsers: () => adminFetch("/admin/users"),

    // GET /admin/projects -> Project[] (owner populated with firstName/lastName)
    getProjects: () => adminFetch("/admin/projects"),
};

// Private documents must be fetched with the auth header, so they can't be a
// plain <a href>. Backend route (admin-only), streams the file:
//   GET /admin/users/:userId/documents/:kind   kind = idImage | businessRegDoc | licenseDoc
async function openPrivateDocument(userId, kind) {
    // Open the tab synchronously (inside the click) so popup blockers allow it.
    const tab = window.open("", "_blank");
    try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${API_BASE}/admin/users/${userId}/documents/${kind}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) throw new Error(`Couldn't open document (${res.status})`);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        if (tab) tab.location.href = url;
    } catch (err) {
        if (tab) tab.close();
        throw err;
    }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function useCurrentUser() {
    try {
        return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
        return null;
    }
}

function fullName(u) {
    return [u?.firstName, u?.lastName].filter(Boolean).join(" ") || "Unnamed";
}

function formatDate(d) {
    if (!d) return "—";
    return new Date(d).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
}

function formatBudget(p) {
    const min = Number(p.budgetMin || 0);
    const max = Number(p.budgetMax || 0);
    if (!min && !max) return "Not specified";
    const f = (n) => `NPR ${n.toLocaleString("en-IN")}`;
    return min && max && min !== max ? `${f(min)} – ${f(max)}` : f(max || min);
}

// ---- Design tokens (same as Customer / Contractor dashboards) ----
// Canvas: #F7F5F0 | Cards: #FFFFFF | Sand: #E8E5DC | Border: #E5E2DA
// Primary: #244C3B | Accent: #D97745 | Text: #303A34 / #777A72

const navItems = [
    { icon: LayoutDashboard, label: "Overview", key: "overview" },
    { icon: ShieldCheck, label: "Verifications", key: "verifications" },
    { icon: Users, label: "Users", key: "users" },
    { icon: FolderKanban, label: "Projects", key: "projects" },
];

// ---------------------------------------------------------------------------
// Small shared UI
// ---------------------------------------------------------------------------

function LoadingBlock({ label = "Loading..." }) {
    return (
        <div className="flex items-center justify-center gap-2 py-16 text-[#777A72]">
            <Loader2 size={16} className="animate-spin" />
            <p className="text-[13px]">{label}</p>
        </div>
    );
}

function ErrorBlock({ message, onRetry }) {
    return (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center px-4">
            <div className="w-9 h-9 rounded-full bg-red-50 flex items-center justify-center">
                <AlertCircle size={16} className="text-red-500" />
            </div>
            <div>
                <p className="text-sm font-semibold text-[#303A34]">Couldn't load this</p>
                <p className="text-[12.5px] text-[#777A72] mt-0.5">{message}</p>
            </div>
            {onRetry && (
                <button
                    onClick={onRetry}
                    className="text-[12.5px] font-semibold text-[#244C3B] hover:underline"
                >
                    Try again
                </button>
            )}
        </div>
    );
}

function EmptyBlock({ label }) {
    return (
        <div className="flex items-center justify-center py-16 text-[#777A72]">
            <p className="text-[13px]">{label}</p>
        </div>
    );
}

// Loads data once and exposes reload. `fn` must be a stable function.
function useLoad(fn) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            setData(await fn());
        } catch (err) {
            setError(err.message || "Something went wrong.");
        } finally {
            setLoading(false);
        }
    }, [fn]);

    useEffect(() => {
        load();
    }, [load]);

    return { data, setData, loading, error, reload: load };
}

const STATUS_STYLES = {
    verified: "text-[#244C3B] bg-[#244C3B]/10",
    pending: "text-[#A4501F] bg-[#D97745]/10",
    unverified: "text-[#777A72] bg-[#E8E5DC]",
    open: "text-[#244C3B] bg-[#244C3B]/10",
    accepted: "text-[#A4501F] bg-[#D97745]/10",
    assigned: "text-[#244C3B] bg-[#244C3B]/10",
    in_progress: "text-[#A4501F] bg-[#D97745]/10",
    completed: "text-[#777A72] bg-[#E8E5DC]",
};

function StatusChip({ status }) {
    const key = status || "unverified";
    return (
        <span
            className={`inline-block text-[11px] font-semibold rounded-full px-2.5 py-1 ${
                STATUS_STYLES[key] || STATUS_STYLES.unverified
            }`}
        >
            {String(key).replace("_", " ")}
        </span>
    );
}

// ---------------------------------------------------------------------------
// Sidebar / Header
// ---------------------------------------------------------------------------

function Sidebar({ open, onClose, activeTab, onSelect, pendingCount, onBackToWebsite }) {
    const badges = { verifications: pendingCount };

    return (
        <>
            {open && (
                <div onClick={onClose} className="fixed inset-0 bg-[#303A34]/50 z-40 md:hidden" />
            )}

            <aside
                className={`
                    fixed md:static top-0 left-0 z-50
                    w-64 shrink-0 flex flex-col bg-white border-r border-[#E5E2DA] h-full
                    transform transition-transform duration-200 ease-in-out
                    ${open ? "translate-x-0" : "-translate-x-full"}
                    md:translate-x-0
                `}
            >
                <div className="flex items-center justify-between gap-2 px-6 h-16 shrink-0">
                    <div className="flex items-center gap-2.5">
                        <div className="flex items-center justify-center w-8 h-8 rounded-md bg-[#244C3B] text-white">
                            <HardHat size={17} />
                        </div>
                        <div className="leading-tight">
                            <span className="cw-display block font-bold text-[#244C3B] text-[17px] tracking-tight">
                                BuildConnect
                            </span>
                            <span className="block text-[11px] font-medium text-[#A4501F]">Admin</span>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="md:hidden w-8 h-8 flex items-center justify-center rounded-md text-[#777A72] hover:text-[#244C3B]"
                        aria-label="Close menu"
                    >
                        <X size={18} />
                    </button>
                </div>

                <nav className="flex-1 overflow-y-auto px-3 pt-3 space-y-0.5">
                    {navItems.map(({ icon: Icon, label, key }) => {
                        const badge = badges[key];
                        return (
                            <button
                                key={key}
                                onClick={() => {
                                    onSelect(key);
                                    onClose();
                                }}
                                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                                    activeTab === key
                                        ? "bg-[#244C3B] text-white"
                                        : "text-[#303A34] hover:bg-[#F7F5F0] hover:text-[#244C3B]"
                                }`}
                            >
                                <Icon size={17} strokeWidth={2} />
                                <span className="flex-1 text-left">{label}</span>
                                {!!badge && (
                                    <span
                                        className={`flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full text-[10.5px] font-bold ${
                                            activeTab === key
                                                ? "bg-white text-[#244C3B]"
                                                : "bg-[#D97745]/15 text-[#A4501F]"
                                        }`}
                                    >
                                        {badge}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </nav>

                <div className="px-3 pb-5 pt-2 border-t border-[#E5E2DA]">
                    <button
                        type="button"
                        onClick={() => {
                            onBackToWebsite();
                            onClose();
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-semibold text-[#244C3B] hover:bg-[#F7F5F0] mb-0.5"
                    >
                        <ArrowLeft size={17} />
                        Back to Website
                    </button>
                    <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-[#303A34] hover:bg-[#F7F5F0] hover:text-[#244C3B] mb-0.5">
                        <Settings size={17} />
                        Settings
                    </button>
                    <button
                        onClick={() => {
                            localStorage.removeItem("token");
                            localStorage.removeItem("user");
                            window.location.href = "/Login";
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-[#303A34] hover:bg-[#F7F5F0] hover:text-[#244C3B]"
                    >
                        <LogOut size={17} />
                        Log out
                    </button>
                </div>
            </aside>
        </>
    );
}

function Header({ onMenuClick, title, user }) {
    return (
        <header className="flex items-center gap-3 h-16 px-4 md:px-8 shrink-0 bg-[#F7F5F0]">
            <button
                onClick={onMenuClick}
                className="md:hidden w-9 h-9 flex items-center justify-center rounded-md text-[#777A72] hover:bg-[#E8E5DC]"
                aria-label="Open menu"
            >
                <Menu size={20} />
            </button>
            <p className="text-[13px] font-medium text-[#303A34]">{title}</p>
            <div className="flex-1" />
            <p className="text-[12.5px] text-[#777A72] truncate">
                Signed in as <span className="font-semibold text-[#303A34]">{fullName(user)}</span>
            </p>
        </header>
    );
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

function StatCard({ icon: Icon, label, value, onClick, highlight }) {
    const Tag = onClick ? "button" : "div";
    return (
        <Tag
            onClick={onClick}
            className={`text-left rounded-md bg-white border p-5 transition-colors ${
                highlight ? "border-[#D97745]/40" : "border-[#E5E2DA]"
            } ${onClick ? "hover:border-[#CFCBBE]" : ""}`}
        >
            <div className="w-8 h-8 rounded-md bg-[#F7F5F0] flex items-center justify-center mb-3">
                <Icon size={15} className={highlight ? "text-[#D97745]" : "text-[#244C3B]"} />
            </div>
            <p className="text-xl font-bold text-[#303A34]">{value ?? "–"}</p>
            <p className="text-[11.5px] text-[#777A72] mt-0.5">{label}</p>
        </Tag>
    );
}

function OverviewTab({ onGoTo, stats }) {
    const { data, loading, error, reload } = stats;

    return (
        <div className="p-4 md:p-8 space-y-6 max-w-4xl">
            <div>
                <h1 className="cw-display text-[26px] font-bold text-[#303A34]">Overview</h1>
                <p className="text-[#777A72] mt-1 text-[13.5px]">
                    A quick look at how BuildConnect is doing.
                </p>
            </div>

            {loading && <LoadingBlock label="Loading stats..." />}
            {!loading && error && <ErrorBlock message={error} onRetry={reload} />}

            {!loading && !error && data && (
                <>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        <StatCard
                            icon={ShieldCheck}
                            label="Waiting for verification"
                            value={data.pendingVerifications}
                            highlight={data.pendingVerifications > 0}
                            onClick={() => onGoTo("verifications")}
                        />
                        <StatCard
                            icon={Users}
                            label="Total users"
                            value={data.users?.total}
                            onClick={() => onGoTo("users")}
                        />
                        <StatCard
                            icon={HardHat}
                            label="Contractors"
                            value={data.users?.contractors}
                            onClick={() => onGoTo("users")}
                        />
                        <StatCard
                            icon={Briefcase}
                            label="Customers"
                            value={data.users?.customers}
                            onClick={() => onGoTo("users")}
                        />
                        <StatCard
                            icon={FolderKanban}
                            label="Open projects"
                            value={data.projects?.open}
                            onClick={() => onGoTo("projects")}
                        />
                        <StatCard
                            icon={FolderKanban}
                            label="All projects"
                            value={data.projects?.total}
                            onClick={() => onGoTo("projects")}
                        />
                    </div>

                    {data.pendingVerifications > 0 && (
                        <div className="rounded-md bg-white border border-[#D97745]/30 p-5 flex items-center justify-between gap-4">
                            <p className="text-[13.5px] text-[#303A34]">
                                <span className="font-semibold">{data.pendingVerifications}</span>{" "}
                                {data.pendingVerifications === 1 ? "contractor is" : "contractors are"} waiting
                                for their documents to be reviewed.
                            </p>
                            <button
                                onClick={() => onGoTo("verifications")}
                                className="shrink-0 bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold text-[12.5px] px-4 py-2 rounded-md transition-colors"
                            >
                                Review now
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Verifications
// ---------------------------------------------------------------------------

function FactRow({ icon: Icon, label, children }) {
    return (
        <div className="flex gap-3 py-2.5 border-b border-[#E5E2DA] last:border-0">
            <p className="w-28 shrink-0 flex items-center gap-1.5 text-[12.5px] text-[#777A72]">
                {Icon && <Icon size={13} />}
                {label}
            </p>
            <div className="min-w-0 flex-1 text-[13.5px] text-[#303A34] break-words">{children}</div>
        </div>
    );
}

function DocButton({ userId, kind, label, available }) {
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState(null);

    if (!available) return null;

    async function open() {
        setBusy(true);
        setErr(null);
        try {
            await openPrivateDocument(userId, kind);
        } catch (e) {
            setErr(e.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div>
            <button
                type="button"
                onClick={open}
                disabled={busy}
                className="inline-flex items-center gap-1.5 bg-white border border-[#E5E2DA] hover:border-[#CFCBBE] text-[#303A34] font-semibold text-[12.5px] px-3 py-2 rounded-md transition-colors disabled:opacity-60"
            >
                {busy ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />}
                {label}
            </button>
            {err && <p className="text-[11.5px] text-red-500 mt-1">{err}</p>}
        </div>
    );
}

function VerificationDetail({ contractor, onReview, reviewing, error }) {
    const [note, setNote] = useState("");
    const [needNote, setNeedNote] = useState(false);

    // Reset the form when switching to a different contractor.
    useEffect(() => {
        setNote("");
        setNeedNote(false);
    }, [contractor._id]);

    // ASSUMPTION about the stored shape (adjust to your User model):
    //   contractor.verification = { idType, idNumber, hasIdImage,
    //                               hasBusinessRegDoc, hasLicenseDoc }
    const v = contractor.verification || {};

    function reject() {
        if (!note.trim()) {
            setNeedNote(true);
            return;
        }
        onReview(contractor._id, "unverified", note.trim());
    }

    return (
        <div className="rounded-md bg-white border border-[#E5E2DA] p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3 mb-1">
                <div className="min-w-0">
                    <p className="text-[17px] font-bold text-[#303A34] truncate">
                        {contractor.businessName || fullName(contractor)}
                    </p>
                    <p className="text-[12.5px] text-[#777A72]">
                        {fullName(contractor)} · joined {formatDate(contractor.createdAt)}
                    </p>
                </div>
                <StatusChip status={contractor.verificationStatus} />
            </div>

            <div className="mt-3">
                <FactRow icon={Mail} label="Email">{contractor.email}</FactRow>
                <FactRow icon={Phone} label="Phone">{contractor.phone || "Not added"}</FactRow>
                <FactRow icon={MapPin} label="Service city">{contractor.serviceCity || "Not added"}</FactRow>
                <FactRow icon={Briefcase} label="Specialization">
                    {contractor.mainSpecialization ||
                        (contractor.trades || []).join(", ") ||
                        "Not added"}
                </FactRow>
                <FactRow label="ID type">{v.idType || "Not added"}</FactRow>
                <FactRow label="ID number">{v.idNumber || "Not added"}</FactRow>
            </div>

            <p className="text-[12px] font-semibold text-[#777A72] mt-5 mb-2">Private documents</p>
            <div className="flex flex-wrap gap-2">
                <DocButton userId={contractor._id} kind="idImage" label="ID photo" available={v.hasIdImage} />
                <DocButton
                    userId={contractor._id}
                    kind="businessRegDoc"
                    label="Business registration"
                    available={v.hasBusinessRegDoc}
                />
                <DocButton userId={contractor._id} kind="licenseDoc" label="License" available={v.hasLicenseDoc} />
                {!v.hasIdImage && !v.hasBusinessRegDoc && !v.hasLicenseDoc && (
                    <p className="text-[13px] text-[#777A72]">No documents uploaded.</p>
                )}
            </div>

            <div className="mt-5">
                <label htmlFor="note" className="block text-[12.5px] font-semibold text-[#303A34] mb-1.5">
                    Note to contractor{" "}
                    <span className="font-normal text-[#777A72]">(required when rejecting)</span>
                </label>
                <textarea
                    id="note"
                    value={note}
                    onChange={(e) => {
                        setNote(e.target.value);
                        setNeedNote(false);
                    }}
                    rows={3}
                    maxLength={400}
                    placeholder="e.g. The ID photo is blurry. Please upload a clearer one."
                    className="w-full text-[13px] px-3.5 py-2.5 rounded-md border border-[#E5E2DA] outline-none focus:border-[#244C3B] resize-none"
                />
                {needNote && (
                    <p className="text-[12px] text-red-500 mt-1">Add a short note so they know what to fix.</p>
                )}
            </div>

            {error && <p className="text-[12.5px] text-red-500 mt-3">{error}</p>}

            <div className="flex items-center gap-2.5 mt-5">
                <button
                    onClick={reject}
                    disabled={reviewing}
                    className="flex-1 bg-white border border-red-200 text-red-500 hover:bg-red-50 font-semibold px-3 py-2.5 rounded-md text-[13px] transition-colors disabled:opacity-60"
                >
                    Reject
                </button>
                <button
                    onClick={() => onReview(contractor._id, "verified", note.trim() || undefined)}
                    disabled={reviewing}
                    className="flex-1 flex items-center justify-center gap-1.5 bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold px-3 py-2.5 rounded-md text-[13px] transition-colors disabled:opacity-60"
                >
                    {reviewing ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                    Approve
                </button>
            </div>
        </div>
    );
}

function VerificationsTab({ queue, onReviewed }) {
    const { data, setData, loading, error, reload } = queue;
    const [selectedId, setSelectedId] = useState(null);
    const [reviewing, setReviewing] = useState(false);
    const [reviewError, setReviewError] = useState(null);

    const list = data || [];
    const selected = list.find((c) => c._id === selectedId) || list[0] || null;

    async function handleReview(userId, status, note) {
        setReviewing(true);
        setReviewError(null);
        try {
            await api.reviewVerification(userId, status, note);
            setData((prev) => (prev || []).filter((c) => c._id !== userId));
            setSelectedId(null);
            onReviewed();
        } catch (err) {
            setReviewError(err.message || "Couldn't save your decision.");
        } finally {
            setReviewing(false);
        }
    }

    return (
        <div className="p-4 md:p-8 space-y-4 max-w-5xl">
            <div>
                <h1 className="cw-display text-[22px] font-bold text-[#303A34]">Verifications</h1>
                <p className="text-[#777A72] mt-1 text-[13.5px]">
                    Contractors who submitted an ID for the verified badge. Check the documents, then
                    approve or reject.
                </p>
            </div>

            {loading && <LoadingBlock label="Loading requests..." />}
            {!loading && error && <ErrorBlock message={error} onRetry={reload} />}
            {!loading && !error && list.length === 0 && (
                <EmptyBlock label="No one is waiting for verification." />
            )}

            {!loading && !error && list.length > 0 && selected && (
                <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 items-start">
                    <div className="rounded-md bg-white border border-[#E5E2DA] overflow-hidden">
                        {list.map((c) => (
                            <button
                                key={c._id}
                                onClick={() => {
                                    setSelectedId(c._id);
                                    setReviewError(null);
                                }}
                                className={`w-full text-left px-4 py-3.5 border-b border-[#E5E2DA] last:border-0 transition-colors ${
                                    selected._id === c._id ? "bg-[#F7F5F0]" : "hover:bg-[#F7F5F0]/60"
                                }`}
                            >
                                <p className="text-[13px] font-semibold text-[#303A34] truncate">
                                    {c.businessName || fullName(c)}
                                </p>
                                <p className="text-[12px] text-[#777A72] truncate flex items-center gap-1 mt-0.5">
                                    <Clock size={11} />
                                    Submitted {formatDate(c.updatedAt || c.createdAt)}
                                </p>
                            </button>
                        ))}
                    </div>

                    <VerificationDetail
                        contractor={selected}
                        onReview={handleReview}
                        reviewing={reviewing}
                        error={reviewError}
                    />
                </div>
            )}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

function SearchBox({ value, onChange, placeholder }) {
    return (
        <div className="relative flex-1 min-w-[200px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#777A72]" />
            <input
                type="text"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="w-full text-[13px] pl-9 pr-3 py-2.5 rounded-md border border-[#E5E2DA] bg-white outline-none focus:border-[#244C3B]"
            />
        </div>
    );
}

function FilterSelect({ value, onChange, options }) {
    return (
        <select
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="text-[13px] px-3 py-2.5 rounded-md border border-[#E5E2DA] bg-white outline-none focus:border-[#244C3B]"
        >
            {options.map(([val, label]) => (
                <option key={val} value={val}>
                    {label}
                </option>
            ))}
        </select>
    );
}

function UsersTab() {
    const { data, loading, error, reload } = useLoad(api.getUsers);
    const [query, setQuery] = useState("");
    const [role, setRole] = useState("all");

    const rows = useMemo(() => {
        const q = query.trim().toLowerCase();
        return (data || []).filter((u) => {
            if (role !== "all" && u.role !== role) return false;
            if (!q) return true;
            return [fullName(u), u.email, u.businessName, u.serviceCity]
                .filter(Boolean)
                .some((s) => s.toLowerCase().includes(q));
        });
    }, [data, query, role]);

    return (
        <div className="p-4 md:p-8 space-y-4 max-w-5xl">
            <div>
                <h1 className="cw-display text-[22px] font-bold text-[#303A34]">Users</h1>
                <p className="text-[#777A72] mt-1 text-[13.5px]">Everyone who has signed up.</p>
            </div>

            <div className="flex flex-wrap gap-2.5">
                <SearchBox value={query} onChange={setQuery} placeholder="Search by name, email, or city" />
                <FilterSelect
                    value={role}
                    onChange={setRole}
                    options={[
                        ["all", "All roles"],
                        ["customer", "Customers"],
                        ["contractor", "Contractors"],
                        ["admin", "Admins"],
                    ]}
                />
            </div>

            {loading && <LoadingBlock label="Loading users..." />}
            {!loading && error && <ErrorBlock message={error} onRetry={reload} />}
            {!loading && !error && rows.length === 0 && <EmptyBlock label="No users match that." />}

            {!loading && !error && rows.length > 0 && (
                <div className="rounded-md bg-white border border-[#E5E2DA] overflow-x-auto">
                    <table className="w-full text-left min-w-[560px]">
                        <thead>
                            <tr className="border-b border-[#E5E2DA] text-[11.5px] font-semibold text-[#777A72]">
                                <th className="px-4 py-3">Name</th>
                                <th className="px-4 py-3">Role</th>
                                <th className="px-4 py-3">Verification</th>
                                <th className="px-4 py-3">Joined</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((u) => (
                                <tr key={u._id} className="border-b border-[#E5E2DA] last:border-0">
                                    <td className="px-4 py-3">
                                        <p className="text-[13px] font-semibold text-[#303A34]">
                                            {u.businessName || fullName(u)}
                                        </p>
                                        <p className="text-[12px] text-[#777A72]">{u.email}</p>
                                    </td>
                                    <td className="px-4 py-3 text-[13px] text-[#303A34] capitalize">{u.role}</td>
                                    <td className="px-4 py-3">
                                        {u.role === "contractor" ? (
                                            <StatusChip status={u.verificationStatus} />
                                        ) : (
                                            <span className="text-[12.5px] text-[#777A72]">—</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-[12.5px] text-[#777A72]">
                                        {formatDate(u.createdAt)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

function ProjectsTab() {
    const { data, loading, error, reload } = useLoad(api.getProjects);
    const [query, setQuery] = useState("");
    const [status, setStatus] = useState("all");

    const rows = useMemo(() => {
        const q = query.trim().toLowerCase();
        return (data || []).filter((p) => {
            if (status !== "all" && p.status !== status) return false;
            if (!q) return true;
            return [p.title, p.city, p.projectType, fullName(p.owner)]
                .filter(Boolean)
                .some((s) => s.toLowerCase().includes(q));
        });
    }, [data, query, status]);

    return (
        <div className="p-4 md:p-8 space-y-4 max-w-5xl">
            <div>
                <h1 className="cw-display text-[22px] font-bold text-[#303A34]">Projects</h1>
                <p className="text-[#777A72] mt-1 text-[13.5px]">Every project customers have posted.</p>
            </div>

            <div className="flex flex-wrap gap-2.5">
                <SearchBox value={query} onChange={setQuery} placeholder="Search by title, city, or customer" />
                <FilterSelect
                    value={status}
                    onChange={setStatus}
                    options={[
                        ["all", "All statuses"],
                        ["open", "Open"],
                        ["accepted", "Accepted"],
                        ["assigned", "Assigned"],
                        ["in_progress", "In progress"],
                        ["completed", "Completed"],
                    ]}
                />
            </div>

            {loading && <LoadingBlock label="Loading projects..." />}
            {!loading && error && <ErrorBlock message={error} onRetry={reload} />}
            {!loading && !error && rows.length === 0 && <EmptyBlock label="No projects match that." />}

            {!loading && !error && rows.length > 0 && (
                <div className="space-y-3">
                    {rows.map((p) => (
                        <div
                            key={p._id}
                            className="rounded-md bg-white border border-[#E5E2DA] p-4 sm:p-5"
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-[15px] font-bold text-[#303A34] leading-snug">{p.title}</p>
                                    <p className="flex items-center gap-1.5 text-[12.5px] text-[#777A72] mt-1">
                                        <MapPin size={13} className="text-[#244C3B] shrink-0" />
                                        <span className="truncate">
                                            {[p.address, p.city, p.province].filter(Boolean).join(", ") || "No location"}
                                        </span>
                                    </p>
                                </div>
                                <StatusChip status={p.status || "open"} />
                            </div>
                            <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-[12.5px] text-[#777A72]">
                                <span>
                                    Customer: <span className="text-[#303A34]">{fullName(p.owner)}</span>
                                </span>
                                <span>
                                    Budget: <span className="text-[#303A34]">{formatBudget(p)}</span>
                                </span>
                                <span>Posted {formatDate(p.createdAt)}</span>
                                {p.projectType && <span>{p.projectType}</span>}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------

export default function AdminDashboard() {
    const user = useCurrentUser();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [activeTab, setActiveTab] = useState("overview");

    // Loaded here (not inside the tabs) so the sidebar badge and the
    // Overview cards stay in sync after an approval/rejection.
    const stats = useLoad(api.getStats);
    const queue = useLoad(api.getVerifications);

    useEffect(() => {
        const handlePageShow = (event) => {
            if (event.persisted && !localStorage.getItem("token")) {
                window.location.reload();
            }
        };
        window.addEventListener("pageshow", handlePageShow);
        return () => window.removeEventListener("pageshow", handlePageShow);
    }, []);

    const titles = {
        overview: "Overview",
        verifications: "Verifications",
        users: "Users",
        projects: "Projects",
    };

    // Prefer the live queue length once it has loaded; fall back to the stat.
    const pendingCount = queue.data ? queue.data.length : stats.data?.pendingVerifications || 0;

    return (
        <div className="h-screen w-full flex bg-[#F7F5F0] cw-body text-[#303A34]">
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
                .cw-display { font-family: 'Archivo', sans-serif; }
                .cw-body { font-family: 'Inter', sans-serif; }
            `}</style>

            <Sidebar
                open={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                activeTab={activeTab}
                onSelect={setActiveTab}
                pendingCount={pendingCount}
                onBackToWebsite={() => navigate("/")}
            />

            <div className="flex-1 flex flex-col min-w-0">
                <Header onMenuClick={() => setSidebarOpen(true)} title={titles[activeTab]} user={user} />

                <main className="flex-1 overflow-y-auto">
                    {activeTab === "overview" && <OverviewTab onGoTo={setActiveTab} stats={stats} />}
                    {activeTab === "verifications" && (
                        <VerificationsTab queue={queue} onReviewed={stats.reload} />
                    )}
                    {activeTab === "users" && <UsersTab />}
                    {activeTab === "projects" && <ProjectsTab />}
                </main>
            </div>
        </div>
    );
}