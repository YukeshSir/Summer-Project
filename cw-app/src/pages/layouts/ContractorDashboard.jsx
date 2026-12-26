import React, { useState, useEffect, useCallback, useRef } from "react";
import { Outlet, useNavigate, useSearchParams } from "react-router-dom";
import {
    LayoutDashboard,
    FolderKanban,
    MessageSquare,
    Settings,
    LogOut,
    Menu,
    X,
    HardHat,
    MapPin,
    Check,
    Loader2,
    AlertCircle,
    Send,
    ArrowRight,
    ArrowLeft,
    ChevronsUpDown,
    ExternalLink,
    ShieldCheck,
    Clock,
    Paintbrush,
    Droplets,
    Zap,
    Hammer,
    LayoutGrid,
    Layers,
    Home,
    Wrench,
    User,
    Mail,
    Phone,
    Briefcase,
    Star,
    Circle,
    Pencil,
    Trash2,
    Lock,
    FileText,
} from "lucide-react";
import QuotationWizard from "../QuotationWizard";
import NotificationCenter from "../../components/NotificationCenter"; // adjust if you put it elsewhere
import ProfileWizard from "../ProfileWizard"; // adjust path to wherever you put ProfileWizard.jsx
import ProjectDetail from "../ProjectDetail"; // adjust path to wherever you put ProjectDetail.jsx

// ---------------------------------------------------------------------------
// API layer
// ---------------------------------------------------------------------------
// Real backend — same one CustomerDashboard talks to.
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:9005";

// TODO: messages don't have a real backend endpoint yet. Kept pointed
// at the old mock path so the Messages tab doesn't crash — swap this
// for API_BASE (or a dedicated messages base) once that exists.
const MESSAGES_API_BASE = "/api";

class ApiError extends Error {
    constructor(message, status) {
        super(message);
        this.status = status;
    }
}

// Used for /messages/* only (see MESSAGES_API_BASE above).
async function apiFetch(path, options = {}) {
    const token = localStorage.getItem("token");

    const res = await fetch(`${MESSAGES_API_BASE}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(options.headers || {}),
        },
    });

    if (res.status === 401) {
        // Token missing/expired — bounce back to login.
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/";
        throw new ApiError("Unauthorized", 401);
    }

    if (!res.ok) {
        let message = `Request failed (${res.status})`;
        try {
            const body = await res.json();
            message = body?.message || message;
        } catch {
            // ignore non-JSON error bodies
        }
        throw new ApiError(message, res.status);
    }

    if (res.status === 204) return null;
    return res.json();
}

// Used for /projects/* and /contractors/* — the real backend.
async function projectFetch(path, options = {}) {
    const token = localStorage.getItem("token");

    const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
            ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(options.headers || {}),
        },
    });

    if (res.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/";
        throw new ApiError("Unauthorized", 401);
    }

    if (!res.ok) {
        let message = `Request failed (${res.status})`;
        try {
            const body = await res.json();
            message = body?.message || message;
        } catch {
            // ignore non-JSON error bodies
        }
        throw new ApiError(message, res.status);
    }

    if (res.status === 204) return null;
    return res.json();
}

function getCurrentUserId() {
    try {
        const user = JSON.parse(localStorage.getItem("user"));
        return user?.id || user?._id || null;
    } catch {
        return null;
    }
}

function timeAgo(dateStr) {
    if (!dateStr) return "";
    const diffDays = Math.floor(
        (Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffDays <= 0) return "Today";
    if (diffDays === 1) return "1 day ago";
    if (diffDays < 30) return `${diffDays} days ago`;
    const months = Math.floor(diffDays / 30);
    return `${months} month${months > 1 ? "s" : ""} ago`;
}

// Maps a raw Project doc from the backend into the shape the dashboard uses.
// IMPORTANT: the full doc is spread in first, so nothing the customer entered
// (details, requirements, startDate, duration, budgetMin/Max, address, city,
// province, projectType, constructionType, ...) is thrown away. The derived
// fields below are only display conveniences layered on top.
function normalizeContractorProject(doc, currentUserId) {
    // The budget is optional on the painting form, so it can be missing.
    const hasBudget = Number(doc.budgetMin || 0) > 0 || Number(doc.budgetMax || 0) > 0;
    const budgetLabel = !hasBudget
        ? "Budget not specified"
        : doc.budgetMin !== doc.budgetMax
            ? `NPR ${Number(doc.budgetMin || 0).toLocaleString("en-IN")} – ${Number(
                  doc.budgetMax || 0
              ).toLocaleString("en-IN")}`
            : `NPR ${Number(doc.budgetMax || doc.budgetMin || 0).toLocaleString("en-IN")}`;

    const owner = doc.owner || {};
    const client =
        [owner.firstName, owner.lastName].filter(Boolean).join(" ") || "Customer";

    const applicantIds = (doc.applicants || []).map((a) =>
        typeof a === "string" ? a : a?._id
    );

    return {
        ...doc,
        id: doc._id,
        client,
        location: [doc.address, doc.city, doc.province].filter(Boolean).join(", "),
        posted: timeAgo(doc.createdAt),
        budget: budgetLabel,
        summary: doc.shortDescription,
        applied: currentUserId ? applicantIds.includes(currentUserId) : false,
    };
}

// Turns the wizard's payload into multipart/form-data for PUT /users/me/profile.
// Text goes in one JSON field ("data"); files go in fields named the way the
// backend's profileUpload middleware expects.
function buildProfileFormData(p) {
    const fd = new FormData();

    fd.append(
        "data",
        JSON.stringify({
            contractorType: p.contractorType,
            fullName: p.fullName,
            businessName: p.businessName,
            phone: p.phone,
            intro: p.intro,
            mainSpecialization: p.mainSpecialization,
            additionalServices: p.additionalServices,
            yearsExperience: p.yearsExperience,
            location: p.location,
            serviceAreas: p.serviceAreas,
            teamSize: p.teamSize,
            portfolio: p.portfolio.map(({ images, ...rest }) => rest),
            qualifications: p.qualifications.map(({ document, ...rest }) => rest),
            verification: p.verification
                ? { idType: p.verification.idType, idNumber: p.verification.idNumber }
                : null,
        })
    );

    if (p.profilePicture) fd.append("profilePicture", p.profilePicture);
    p.portfolio.forEach((project, i) =>
        project.images.forEach((file) => fd.append(`projectImages_${i}`, file))
    );
    p.qualifications.forEach((q, i) => {
        if (q.document) fd.append(`qualificationDoc_${i}`, q.document);
    });
    if (p.verification) {
        if (p.verification.idImage) fd.append("idImage", p.verification.idImage);
        if (p.verification.businessRegistrationDocument)
            fd.append("businessRegDoc", p.verification.businessRegistrationDocument);
        if (p.verification.licenseDocument) fd.append("licenseDoc", p.verification.licenseDocument);
    }
    return fd;
}

const api = {
    // GET {API_BASE}/projects/open -> Project[] (Mongo docs) -> normalized
    getProjects: async () => {
        const docs = await projectFetch("/projects/open");
        const currentUserId = getCurrentUserId();
        return docs.map((doc) => normalizeContractorProject(doc, currentUserId));
    },

    // POST {API_BASE}/projects/:id/apply
    // NOTE: sends the full quotation object built by the apply wizard (see
    // buildQuotationPayload). The backend route needs to accept and persist
    // this shape — adjust field names here to match the API if it differs.
    applyToProject: (id, quotation) =>
        projectFetch(`/projects/${id}/apply`, {
            method: "POST",
            body: JSON.stringify(quotation),
        }),

    // GET {API_BASE}/projects/my-applications -> every quotation this contractor sent,
    // each with jobState: waiting | awaiting_your_answer | confirmed | not_selected | declined
    getApplications: () => projectFetch("/projects/my-applications"),

    // POST {API_BASE}/projects/quotations/:id/respond  { decision: "accept" | "decline", reason }
    respondToSelection: (id, body) =>
        projectFetch(`/projects/quotations/${id}/respond`, {
            method: "POST",
            body: JSON.stringify(body),
        }),

    // POST {API_BASE}/projects/:id/complete  { note }  -> the contractor reports the work as finished
    markCompleted: (projectId, note) =>
        projectFetch(`/projects/${projectId}/complete`, {
            method: "POST",
            body: JSON.stringify({ note }),
        }),

    // GET {API_BASE}/users/:id -> the contractor's User doc (image, verificationStatus, ...)
    // GET {API_BASE}/users/me -> { profile, completeness, missing, canSubmit }
    // (the logged-in contractor's own profile, including private fields like phone)
    getProfile: async () => {
        const res = await projectFetch("/users/me");
        return res?.profile ?? res?.user ?? res?.data ?? res;
    },

    // DELETE {API_BASE}/users/me/portfolio/:itemId and /users/me/qualifications/:itemId
    deletePortfolioItem: (itemId) => projectFetch(`/users/me/portfolio/${itemId}`, { method: "DELETE" }),
    deleteQualification: (itemId) => projectFetch(`/users/me/qualifications/${itemId}`, { method: "DELETE" }),

    // PUT {API_BASE}/users/me/profile (multipart) -> { profile, completeness, ... }
    saveProfile: (formData) =>
        projectFetch("/users/me/profile", { method: "PUT", body: formData }),

    // GET /api/messages -> [{ id, name, preview, time, unread, messages: [{ id, from, text, time }] }]
    getThreads: () => apiFetch("/messages"),

    // POST /api/messages/:threadId -> { id, from, text, time }
    sendMessage: (threadId, text) =>
        apiFetch(`/messages/${threadId}`, {
            method: "POST",
            body: JSON.stringify({ text }),
        }),

    // POST /api/messages/:threadId/read -> marks a thread as read
    markThreadRead: (threadId) =>
        apiFetch(`/messages/${threadId}/read`, { method: "POST" }),
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function useCurrentUser() {
    try {
        const raw = localStorage.getItem("user");
        if (!raw) return null;
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

function getFirstName(user) {
    if (!user) return "there";
    return user.firstName || user.name?.split(" ")[0] || "there";
}

function capitalize(str) {
    if (!str) return "";
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// ---- Design tokens ----
// Canvas: #F7F5F0 | Cards: #FFFFFF | Sand: #E8E5DC | Border: #E5E2DA
// Primary: #244C3B | Accent: #D97745 | Text: #303A34 / #777A72

const navItems = [
    { icon: LayoutDashboard, label: "Overview", key: "overview" },
    { icon: User, label: "My Profile", key: "profile" },
    { icon: FolderKanban, label: "Browse projects", key: "browse" },
    { icon: FileText, label: "My applications", key: "applications" },
    { icon: Briefcase, label: "Accepted projects", key: "jobs" },
    { icon: MessageSquare, label: "Messages", key: "messages" },
];

// ---------------------------------------------------------------------------
// Small shared UI states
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

// ---------------------------------------------------------------------------
// Sidebar profile card (avatar, name, email, dropdown)
// ---------------------------------------------------------------------------

const VERIFICATION_LABEL = {
    verified: { text: "Verified contractor", Icon: ShieldCheck, cls: "text-[#244C3B]" },
    pending: { text: "Verification in progress", Icon: Clock, cls: "text-[#A4501F]" },
    unverified: { text: "Not yet verified", Icon: ShieldCheck, cls: "text-[#777A72]" },
};

function SidebarProfileCard({ user, profile, onViewProfile }) {
    const [open, setOpen] = useState(false);
    const [imgFailed, setImgFailed] = useState(false);
    const wrapRef = React.useRef(null);

    // Close on outside click or Escape
    useEffect(() => {
        if (!open) return;
        const onDown = (e) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
        };
        const onKey = (e) => e.key === "Escape" && setOpen(false);
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    const name = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Your account";
    const initials = ((user?.firstName?.[0] || "") + (user?.lastName?.[0] || "")).toUpperCase() || "?";
    const avatar =
        profile?.image?.fileName && !imgFailed
            ? `${API_BASE}/uploads/${profile.image.fileName}`
            : null;
    const status = VERIFICATION_LABEL[profile?.verificationStatus || "unverified"];
    const StatusIcon = status.Icon;

    return (
        <div ref={wrapRef} className="relative px-3 pt-1">
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={open}
                className="w-full flex items-center gap-3 rounded-md bg-[#F7F5F0] hover:bg-[#E8E5DC] px-3 py-2.5 transition-colors text-left"
            >
                <span className="w-9 h-9 rounded-full overflow-hidden bg-[#E8E5DC] border border-[#E5E2DA] flex items-center justify-center shrink-0 text-[12px] font-bold text-[#244C3B]">
                    {avatar ? (
                        <img
                            src={avatar}
                            alt=""
                            className="w-full h-full object-cover"
                            onError={() => setImgFailed(true)}
                        />
                    ) : (
                        initials
                    )}
                </span>

                <span className="flex-1 min-w-0">
                    <span className="block text-[13px] font-semibold text-[#303A34] truncate">{name}</span>
                    <span className="block text-[11.5px] text-[#777A72] truncate">{user?.email}</span>
                </span>

                <ChevronsUpDown size={15} className="text-[#777A72] shrink-0" />
            </button>

            {open && (
                <div
                    role="menu"
                    className="absolute left-3 right-3 top-full mt-1.5 z-50 rounded-md bg-white border border-[#E5E2DA] shadow-sm p-1.5"
                >
                    <div className={`flex items-center gap-2 px-2.5 py-2 text-[12px] font-medium ${status.cls}`}>
                        <StatusIcon size={14} />
                        {status.text}
                    </div>
                    <div className="h-px bg-[#E5E2DA] my-1" />
                    <button
                        role="menuitem"
                        onClick={() => {
                            setOpen(false);
                            onViewProfile();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] text-[#303A34] hover:bg-[#F7F5F0] hover:text-[#244C3B]"
                    >
                        <ExternalLink size={14} />
                        View public profile
                    </button>
                </div>
            )}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Sidebar / Header
// ---------------------------------------------------------------------------

function Sidebar({ open, onClose, activeTab, onSelect, projectCount, unreadCount, applicationsBadge, jobsBadge, profileIncomplete, user, profile, onViewProfile, onBackToWebsite }) {
    const badges = {
        browse: projectCount,
        applications: applicationsBadge,
        jobs: jobsBadge,
        messages: unreadCount,
        profile: profileIncomplete ? "Incomplete" : null,
    };

    return (
        <>
            {open && (
                <div
                    onClick={onClose}
                    className="fixed inset-0 bg-[#303A34]/50 z-40 md:hidden"
                />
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
                        <span className="cw-display font-bold text-[#244C3B] text-[17px] tracking-tight">
                            BuildConnect
                        </span>
                    </div>
                    <button
                        onClick={onClose}
                        className="md:hidden w-8 h-8 flex items-center justify-center rounded-md text-[#777A72] hover:text-[#244C3B]"
                        aria-label="Close menu"
                    >
                        <X size={18} />
                    </button>
                </div>

                <SidebarProfileCard
                    user={user}
                    profile={profile}
                    onViewProfile={() => {
                        onViewProfile();
                        onClose();
                    }}
                />

                <nav className="flex-1 overflow-y-auto px-3 pt-4 space-y-0.5">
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
                                                : key === "profile"
                                                ? "bg-[#D97745]/15 text-[#A4501F]"
                                                : "bg-[#E8E5DC] text-[#303A34]"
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
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-semibold text-[#244C3B] transition-colors duration-200 hover:bg-[#F7F5F0] focus-visible:opacity-100 mb-0.5"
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
                            window.location.href = "/";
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

function Header({ onMenuClick, title, onOpenNotification, onNewNotification }) {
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

            <NotificationCenter onOpen={onOpenNotification} onNew={onNewNotification} />
        </header>
    );
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

function greetingFor(date = new Date()) {
    const hour = date.getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
}

function relativeTime(value) {
    const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
    if (Number.isNaN(minutes) || minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} ${days === 1 ? "day" : "days"} ago`;
    return new Date(value).toLocaleDateString();
}

// What the contractor has done, built from their quotations.
function buildActivities(applications) {
    const items = [];
    applications.forEach((a) => {
        const title = a.projectInfo?.title || a.projectTitle || "a project";
        items.push({ id: `${a._id}-sent`, at: a.createdAt, Icon: Send, text: `You sent a quotation for “${title}”` });
        if (a.jobState === "confirmed" && a.respondedAt) {
            items.push({ id: `${a._id}-accepted`, at: a.respondedAt, Icon: Check, text: `You accepted the job “${title}”` });
        }
        if (a.projectInfo?.completionRequestedAt) {
            items.push({ id: `${a._id}-reported`, at: a.projectInfo.completionRequestedAt, Icon: Check, text: `You reported the work on “${title}” as completed` });
        }
        if (a.projectInfo?.completionConfirmedAt) {
            items.push({ id: `${a._id}-confirmed`, at: a.projectInfo.completionConfirmedAt, Icon: Check, text: `The customer confirmed “${title}” as completed` });
        }
        if (a.jobState === "declined" && a.respondedAt) {
            items.push({ id: `${a._id}-declined`, at: a.respondedAt, Icon: X, text: `You declined the job “${title}”` });
        }
    });
    return items.sort((x, y) => new Date(y.at) - new Date(x.at)).slice(0, 6);
}

function OverviewCard({ title, onViewAll, children, className = "" }) {
    return (
        <section className={`rounded-md bg-white border border-[#E5E2DA] p-5 ${className}`}>
            <div className="flex items-center justify-between mb-3">
                <h2 className="text-[13px] font-bold text-[#303A34]">{title}</h2>
                {onViewAll && (
                    <button
                        type="button"
                        onClick={onViewAll}
                        className="text-[12px] font-semibold text-[#244C3B] hover:underline"
                    >
                        View all
                    </button>
                )}
            </div>
            {children}
        </section>
    );
}

function OverviewEmpty({ children }) {
    return <p className="text-[13px] text-[#777A72] py-4">{children}</p>;
}

// One quotation in the Applied / Accepted lists.
function ApplicationRow({ app, onClick }) {
    const state = JOB_STATE[app.jobState] || JOB_STATE.waiting;
    return (
        <button
            type="button"
            onClick={onClick}
            className="w-full text-left flex items-start justify-between gap-3 py-3 border-b border-[#E5E2DA] last:border-0 first:pt-0 last:pb-0 hover:opacity-80 transition-opacity"
        >
            <span className="min-w-0">
                <span className="block text-[13.5px] font-semibold text-[#303A34] truncate">
                    {app.projectInfo?.title || app.projectTitle || "Project"}
                </span>
                <span className="block text-[12px] text-[#777A72] mt-0.5 truncate">
                    {[applicationPrice(app), `sent ${relativeTime(app.createdAt).toLowerCase()}`].join(" · ")}
                </span>
            </span>
            <span className={`text-[10.5px] font-semibold px-2 py-1 rounded-full shrink-0 ${state.cls}`}>
                {state.label}
            </span>
        </button>
    );
}

function OverviewContent({
    user,
    projects,
    projectsLoading,
    projectsError,
    applications,
    applicationsLoading,
    onGoTo,
    onViewProject,
}) {
    const firstName = getFirstName(user);
    const today = new Date().toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
    });

    const available = projects.filter((p) => !p.applied).slice(0, 4);
    const applied = applications
        .filter((a) => ["waiting", "not_selected", "declined"].includes(a.jobState))
        .slice(0, 4);
    const accepted = applications
        .filter((a) => a.jobState === "awaiting_your_answer" || JOB_STATES_AFTER_ACCEPT.includes(a.jobState))
        .slice(0, 4);
    const awaitingAnswer = applications.filter((a) => a.jobState === "awaiting_your_answer").length;
    const activities = buildActivities(applications);

    const summary = [];
    const newProjects = projects.filter((p) => !p.applied).length;
    if (newProjects > 0) summary.push(`${newProjects} ${newProjects === 1 ? "project" : "projects"} open for quotations`);
    if (awaitingAnswer > 0) summary.push(`${awaitingAnswer} waiting for your answer`);

    return (
        <div className="p-4 md:p-8 space-y-5 max-w-5xl">
            {/* 1. Welcome */}
            <div>
                <p className="text-[13px] font-semibold text-[#244C3B]">{today}</p>
                <h1 className="cw-display text-[26px] font-bold text-[#303A34] mt-1">
                    {greetingFor()}, {capitalize(firstName)}.
                </h1>
                <p className="text-[#777A72] mt-1 text-[13.5px]">
                    {projectsLoading || applicationsLoading
                        ? "Loading your latest updates..."
                        : summary.length > 0
                        ? `${summary.join(" · ")}.`
                        : "You're all caught up."}
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                {/* 2. Available projects */}
                <OverviewCard title="Available projects" onViewAll={() => onGoTo("browse")}>
                    {projectsLoading && <LoadingBlock label="Loading projects..." />}
                    {!projectsLoading && projectsError && <ErrorBlock message={projectsError} />}
                    {!projectsLoading && !projectsError && available.length === 0 && (
                        <OverviewEmpty>No new projects right now. Check back soon.</OverviewEmpty>
                    )}
                    {!projectsLoading && !projectsError && available.length > 0 && (
                        <div>
                            {available.map((p) => {
                                const Icon = TRADE_ICONS[p.projectType] || HardHat;
                                return (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => onViewProject(p)}
                                        className="w-full text-left flex items-center gap-3 py-3 border-b border-[#E5E2DA] last:border-0 first:pt-0 last:pb-0 hover:opacity-80 transition-opacity"
                                    >
                                        <span className="w-9 h-9 rounded-md bg-[#F7F5F0] flex items-center justify-center shrink-0">
                                            <Icon size={16} className="text-[#244C3B]" />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-[13.5px] font-semibold text-[#303A34] truncate">
                                                {p.title}
                                            </span>
                                            <span className="block text-[12px] text-[#777A72] truncate">
                                                {[p.location, p.budget].filter(Boolean).join(" · ")}
                                            </span>
                                        </span>
                                        <span className="text-[11.5px] text-[#777A72] shrink-0">{p.posted}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </OverviewCard>

                {/* 3. Applied projects */}
                <OverviewCard title="Applied projects" onViewAll={() => onGoTo("applications")}>
                    {applicationsLoading && <LoadingBlock label="Loading..." />}
                    {!applicationsLoading && applied.length === 0 && (
                        <OverviewEmpty>You haven&rsquo;t applied to any project yet.</OverviewEmpty>
                    )}
                    {!applicationsLoading && applied.length > 0 && (
                        <div>
                            {applied.map((a) => (
                                <ApplicationRow key={a._id} app={a} onClick={() => onGoTo("applications")} />
                            ))}
                        </div>
                    )}
                </OverviewCard>

                {/* 4. Accepted projects */}
                <OverviewCard title="Accepted projects" onViewAll={() => onGoTo("jobs")}>
                    {applicationsLoading && <LoadingBlock label="Loading..." />}
                    {!applicationsLoading && accepted.length === 0 && (
                        <OverviewEmpty>
                            Projects a customer awards to you will appear here.
                        </OverviewEmpty>
                    )}
                    {!applicationsLoading && accepted.length > 0 && (
                        <div>
                            {accepted.map((a) => (
                                <ApplicationRow
                                    key={a._id}
                                    app={a}
                                    onClick={() => onGoTo(a.jobState === "awaiting_your_answer" ? "applications" : "jobs")}
                                />
                            ))}
                        </div>
                    )}
                </OverviewCard>

                {/* 5. Recent activities */}
                <OverviewCard title="Recent activities">
                    {applicationsLoading && <LoadingBlock label="Loading..." />}
                    {!applicationsLoading && activities.length === 0 && (
                        <OverviewEmpty>Your recent activity will appear here.</OverviewEmpty>
                    )}
                    {!applicationsLoading && activities.length > 0 && (
                        <ul>
                            {activities.map(({ id, at, Icon, text }) => (
                                <li
                                    key={id}
                                    className="flex items-center gap-3 py-2.5 border-b border-[#E5E2DA] last:border-0 first:pt-0 last:pb-0"
                                >
                                    <span className="w-7 h-7 rounded-full bg-[#F7F5F0] flex items-center justify-center shrink-0">
                                        <Icon size={13} className="text-[#244C3B]" />
                                    </span>
                                    <span className="flex-1 min-w-0 text-[13px] text-[#303A34] truncate">{text}</span>
                                    <span className="text-[11.5px] text-[#777A72] shrink-0">{relativeTime(at)}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </OverviewCard>
            </div>
        </div>
    );
}

// ---------------------------------------------------------------------------
// Browse projects
// ---------------------------------------------------------------------------

const TRADE_ICONS = {
    "Painting": Paintbrush,
    "Plumbing": Droplets,
    "Electrical": Zap,
    "Carpentry": Hammer,
    "Flooring & Tiling": LayoutGrid,
    "Masonry & Plastering": Layers,
    "Roofing": Home,
    "Waterproofing": Droplets,
    "Renovation / Remodeling": Wrench,
    // names used by the new service picker
    "Tiling and Flooring": LayoutGrid,
    "Carpentry and Woodwork": Hammer,
    "Electrical Works": Zap,
    "Plumbing Installation": Droplets,
};

// Shows the first uploaded photo if the project has one (project.photo or
// project.images[0]); otherwise a tile with the trade's icon.
function ProjectPhoto({ project }) {
    const uploaded = project.photos?.[0]?.fileName;
    const src = uploaded ? `${API_BASE}/uploads/${uploaded}` : project.photo || project.images?.[0];
    const Icon = TRADE_ICONS[project.projectType] || HardHat;

    return (
        <div className="w-full h-36 sm:w-32 sm:h-32 shrink-0 rounded-md overflow-hidden bg-[#F7F5F0] flex flex-col items-center justify-center gap-1.5">
            {src ? (
                <img src={src} alt={project.title} className="w-full h-full object-cover" />
            ) : (
                <>
                    <Icon size={26} className="text-[#244C3B]" strokeWidth={1.75} />
                    <span className="text-[11px] font-medium text-[#777A72] px-2 text-center leading-tight">
                        {project.projectType}
                    </span>
                </>
            )}
        </div>
    );
}

// Short facts row, built only from fields the project actually has.
function buildTags(project) {
    const tags = [];

    if (project.floors) {
        const f = String(project.floors).trim();
        tags.push(/^\d+$/.test(f) ? `${f} ${f === "1" ? "floor" : "floors"}` : f);
    }
    if (Array.isArray(project.requirements)) tags.push(...project.requirements);
    // Request forms: show which areas the work covers (painting surfaces / tiling areas).
    const serviceDetails = project.details?.[project.projectType];
    if (Array.isArray(serviceDetails?.surfaces)) tags.push(...serviceDetails.surfaces);
    if (Array.isArray(serviceDetails?.areas)) tags.push(...serviceDetails.areas);
    if (Array.isArray(serviceDetails?.locations)) tags.push(...serviceDetails.locations);
    if (Array.isArray(serviceDetails?.workNeeded)) tags.push(...serviceDetails.workNeeded);
    if (project.constructionType) tags.push(project.constructionType);

    const seen = new Set();
    return tags.filter((t) => {
        const key = String(t).toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

function ProjectCard({ project, onViewClick }) {
    const tags = buildTags(project);
    const visibleTags = tags.slice(0, 4);
    const extra = tags.length - visibleTags.length;
    const typeLine = [project.projectType, project.constructionType].filter(Boolean).join(" · ");

    return (
        <div className="rounded-md bg-white border border-[#E5E2DA] p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:gap-5">
            <ProjectPhoto project={project} />

            <div className="flex-1 min-w-0 flex flex-col">
                <div className="flex items-start justify-between gap-3">
                    <p className="text-[15px] font-bold text-[#303A34] leading-snug">{project.title}</p>
                    <p className="text-[13px] font-bold text-[#303A34] shrink-0">{project.budget}</p>
                </div>

                <p className="flex items-center gap-1.5 text-[12.5px] text-[#777A72] mt-1">
                    <MapPin size={13} className="text-[#244C3B] shrink-0" />
                    <span className="truncate">{project.location}</span>
                </p>

                {typeLine && <p className="text-[12.5px] text-[#777A72] mt-3">{typeLine}</p>}
                <p className="text-[12px] text-[#777A72] mt-0.5">
                    Posted {String(project.posted || "").toLowerCase()} by {project.client}
                </p>

                {visibleTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                        {visibleTags.map((t) => (
                            <span
                                key={t}
                                className="text-[11px] font-medium text-[#777A72] bg-[#F7F5F0] rounded-full px-2.5 py-1"
                            >
                                {t}
                            </span>
                        ))}
                        {extra > 0 && (
                            <span className="text-[11px] font-medium text-[#777A72] px-1.5 py-1">
                                +{extra} more
                            </span>
                        )}
                    </div>
                )}

                <div className="flex items-center justify-between gap-3 mt-auto pt-4">
                    {project.applied ? (
                        <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#244C3B]">
                            <Check size={14} />
                            Applied
                        </span>
                    ) : (
                        <span />
                    )}
                    <button
                        onClick={() => onViewClick(project)}
                        className="bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold text-[12.5px] px-4 py-2 rounded-md transition-colors flex items-center gap-1.5"
                    >
                        View details
                        <ArrowRight size={13} />
                    </button>
                </div>
            </div>
        </div>
    );
}

function BrowseProjectsContent({ projects, loading, error, onRetry, onViewClick }) {
    return (
        <div className="p-4 md:p-8 space-y-4 max-w-3xl">
            <div>
                <h1 className="cw-display text-[22px] font-bold text-[#303A34]">Browse projects</h1>
                <p className="text-[#777A72] mt-1 text-[13.5px]">
                    Jobs posted by customers near you. Open a job to see the full details, then
                    apply with your quotation.
                </p>
            </div>

            {loading && <LoadingBlock label="Loading open jobs..." />}
            {!loading && error && <ErrorBlock message={error} onRetry={onRetry} />}
            {!loading && !error && projects.length === 0 && (
                <EmptyBlock label="No open jobs posted yet — check back soon." />
            )}
            {!loading && !error && projects.length > 0 && (
                <div className="space-y-3">
                    {projects.map((project) => (
                        <ProjectCard
                            key={project.id}
                            project={project}
                            onViewClick={onViewClick}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

function MessagesContent({ threads, loading, error, onRetry, onSelectThread, activeId, onSend, sending }) {
    const [draft, setDraft] = useState("");
    const activeThread = threads.find((m) => m.id === activeId) || threads[0];

    function handleSend() {
        if (!draft.trim() || !activeThread) return;
        onSend(activeThread.id, draft.trim());
        setDraft("");
    }

    return (
        <div className="p-4 md:p-8 max-w-3xl">
            <h1 className="cw-display text-[22px] font-bold text-[#303A34] mb-4">Messages</h1>

            {loading && <LoadingBlock label="Loading conversations..." />}
            {!loading && error && <ErrorBlock message={error} onRetry={onRetry} />}
            {!loading && !error && threads.length === 0 && (
                <EmptyBlock label="No conversations yet." />
            )}

            {!loading && !error && threads.length > 0 && activeThread && (
                <div className="rounded-md bg-white border border-[#E5E2DA] overflow-hidden grid grid-cols-1 sm:grid-cols-[220px_1fr]">
                    <div className="border-b sm:border-b-0 sm:border-r border-[#E5E2DA]">
                        {threads.map((m) => (
                            <button
                                key={m.id}
                                onClick={() => onSelectThread(m.id)}
                                className={`w-full text-left px-4 py-3.5 border-b border-[#E5E2DA] last:border-0 transition-colors ${
                                    activeThread.id === m.id ? "bg-[#F7F5F0]" : "hover:bg-[#F7F5F0]/60"
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-[13px] font-semibold text-[#303A34] truncate">
                                        {m.name}
                                    </p>
                                    {m.unread && (
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#D97745] shrink-0" />
                                    )}
                                </div>
                                <p className="text-[12px] text-[#777A72] truncate mt-0.5">{m.preview}</p>
                            </button>
                        ))}
                    </div>

                    <div className="p-5 flex flex-col">
                        <div className="pb-3 mb-3 border-b border-[#E5E2DA]">
                            <p className="text-sm font-bold text-[#303A34]">{activeThread.name}</p>
                            <p className="text-[12px] text-[#777A72]">{activeThread.time}</p>
                        </div>
                        <div className="flex-1 flex items-start">
                            <div className="bg-[#F7F5F0] rounded-md rounded-tl-sm px-4 py-3 max-w-[85%]">
                                <p className="text-[13.5px] text-[#303A34]">{activeThread.preview}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 mt-4 pt-4 border-t border-[#E5E2DA]">
                            <input
                                type="text"
                                value={draft}
                                onChange={(e) => setDraft(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && handleSend()}
                                placeholder="Write a reply..."
                                className="flex-1 text-[13px] px-3.5 py-2.5 rounded-md border border-[#E5E2DA] outline-none focus:border-[#244C3B]"
                            />
                            <button
                                onClick={handleSend}
                                disabled={sending || !draft.trim()}
                                className="bg-[#244C3B] hover:bg-[#1c3b2d] disabled:opacity-60 text-white font-semibold text-[12.5px] px-4 py-2.5 rounded-md transition-colors flex items-center gap-1.5"
                            >
                                {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                                Send
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// ---------------------------------------------------------------------------
// My Profile (what the contractor sees after setup)
// ---------------------------------------------------------------------------

function experienceLabel(years) {
    if (years == null || years === "") return "";
    const n = Number(years);
    if (n < 1) return "Less than 1 year";
    if (n <= 2) return "1–2 years";
    if (n <= 5) return "3–5 years";
    if (n <= 10) return "6–10 years";
    return "More than 10 years";
}

// Required items decide whether the setup wizard opens. The rest only nudge.
function getProfileChecklist(profile) {
    return [
        { key: "photo", label: "Profile picture", required: true, done: !!profile?.image?.fileName },
        { key: "phone", label: "Phone number", required: true, done: !!profile?.phone },
        { key: "bio", label: "Short introduction", required: true, done: !!profile?.bio },
        { key: "specialization", label: "Main specialization", required: true, done: !!profile?.mainSpecialization },
        {
            key: "experience",
            label: "Years of experience",
            required: true,
            done: profile?.yearsExperience != null && profile.yearsExperience !== "",
        },
        { key: "areas", label: "Service areas", required: true, done: (profile?.serviceAreas || []).length > 0 },
    ];
}

// true = first-time setup is still needed (drives the "Incomplete" badge and the wizard)
function isProfileIncomplete(profile) {
    if (!profile) return false; // don't flash the badge while loading
    return getProfileChecklist(profile).some((item) => item.required && !item.done);
}

function ProfileSection({ title, onEdit, children }) {
    return (
        <div className="rounded-md bg-white border border-[#E5E2DA] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-bold text-[#303A34]">{title}</p>
                {onEdit && (
                    <button
                        type="button"
                        onClick={onEdit}
                        className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#777A72] hover:text-[#244C3B]"
                    >
                        <Pencil size={12} />
                        Edit
                    </button>
                )}
            </div>
            {children}
        </div>
    );
}

function Chip({ children, strong }) {
    return (
        <span
            className={`text-[11.5px] font-medium rounded-full px-2.5 py-1 ${
                strong ? "bg-[#D97745]/10 text-[#A4501F]" : "bg-[#F7F5F0] text-[#777A72]"
            }`}
        >
            {children}
        </span>
    );
}

function FactRow({ label, children }) {
    return (
        <div className="flex gap-4 py-2.5 border-b border-[#E5E2DA] last:border-0">
            <p className="w-32 shrink-0 text-[12.5px] text-[#777A72]">{label}</p>
            <div className="min-w-0 flex-1 text-[13.5px] text-[#303A34] break-words">{children}</div>
        </div>
    );
}

function ProfileContent({ profile, error, onRetry, onEdit, onDeletePortfolio, onDeleteQualification, actionError, busyId }) {
    const [imgFailed, setImgFailed] = useState(false);

    if (error && !profile) {
        return (
            <div className="p-4 md:p-8 max-w-3xl">
                <ErrorBlock message={error} onRetry={onRetry} />
            </div>
        );
    }
    if (!profile) {
        return (
            <div className="p-4 md:p-8 max-w-3xl">
                <LoadingBlock label="Loading your profile..." />
            </div>
        );
    }

    const name = [profile.firstName, profile.lastName].filter(Boolean).join(" ") || "Your account";
    const initials = ((profile.firstName?.[0] || "") + (profile.lastName?.[0] || "")).toUpperCase() || "?";
    const avatar =
        profile.image?.fileName && !imgFailed ? `${API_BASE}/uploads/${profile.image.fileName}` : null;

    const type = profile.contractorType || "individual";
    const typeLabel = { individual: "Individual", team: "Team", company: "Company" }[type];
    const status = profile.verificationStatus || "unverified";
    const statusInfo = VERIFICATION_LABEL[status];
    const StatusIcon = statusInfo.Icon;

    const loc = profile.workingLocation || {};
    const locationLine = [loc.city || profile.serviceCity, loc.district, loc.province].filter(Boolean).join(", ");
    const experience = experienceLabel(profile.yearsExperience);
    const ratingCount = profile.rating?.count || 0;

    const additional = profile.additionalServices || [];
    const areas = profile.serviceAreas || [];
    const portfolio = profile.portfolio || [];
    const qualifications = profile.qualifications || [];

    // Things that would make the profile stronger (all optional)
    const nudges = [];
    if (portfolio.length === 0)
        nudges.push({ text: "Add photos of your past work. Customers trust profiles with a portfolio.", cta: "Add projects", step: 2 });
    if (qualifications.length === 0)
        nudges.push({ text: "Add any training, safety certificates or licenses you hold.", cta: "Add certificates", step: 3 });
    if (status === "unverified")
        nudges.push({ text: "Get the verified badge by submitting an identity document.", cta: "Verify my identity", step: 4 });

    return (
        <div className="p-4 md:p-8 space-y-4 max-w-3xl">
            {actionError && (
                <div role="alert" className="rounded-md border border-red-100 bg-red-50 px-4 py-2.5 text-[13px] text-red-600">
                    {actionError}
                </div>
            )}

            {/* Header */}
            <div className="rounded-md bg-white border border-[#E5E2DA] p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
                    <div className="w-20 h-20 rounded-full overflow-hidden bg-[#D97745]/10 border border-[#E5E2DA] flex items-center justify-center shrink-0 text-xl font-bold text-[#244C3B]">
                        {avatar ? (
                            <img src={avatar} alt="" className="w-full h-full object-cover" onError={() => setImgFailed(true)} />
                        ) : (
                            initials
                        )}
                    </div>

                    <div className="min-w-0 flex-1">
                        <p className="text-[20px] font-bold text-[#303A34] truncate">
                            {type === "individual" ? name : profile.businessName || name}
                        </p>
                        <p className="text-[13.5px] text-[#777A72] truncate">
                            {type === "individual"
                                ? profile.mainSpecialization || ""
                                : `${typeLabel}${name ? ` · led by ${name}` : ""}`}
                        </p>
                        {locationLine && (
                            <p className="flex items-center gap-1.5 text-[12.5px] text-[#777A72] mt-1">
                                <MapPin size={13} className="text-[#244C3B] shrink-0" />
                                <span className="truncate">{locationLine}</span>
                            </p>
                        )}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2.5">
                            <span
                                className={`inline-flex items-center gap-1.5 text-[11.5px] font-semibold rounded-full px-2.5 py-1 ${
                                    status === "verified"
                                        ? "text-[#244C3B] bg-[#244C3B]/10"
                                        : status === "pending"
                                        ? "text-[#A4501F] bg-[#D97745]/10"
                                        : "text-[#777A72] bg-[#E8E5DC]"
                                }`}
                            >
                                <StatusIcon size={13} />
                                {statusInfo.text}
                            </span>
                            {ratingCount > 0 ? (
                                <span className="inline-flex items-center gap-1 text-[12.5px] text-[#777A72]">
                                    <Star size={13} className="text-[#244C3B] fill-[#244C3B]" />
                                    <span className="font-semibold text-[#303A34]">{Number(profile.rating.average).toFixed(1)}</span>
                                    ({ratingCount} {ratingCount === 1 ? "review" : "reviews"})
                                </span>
                            ) : (
                                <span className="text-[12.5px] text-[#777A72]">No reviews yet</span>
                            )}
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => onEdit(0)}
                        className="bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold text-[12.5px] px-4 py-2 rounded-md transition-colors flex items-center justify-center gap-1.5 sm:self-start"
                    >
                        <Pencil size={13} />
                        Edit profile
                    </button>
                </div>
            </div>

            {/* Make it stronger */}
            {nudges.length > 0 && (
                <div className="rounded-md bg-white border border-[#244C3B]/20 p-5 sm:p-6">
                    <p className="text-sm font-bold text-[#303A34] mb-3">Make your profile stronger</p>
                    <div className="space-y-3">
                        {nudges.map((n) => (
                            <div key={n.cta} className="flex items-center justify-between gap-4">
                                <p className="text-[13px] text-[#777A72]">{n.text}</p>
                                <button
                                    type="button"
                                    onClick={() => onEdit(n.step)}
                                    className="shrink-0 text-[12.5px] font-semibold text-[#244C3B] hover:underline"
                                >
                                    {n.cta}
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* About */}
            <ProfileSection title="About" onEdit={() => onEdit(0)}>
                <p className="text-[13.5px] text-[#777A72] leading-relaxed whitespace-pre-line">{profile.bio}</p>
            </ProfileSection>

            {/* Services and details */}
            <ProfileSection title="Services &amp; details" onEdit={() => onEdit(1)}>
                <div className="flex flex-wrap gap-1.5 mb-3">
                    {profile.mainSpecialization && <Chip strong>{profile.mainSpecialization}</Chip>}
                    {additional.map((s) => (
                        <Chip key={s}>{s}</Chip>
                    ))}
                </div>
                <FactRow label="Experience">{experience || "Not added"}</FactRow>
                <FactRow label="Working from">{locationLine || "Not added"}</FactRow>
                {(type === "team" || type === "company") && (
                    <FactRow label="Team size">{profile.teamSize || "Not added"}</FactRow>
                )}
                <FactRow label="Service areas">
                    {areas.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                            {areas.map((a) => (
                                <Chip key={a}>{a}</Chip>
                            ))}
                        </div>
                    ) : (
                        "Not added"
                    )}
                </FactRow>
            </ProfileSection>

            {/* Portfolio */}
            <ProfileSection title={`Portfolio${portfolio.length ? ` (${portfolio.length})` : ""}`} onEdit={() => onEdit(2)}>
                {portfolio.length === 0 ? (
                    <p className="text-[13.5px] text-[#777A72]">No projects added yet.</p>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {portfolio.map((item) => {
                            const cover = item.images?.[0]?.fileName || item.photo?.fileName;
                            const extra = (item.images?.length || 0) - 1;
                            return (
                                <div key={item._id} className="group">
                                    <div className="relative aspect-square rounded-md overflow-hidden bg-[#F7F5F0]">
                                        {cover && (
                                            <img
                                                src={`${API_BASE}/uploads/${cover}`}
                                                alt={item.title || ""}
                                                className="w-full h-full object-cover"
                                            />
                                        )}
                                        {extra > 0 && (
                                            <span className="absolute bottom-1.5 left-1.5 text-[10.5px] font-semibold text-white bg-black/60 rounded-full px-2 py-0.5">
                                                +{extra} more
                                            </span>
                                        )}
                                        <button
                                            type="button"
                                            disabled={busyId === item._id}
                                            onClick={() => onDeletePortfolio(item._id, item.title)}
                                            aria-label="Remove project"
                                            className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center opacity-100 sm:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-red-600 transition-opacity disabled:opacity-50"
                                        >
                                            {busyId === item._id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                                        </button>
                                    </div>
                                    <p className="text-[13px] font-semibold text-[#303A34] mt-1.5 truncate">{item.title || item.caption}</p>
                                    <p className="text-[11.5px] text-[#777A72] truncate">
                                        {[item.trade, item.completionYear].filter(Boolean).join(" · ")}
                                    </p>
                                </div>
                            );
                        })}
                    </div>
                )}
            </ProfileSection>

            {/* Qualifications */}
            <ProfileSection
                title={`Qualifications & certificates${qualifications.length ? ` (${qualifications.length})` : ""}`}
                onEdit={() => onEdit(3)}
            >
                {qualifications.length === 0 ? (
                    <p className="text-[13.5px] text-[#777A72]">
                        None added. Formal qualifications aren't required.
                    </p>
                ) : (
                    <div>
                        {qualifications.map((q) => (
                            <div key={q._id} className="flex items-center gap-3 py-2.5 border-b border-[#E5E2DA] last:border-0">
                                <div className="w-8 h-8 rounded-md bg-[#F7F5F0] flex items-center justify-center shrink-0">
                                    <FileText size={15} className="text-[#244C3B]" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-[13.5px] font-semibold text-[#303A34] truncate">{q.name}</p>
                                    <p className="text-[12px] text-[#777A72] truncate">
                                        {[q.issuer, q.year].filter(Boolean).join(" · ")}
                                    </p>
                                </div>
                                {q.hasDocument && (
                                    <span className="hidden sm:inline text-[11px] text-[#777A72]">Certificate on file</span>
                                )}
                                <button
                                    type="button"
                                    disabled={busyId === q._id}
                                    onClick={() => onDeleteQualification(q._id, q.name)}
                                    aria-label="Remove qualification"
                                    className="w-7 h-7 rounded-full text-[#777A72] hover:text-red-600 hover:bg-red-50 flex items-center justify-center disabled:opacity-50"
                                >
                                    {busyId === q._id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </ProfileSection>

            {/* Verification */}
            <ProfileSection title="Verification" onEdit={status === "verified" ? undefined : () => onEdit(4)}>
                {status === "verified" && (
                    <p className="text-[13.5px] text-[#777A72]">
                        Your identity is verified
                        {profile.verifiedAt ? ` (since ${new Date(profile.verifiedAt).toLocaleDateString()})` : ""}. Customers see
                        a verified badge on your profile.
                    </p>
                )}
                {status === "pending" && (
                    <p className="text-[13.5px] text-[#777A72]">
                        Your documents were submitted and are being reviewed. This usually takes a little while. We'll update
                        your badge when it's done.
                    </p>
                )}
                {status === "unverified" && (
                    <p className="text-[13.5px] text-[#777A72]">
                        You're not verified yet. Submit an identity document to earn the badge.
                    </p>
                )}
                {profile.verificationNote && (
                    <p className="mt-3 text-[12.5px] text-[#777A72] bg-[#F7F5F0] rounded-md px-3.5 py-2.5">
                        Note from our team: {profile.verificationNote}
                    </p>
                )}
                <p className="flex items-center gap-1.5 text-[12px] text-[#777A72] mt-3">
                    <Lock size={12} />
                    Your documents stay private. Only admins can open them.
                </p>
            </ProfileSection>

            {/* Contact */}
            <ProfileSection title="Contact" onEdit={() => onEdit(0)}>
                <FactRow label="Email">{profile.email}</FactRow>
                <FactRow label="Phone">{profile.phone || "Not added"}</FactRow>
            </ProfileSection>
        </div>
    );
}

// ---------------------------------------------------------------------------
// My applications: quotations sent, and the answer the customer's choice needs
// ---------------------------------------------------------------------------

const JOB_STATE = {
    waiting: { label: "Waiting for customer", cls: "text-amber-700 bg-amber-50" },
    awaiting_your_answer: { label: "Your answer needed", cls: "text-[#A4501F] bg-[#D97745]/15" },
    confirmed: { label: "Job confirmed", cls: "text-[#244C3B] bg-[#244C3B]/10" },
    not_selected: { label: "Not selected", cls: "text-[#777A72] bg-[#E8E5DC]" },
    declined: { label: "You declined", cls: "text-[#777A72] bg-[#E8E5DC]" },
    // After the job is accepted, the work itself:
    awaiting_review: { label: "Waiting for customer review", cls: "text-amber-700 bg-amber-50" },
    revision_required: { label: "Revision required", cls: "text-[#A4501F] bg-[#D97745]/15" },
    completed: { label: "Completed", cls: "text-[#777A72] bg-[#E8E5DC]" },
};

// Every state of a job the contractor has accepted. These live under "Accepted projects".
const JOB_STATES_AFTER_ACCEPT = ["confirmed", "awaiting_review", "revision_required", "completed"];

function applicationPrice(a) {
    if (Number(a.grandTotal) > 0) return `NPR ${Number(a.grandTotal).toLocaleString("en-IN")}`;
    return a.inspectionStatus === "inspection_required" ? "After site inspection" : "NPR 0";
}

// `closing` = the job was just accepted; the card stays for a few seconds, then leaves the list.
function ApplicationCard({ app, onRespond, closing = false }) {
    const [declining, setDeclining] = useState(false);
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(null); // "accept" | "decline" while a request is running
    const [error, setError] = useState(null);

    const state = JOB_STATE[app.jobState] || JOB_STATE.waiting;
    const info = app.projectInfo || {};
    const needsAnswer = app.jobState === "awaiting_your_answer";

    async function send(decision) {
        setBusy(decision);
        setError(null);
        try {
            await onRespond(app._id, decision, reason.trim());
        } catch (err) {
            setError(err.message || "Couldn't send your answer.");
        } finally {
            setBusy(null);
        }
    }

    return (
        <div
            className={`rounded-md bg-white border p-5 ${
                needsAnswer ? "border-[#D97745]" : closing ? "border-[#244C3B]/40" : "border-[#E5E2DA]"
            }`}
        >
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[15px] font-bold text-[#303A34] leading-snug">
                        {info.title || app.projectTitle || "Project"}
                    </p>
                    <p className="text-[12.5px] text-[#777A72] mt-0.5">
                        {[info.projectType, info.location].filter(Boolean).join(" · ")}
                    </p>
                </div>
                <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${state.cls}`}>
                    {state.label}
                </span>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-1 mt-3 text-[12.5px] text-[#777A72]">
                <span>
                    Your price <span className="font-semibold text-[#303A34]">{applicationPrice(app)}</span>
                </span>
                <span>Sent {timeAgo(app.createdAt).toLowerCase()}</span>
                {app.quotationNumber && <span>{app.quotationNumber}</span>}
            </div>

            {needsAnswer && (
                <div className="mt-4 rounded-md bg-[#D97745]/10 px-4 py-3.5">
                    <p className="text-[13px] font-semibold text-[#303A34]">
                        The customer selected you for this job.
                    </p>
                    <p className="text-[12.5px] text-[#777A72] mt-0.5">
                        Confirm that you are available and can do the work at your quoted price.
                    </p>

                    {!declining ? (
                        <div className="flex flex-wrap items-center gap-2.5 mt-3.5">
                            <button
                                type="button"
                                onClick={() => send("accept")}
                                disabled={!!busy}
                                className="flex items-center gap-1.5 bg-[#244C3B] hover:bg-[#1c3b2d] disabled:opacity-60 text-white font-semibold px-4 py-2 rounded-md text-[12.5px] transition-colors"
                            >
                                {busy === "accept" ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                                Accept job
                            </button>
                            <button
                                type="button"
                                onClick={() => setDeclining(true)}
                                disabled={!!busy}
                                className="bg-white border border-[#E5E2DA] hover:border-[#CFCBBE] text-[#303A34] font-semibold px-4 py-2 rounded-md text-[12.5px]"
                            >
                                Decline
                            </button>
                        </div>
                    ) : (
                        <div className="mt-3.5">
                            <label htmlFor={`decline-${app._id}`} className="block text-[12.5px] font-semibold text-[#303A34] mb-1.5">
                                Why are you declining?
                            </label>
                            <textarea
                                id={`decline-${app._id}`}
                                rows={3}
                                maxLength={300}
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                placeholder="e.g. I'm fully booked on those dates."
                                className="w-full text-[13px] px-3.5 py-2.5 rounded-md border border-[#E5E2DA] bg-white outline-none focus:border-[#244C3B] resize-none"
                            />
                            <p className="text-[11.5px] text-[#777A72] mt-1">
                                The customer will see this and can choose another contractor.
                            </p>
                            <div className="flex flex-wrap items-center gap-2.5 mt-3">
                                <button
                                    type="button"
                                    onClick={() => send("decline")}
                                    disabled={!!busy || reason.trim().length < 3}
                                    className="flex items-center gap-1.5 bg-[#244C3B] hover:bg-[#1c3b2d] disabled:opacity-60 text-white font-semibold px-4 py-2 rounded-md text-[12.5px] transition-colors"
                                >
                                    {busy === "decline" && <Loader2 size={14} className="animate-spin" />}
                                    Send and decline
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDeclining(false);
                                        setError(null);
                                    }}
                                    disabled={!!busy}
                                    className="bg-white border border-[#E5E2DA] hover:border-[#CFCBBE] text-[#303A34] font-semibold px-4 py-2 rounded-md text-[12.5px]"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}

                    {error && (
                        <p role="alert" className="text-[12.5px] text-red-600 mt-2.5">
                            {error}
                        </p>
                    )}
                </div>
            )}

            {app.jobState === "confirmed" && (
                <p className="mt-4 flex items-center gap-2 text-[12.5px] text-[#244C3B] bg-[#244C3B]/10 rounded-md px-3.5 py-2.5">
                    <Check size={14} className="shrink-0" />
                    {closing
                        ? "You accepted this job. The customer has been told. It will move to Accepted projects in a moment."
                        : "You accepted this job. The customer has been told."}
                </p>
            )}
            {app.jobState === "not_selected" && (
                <p className="mt-4 text-[12.5px] text-[#777A72] bg-[#F7F5F0] rounded-md px-3.5 py-2.5">
                    The customer chose another contractor for this project.
                </p>
            )}
            {app.jobState === "declined" && (
                <p className="mt-4 text-[12.5px] text-[#777A72] bg-[#F7F5F0] rounded-md px-3.5 py-2.5">
                    You declined this job{app.declineReason ? `: ${app.declineReason}` : "."}
                </p>
            )}
        </div>
    );
}

// How long an accepted job stays in the list (so the contractor sees it was confirmed)
// before it moves out to "Accepted projects".
const CONFIRMED_LINGER_MS = 6000;

function ApplicationsContent({ applications, loading, error, onRetry, onRespond, onBrowse }) {
    // Ids of jobs just accepted in this session: they stay visible for a few seconds.
    const [lingering, setLingering] = useState(() => new Set());
    const timers = useRef({});

    // Clear any pending timers when leaving this tab.
    useEffect(() => {
        const pending = timers.current;
        return () => Object.values(pending).forEach(clearTimeout);
    }, []);

    function keepVisible(id) {
        setLingering((prev) => new Set(prev).add(id));
    }

    function release(id) {
        clearTimeout(timers.current[id]);
        delete timers.current[id];
        setLingering((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
        });
    }

    async function handleRespond(id, decision, reason) {
        // Hold the card in the list before the data reloads, so it doesn't flash away.
        if (decision === "accept") keepVisible(id);
        try {
            await onRespond(id, decision, reason);
        } catch (err) {
            if (decision === "accept") release(id);
            throw err;
        }
        if (decision === "accept") {
            timers.current[id] = setTimeout(() => release(id), CONFIRMED_LINGER_MS);
        }
    }

    // Accepted jobs (in any stage of the work) leave this list after the short delay above.
    // They are under "Accepted projects", and on the Overview.
    const open = applications.filter(
        (a) => !JOB_STATES_AFTER_ACCEPT.includes(a.jobState) || lingering.has(a._id)
    );

    // Jobs that need an answer go first.
    const sorted = [...open].sort(
        (a, b) =>
            Number(b.jobState === "awaiting_your_answer") - Number(a.jobState === "awaiting_your_answer")
    );

    return (
        <div className="p-4 md:p-8 space-y-4 max-w-3xl">
            <div>
                <h1 className="cw-display text-[22px] font-bold text-[#303A34]">My applications</h1>
                <p className="text-[#777A72] mt-1 text-[13.5px]">
                    The quotations you sent, and the jobs customers have chosen you for.
                </p>
            </div>

            {loading && <LoadingBlock label="Loading your applications..." />}
            {!loading && error && <ErrorBlock message={error} onRetry={onRetry} />}
            {!loading && !error && sorted.length === 0 && (
                <div className="flex flex-col items-center gap-3 py-16 text-center">
                    <p className="text-[13px] text-[#777A72]">
                        {applications.length > 0
                            ? "No open applications. Jobs you accepted are under Accepted projects."
                            : "You haven\u2019t sent any quotations yet."}
                    </p>
                    <button
                        type="button"
                        onClick={onBrowse}
                        className="bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold text-[12.5px] px-4 py-2 rounded-md transition-colors"
                    >
                        Browse projects
                    </button>
                </div>
            )}
            {!loading && !error && sorted.length > 0 && (
                <div className="space-y-3">
                    {sorted.map((app) => (
                        <ApplicationCard
                            key={app._id}
                            app={app}
                            onRespond={handleRespond}
                            closing={app.jobState === "confirmed" && lingering.has(app._id)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Accepted projects: the jobs a customer gave you, from the work to "completed"
// ---------------------------------------------------------------------------

function formatDay(value) {
    const d = new Date(value);
    return Number.isNaN(d.getTime())
        ? ""
        : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function JobCard({ app, onMarkCompleted }) {
    const [open, setOpen] = useState(false);
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    const info = app.projectInfo || {};
    // In this list "confirmed" means the work is under way.
    const state =
        app.jobState === "confirmed"
            ? { label: "In progress", cls: "text-[#244C3B] bg-[#244C3B]/10" }
            : JOB_STATE[app.jobState] || JOB_STATE.confirmed;
    const canComplete = app.jobState === "confirmed" || app.jobState === "revision_required";
    const again = app.jobState === "revision_required";

    async function submit() {
        setBusy(true);
        setError(null);
        try {
            await onMarkCompleted(app, note.trim());
            setOpen(false);
            setNote("");
        } catch (err) {
            setError(err.message || "Couldn't send the completion report.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <div
            className={`rounded-md bg-white border p-5 ${
                again ? "border-[#D97745]" : "border-[#E5E2DA]"
            }`}
        >
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[15px] font-bold text-[#303A34] leading-snug">
                        {info.title || app.projectTitle || "Project"}
                    </p>
                    <p className="text-[12.5px] text-[#777A72] mt-0.5">
                        {[info.projectType, info.location].filter(Boolean).join(" · ")}
                    </p>
                </div>
                <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${state.cls}`}>
                    {state.label}
                </span>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-1 mt-3 text-[12.5px] text-[#777A72]">
                <span>
                    Agreed price <span className="font-semibold text-[#303A34]">{applicationPrice(app)}</span>
                </span>
                {app.client?.name && <span>Customer: {app.client.name}</span>}
            </div>

            {again && (
                <div className="mt-4 rounded-md bg-[#D97745]/10 px-4 py-3">
                    <p className="text-[13px] font-semibold text-[#303A34]">The customer reported an issue.</p>
                    {info.lastIssue && <p className="text-[12.5px] text-[#303A34] mt-1">&ldquo;{info.lastIssue}&rdquo;</p>}
                    <p className="text-[12.5px] text-[#777A72] mt-1">
                        Please fix it, then mark the work as completed again.
                    </p>
                </div>
            )}

            {app.jobState === "awaiting_review" && (
                <p className="mt-4 text-[12.5px] text-amber-800 bg-amber-50 rounded-md px-3.5 py-2.5">
                    You reported the work as completed
                    {info.completionRequestedAt ? ` on ${formatDay(info.completionRequestedAt)}` : ""}. Waiting for the
                    customer to review it.
                </p>
            )}

            {app.jobState === "completed" && (
                <p className="mt-4 flex items-center gap-2 text-[12.5px] text-[#244C3B] bg-[#244C3B]/10 rounded-md px-3.5 py-2.5">
                    <Check size={14} className="shrink-0" />
                    The customer confirmed this project as completed
                    {info.completionConfirmedAt ? ` on ${formatDay(info.completionConfirmedAt)}` : ""}.
                </p>
            )}

            {app.jobState === "completed" && app.review && (
                <div className="mt-3 rounded-md border border-[#E5E2DA] px-4 py-3.5">
                    <p className="text-[12px] font-semibold tracking-wide text-[#777A72] mb-2">Customer review</p>
                    <div className="flex items-center gap-1" aria-label={`${app.review.rating} out of 5 stars`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                                key={n}
                                size={16}
                                aria-hidden="true"
                                className={n <= app.review.rating ? "fill-[#D97745] text-[#D97745]" : "text-[#CFCBBE]"}
                            />
                        ))}
                    </div>
                    {app.review.comment && (
                        <p className="text-[13px] text-[#303A34] mt-2 whitespace-pre-line">{app.review.comment}</p>
                    )}
                    <p className="text-[12px] text-[#777A72] mt-2">
                        Would hire you again: {app.review.wouldHireAgain ? "Yes" : "No"}
                    </p>
                </div>
            )}

            {canComplete && !open && (
                <div className="mt-4">
                    {app.jobState === "confirmed" && (
                        <p className="text-[12.5px] text-[#777A72] mb-2.5">
                            When the work is finished, report it so the customer can review it.
                        </p>
                    )}
                    <button
                        type="button"
                        onClick={() => setOpen(true)}
                        className="bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold px-4 py-2 rounded-md text-[12.5px] transition-colors"
                    >
                        {again ? "Mark as completed again" : "Mark as completed"}
                    </button>
                </div>
            )}

            {canComplete && open && (
                <div className="mt-4 rounded-md bg-[#F7F5F0] px-4 py-3.5">
                    <label htmlFor={`note-${app._id}`} className="block text-[12.5px] font-semibold text-[#303A34] mb-1.5">
                        Note for the customer <span className="font-normal text-[#777A72]">(optional)</span>
                    </label>
                    <textarea
                        id={`note-${app._id}`}
                        rows={3}
                        maxLength={500}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="e.g. All rooms are painted. The leftover paint is in the store room."
                        className="w-full text-[13px] px-3.5 py-2.5 rounded-md border border-[#E5E2DA] bg-white outline-none focus:border-[#244C3B] resize-none"
                    />
                    <p className="text-[11.5px] text-[#777A72] mt-1">
                        The customer will be notified and asked to check the work.
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5 mt-3">
                        <button
                            type="button"
                            onClick={submit}
                            disabled={busy}
                            className="flex items-center gap-1.5 bg-[#244C3B] hover:bg-[#1c3b2d] disabled:opacity-60 text-white font-semibold px-4 py-2 rounded-md text-[12.5px] transition-colors"
                        >
                            {busy && <Loader2 size={14} className="animate-spin" />}
                            Send to customer
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setOpen(false);
                                setError(null);
                            }}
                            disabled={busy}
                            className="bg-white border border-[#E5E2DA] hover:border-[#CFCBBE] text-[#303A34] font-semibold px-4 py-2 rounded-md text-[12.5px]"
                        >
                            Cancel
                        </button>
                    </div>
                    {error && (
                        <p role="alert" className="text-[12.5px] text-red-600 mt-2.5">
                            {error}
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

function JobsContent({ applications, loading, error, onRetry, onMarkCompleted, onBrowse }) {
    // Work that needs the contractor first, finished jobs last.
    const rank = { revision_required: 0, confirmed: 1, awaiting_review: 2, completed: 3 };
    const jobs = applications
        .filter((a) => JOB_STATES_AFTER_ACCEPT.includes(a.jobState))
        .sort((a, b) => rank[a.jobState] - rank[b.jobState]);

    return (
        <div className="p-4 md:p-8 space-y-4 max-w-3xl">
            <div>
                <h1 className="cw-display text-[22px] font-bold text-[#303A34]">Accepted projects</h1>
                <p className="text-[#777A72] mt-1 text-[13.5px]">
                    Jobs a customer gave you. When the work is finished, mark it as completed so the customer can
                    review it.
                </p>
            </div>

            {loading && <LoadingBlock label="Loading your projects..." />}
            {!loading && error && <ErrorBlock message={error} onRetry={onRetry} />}
            {!loading && !error && jobs.length === 0 && (
                <div className="flex flex-col items-center gap-3 py-16 text-center">
                    <p className="text-[13px] text-[#777A72]">
                        Jobs you accept will appear here once a customer selects you and you confirm.
                    </p>
                    <button
                        type="button"
                        onClick={onBrowse}
                        className="bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold text-[12.5px] px-4 py-2 rounded-md transition-colors"
                    >
                        Browse projects
                    </button>
                </div>
            )}
            {!loading && !error && jobs.length > 0 && (
                <div className="space-y-3">
                    {jobs.map((app) => (
                        <JobCard key={app._id} app={app} onMarkCompleted={onMarkCompleted} />
                    ))}
                </div>
            )}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Root dashboard
// ---------------------------------------------------------------------------

export default function ContractorDashboard() {
    const user = useCurrentUser();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [activeTab, setActiveTab] = useState("overview");
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    // Projects
    const [projects, setProjects] = useState([]);
    const [projectsLoading, setProjectsLoading] = useState(true);
    const [projectsError, setProjectsError] = useState(null);
    const [applyingId, setApplyingId] = useState(null);

    // Full-page project flow: null -> dashboard, "detail" -> ProjectDetail,
    // "apply" -> QuotationWizard. Selected project is looked up by id so it
    // always reflects the latest list state (e.g. the "applied" flag).
    const [selectedId, setSelectedId] = useState(null);
    const [projectView, setProjectView] = useState(null);
    const [applyError, setApplyError] = useState(null);

    // My applications (quotations sent + the customer's decisions)
    const [applications, setApplications] = useState([]);
    const [applicationsLoading, setApplicationsLoading] = useState(true);
    const [applicationsError, setApplicationsError] = useState(null);

    // Profile (avatar + verification status for the sidebar card)
    const [profile, setProfile] = useState(null);
    const [profileError, setProfileError] = useState(null);
    const [profileWizardOpen, setProfileWizardOpen] = useState(false);
    const [profileSaveError, setProfileSaveError] = useState(null);
    const [profileSaving, setProfileSaving] = useState(false);
    const [profileWizardStep, setProfileWizardStep] = useState(0);
    const [profileActionError, setProfileActionError] = useState(null);
    const [busyItemId, setBusyItemId] = useState(null);

    // Messages
    const [threads, setThreads] = useState([]);
    const [threadsLoading, setThreadsLoading] = useState(true);
    const [threadsError, setThreadsError] = useState(null);
    const [activeThreadId, setActiveThreadId] = useState(null);
    const [sending, setSending] = useState(false);

    const loadProjects = useCallback(async () => {
        setProjectsLoading(true);
        setProjectsError(null);
        try {
            const data = await api.getProjects();
            setProjects(data);
        } catch (err) {
            setProjectsError(err.message || "Something went wrong.");
        } finally {
            setProjectsLoading(false);
        }
    }, []);

    const loadThreads = useCallback(async () => {
        setThreadsLoading(true);
        setThreadsError(null);
        try {
            const data = await api.getThreads();
            setThreads(data);
            if (data.length > 0) setActiveThreadId((prev) => prev ?? data[0].id);
        } catch (err) {
            setThreadsError(err.message || "Something went wrong.");
        } finally {
            setThreadsLoading(false);
        }
    }, []);

    const loadApplications = useCallback(async () => {
        setApplicationsError(null);
        try {
            setApplications(await api.getApplications());
        } catch (err) {
            setApplicationsError(err.message || "Something went wrong.");
        } finally {
            setApplicationsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadProjects();
        loadThreads();
        loadApplications();
    }, [loadProjects, loadThreads, loadApplications]);

    // Coming back to the Overview shows fresh applications.
    useEffect(() => {
        if (activeTab === "overview") loadApplications();
    }, [activeTab, loadApplications]);

    // Arrived from the landing page's Apply button: /ContractorDashboard?apply=<id>
    useEffect(() => {
        const applyId = searchParams.get("apply");
        if (!applyId || projectsLoading) return;
        const match = projects.find((p) => p.id === applyId);
        if (match) {
            setSelectedId(match.id);
            setProjectView("detail");
            setActiveTab("browse");
        }
        setSearchParams({}, { replace: true });
    }, [searchParams, projects, projectsLoading, setSearchParams]);

    const loadProfile = useCallback(async () => {
        const id = getCurrentUserId();
        if (!id) {
            setProfileError("Couldn't find your account. Please log in again.");
            return;
        }
        setProfileError(null);
        try {
            setProfile(await api.getProfile(id));
        } catch (err) {
            // The sidebar card still falls back to initials; the My Profile tab shows this.
            setProfileError(err.message || "Something went wrong.");
        }
    }, []);

    useEffect(() => {
        loadProfile();
    }, [loadProfile]);

    useEffect(() => {
        const handlePageShow = (event) => {
            if (event.persisted && !localStorage.getItem("token")) {
                window.location.reload();
            }
        };
        window.addEventListener("pageshow", handlePageShow);
        return () => window.removeEventListener("pageshow", handlePageShow);
    }, []);

    const selectedProject = projects.find((p) => p.id === selectedId) || null;

    function openProjectDetail(project) {
        setApplyError(null);
        setSelectedId(project.id);
        setProjectView("detail");
        window.scrollTo({ top: 0 });
    }

    function closeProjectFlow() {
        setSelectedId(null);
        setProjectView(null);
        setApplyError(null);
    }

    // Fired when the quotation form is submitted. Only now does the actual
    // application request go out, carrying the quote details.
    async function handleApplySubmit(quotation) {
        const projectId = selectedId;
        setApplyingId(projectId);
        setApplyError(null);

        // Optimistic update
        setProjects((prev) =>
            prev.map((p) => (p.id === projectId ? { ...p, applied: true } : p))
        );
        try {
            await api.applyToProject(projectId, quotation);
            loadApplications();
            closeProjectFlow();
            setActiveTab("browse");
        } catch (err) {
            // Roll back on failure
            setProjects((prev) =>
                prev.map((p) => (p.id === projectId ? { ...p, applied: false } : p))
            );
            setApplyError(err.message || "Couldn't submit your application.");
        } finally {
            setApplyingId(null);
        }
    }

    function handleSelectThread(threadId) {
        setActiveThreadId(threadId);
        const thread = threads.find((t) => t.id === threadId);
        if (thread?.unread) {
            setThreads((prev) =>
                prev.map((t) => (t.id === threadId ? { ...t, unread: false } : t))
            );
            api.markThreadRead(threadId).catch(() => {
                // Non-critical — leave local state as-is if this fails.
            });
        }
    }

    async function handleSend(threadId, text) {
        setSending(true);
        try {
            await api.sendMessage(threadId, text);
            setThreads((prev) =>
                prev.map((t) =>
                    t.id === threadId ? { ...t, preview: text, time: "Just now" } : t
                )
            );
        } catch (err) {
            setThreadsError(err.message || "Couldn't send that message.");
        } finally {
            setSending(false);
        }
    }

    // "Profile" isn't an in-dashboard tab — ContractorProfile.jsx is a full standalone
    // page (its own dark theme, own data fetching), so this just routes there instead
    // of rendering inline. ASSUMPTION: the route is `/contractors/:id`, matching the
    // useParams() in ContractorProfile.jsx. If your actual route differs, update the
    // path below and the "profile" case in the sidebar handler.
    function handleSelect(key) {
        // "My Profile": first-time contractors (required details missing) go straight into the
        // setup wizard. Everyone else sees their profile, with Edit buttons that reopen the
        // wizard on the right step.
        if (key === "profile") {
            setProfileActionError(null);
            if (profile && isProfileIncomplete(profile)) {
                openProfileWizard(0);
            } else {
                setActiveTab("profile");
            }
            return;
        }
        setActiveTab(key);
    }

    function openProfileWizard(step = 0) {
        setProfileSaveError(null);
        setProfileWizardStep(step);
        setProfileWizardOpen(true);
        window.scrollTo({ top: 0 });
    }

    async function removeProfileItem(kind, itemId, label) {
        const what = kind === "portfolio" ? "project" : "qualification";
        if (!window.confirm(`Remove ${label ? `"${label}"` : `this ${what}`}? This can't be undone.`)) return;
        setBusyItemId(itemId);
        setProfileActionError(null);
        try {
            const res =
                kind === "portfolio"
                    ? await api.deletePortfolioItem(itemId)
                    : await api.deleteQualification(itemId);
            setProfile(res?.profile ?? res);
        } catch (err) {
            setProfileActionError(err.message || `Couldn't remove that ${what}.`);
        } finally {
            setBusyItemId(null);
        }
    }

    async function handleProfileSubmit(payload) {
        setProfileSaving(true);
        setProfileSaveError(null);
        try {
            const res = await api.saveProfile(buildProfileFormData(payload));
            setProfile(res?.profile ?? res);
            setProfileWizardOpen(false);
            setActiveTab("profile");
            window.scrollTo({ top: 0 });
        } catch (err) {
            setProfileSaveError(err.message || "Couldn't save your profile.");
        } finally {
            setProfileSaving(false);
        }
    }

    // The contractor accepts or declines a job the customer selected them for.
    async function handleRespond(quotationId, decision, reason) {
        await api.respondToSelection(quotationId, { decision, reason });
        await loadApplications();
        loadProjects();
    }

    // The contractor reports the work as finished (or finished again after a revision).
    async function handleMarkCompleted(app, note) {
        await api.markCompleted(app.project, note);
        await loadApplications();
    }

    // A notification in the bell was clicked. Customer decisions about the finished work
    // open Accepted projects; everything else is about quotations.
    // (The bell marks the notification as read itself.)
    function openNotification(n) {
        loadApplications();
        const aboutTheWork = ["revision_requested", "completion_confirmed", "review_received"].includes(n?.type);
        setActiveTab(aboutTheWork ? "jobs" : "applications");
    }

    // Something new arrived in the bell: refresh the applications.
    function handleNewNotification() {
        loadApplications();
    }

    const titles = {
        overview: "Overview",
        profile: "My Profile",
        browse: "Browse projects",
        applications: "My applications",
        jobs: "Accepted projects",
        messages: "Messages",
    };

    const unreadCount = threads.filter((m) => m.unread).length;
    const awaitingAnswerCount = applications.filter((a) => a.jobState === "awaiting_your_answer").length;
    const revisionCount = applications.filter((a) => a.jobState === "revision_required").length;

    // ---- Full-page project views (replace the dashboard shell) ----
    if (selectedProject && projectView === "detail") {
        return (
            <ProjectDetail
                project={selectedProject}
                alreadyApplied={selectedProject.applied}
                onBack={closeProjectFlow}
                onApply={() => {
                    setApplyError(null);
                    setProjectView("apply");
                    window.scrollTo({ top: 0 });
                }}
            />
        );
    }

    if (selectedProject && projectView === "apply") {
        return (
            <QuotationWizard
                project={selectedProject}
                user={user}
                onCancel={() => setProjectView("detail")}
                onSubmit={handleApplySubmit}
                submitting={applyingId === selectedProject.id}
                error={applyError}
            />
        );
    }

    if (profileWizardOpen) {
        return (
            <ProfileWizard
                user={{ ...user, ...profile }}
                existingImageUrl={
                    profile?.image?.fileName ? `${API_BASE}/uploads/${profile.image.fileName}` : null
                }
                initialStep={profileWizardStep}
                editing={!isProfileIncomplete(profile)}
                onCancel={() => setProfileWizardOpen(false)}
                onSubmit={handleProfileSubmit}
                submitting={profileSaving}
                error={profileSaveError}
            />
        );
    }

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
                onSelect={handleSelect}
                projectCount={projects.length}
                unreadCount={unreadCount}
                applicationsBadge={awaitingAnswerCount}
                jobsBadge={revisionCount}
                profileIncomplete={isProfileIncomplete(profile)}
                user={user}
                profile={profile}
                onViewProfile={() => {
                    const id = getCurrentUserId();
                    if (id) navigate(`/contractors/${id}`);
                }}
                onBackToWebsite={() => navigate("/")}
            />

            <div className="flex-1 flex flex-col min-w-0">
                <Header
                    onMenuClick={() => setSidebarOpen(true)}
                    title={titles[activeTab]}
                    onOpenNotification={openNotification}
                    onNewNotification={handleNewNotification}
                />

                <main className="flex-1 overflow-y-auto">
                    {activeTab === "overview" && (
                        <OverviewContent
                            user={user}
                            onGoTo={setActiveTab}
                            onViewProject={openProjectDetail}
                            projects={projects}
                            projectsLoading={projectsLoading}
                            projectsError={projectsError}
                            applications={applications}
                            applicationsLoading={applicationsLoading}
                        />
                    )}
                    {activeTab === "profile" && (
                        <ProfileContent
                            profile={profile}
                            error={profileError}
                            onRetry={loadProfile}
                            onEdit={openProfileWizard}
                            onDeletePortfolio={(id, label) => removeProfileItem("portfolio", id, label)}
                            onDeleteQualification={(id, label) => removeProfileItem("qualification", id, label)}
                            actionError={profileActionError}
                            busyId={busyItemId}
                        />
                    )}
                    {activeTab === "browse" && (
                        <BrowseProjectsContent
                            projects={projects}
                            loading={projectsLoading}
                            error={projectsError}
                            onRetry={loadProjects}
                            onViewClick={openProjectDetail}
                        />
                    )}
                    {activeTab === "applications" && (
                        <ApplicationsContent
                            applications={applications}
                            loading={applicationsLoading}
                            error={applicationsError}
                            onRetry={loadApplications}
                            onRespond={handleRespond}
                            onBrowse={() => setActiveTab("browse")}
                        />
                    )}
                    {activeTab === "jobs" && (
                        <JobsContent
                            applications={applications}
                            loading={applicationsLoading}
                            error={applicationsError}
                            onRetry={loadApplications}
                            onMarkCompleted={handleMarkCompleted}
                            onBrowse={() => setActiveTab("browse")}
                        />
                    )}
                    {activeTab === "messages" && (
                        <MessagesContent
                            threads={threads}
                            loading={threadsLoading}
                            error={threadsError}
                            onRetry={loadThreads}
                            onSelectThread={handleSelectThread}
                            activeId={activeThreadId}
                            onSend={handleSend}
                            sending={sending}
                        />
                    )}
                    <Outlet />
                </main>
            </div>
        </div>
    );
}