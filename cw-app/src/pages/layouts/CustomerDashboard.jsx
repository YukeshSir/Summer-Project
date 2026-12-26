import React, { useState, useEffect, useRef } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import {
    LayoutDashboard,
    FileText,
    Settings,
    LogOut,
    Menu,
    X,
    HardHat,
    Plus,
    FolderPlus,
    FolderOpen,
    Bell,
    Clock,
    Star,
} from "lucide-react";
// adjust the path if CustomerQuotations.jsx lives in a different folder
import {
    useQuotations,
    QuotationsPage,
    QuotationView,
} from "./CustomerQuotations";
import NotificationCenter from "../../components/NotificationCenter"; // adjust if you put it elsewhere
import PostProject from "../PostProject"; // src/pages/PostProject.jsx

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

function useGreeting() {
    const [now, setNow] = useState(new Date());

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 60 * 1000);
        return () => clearInterval(timer);
    }, []);

    const hour = now.getHours();
    const greeting =
        hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

    const dateLabel = now.toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
    });

    return { greeting, dateLabel };
}

function formatNPR(amount) {
    return `NPR ${Number(amount || 0).toLocaleString("en-IN")}`;
}

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:9005";

function useProjects(refreshKey) {
    const [allProjects, setAllProjects] = useState([]);
    const hasLoaded = useRef(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let cancelled = false;

        async function fetchProject() {
            if (!hasLoaded.current) setLoading(true); // only the first load shows the skeleton
            setError(null);
            try {
                const token = localStorage.getItem("token");
                const res = await fetch(`${API_BASE}/projects/my-projects`, {
                    headers: {
                        "Content-Type": "application/json",
                        ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    },
                });

                if (!res.ok) {
                    throw new Error(`Request failed: ${res.status}`);
                }

                const body = await res.json();
                const projects = Array.isArray(body) ? body : body.data || [];

                if (cancelled) return;

                hasLoaded.current = true;
                setAllProjects(projects);
            } catch (err) {
                if (!cancelled) setError(err);
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        fetchProject();
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refreshKey]);

    return { allProjects, loading, error };
}

// ---- Design tokens ----
// Canvas: #F7F5F0 | Cards: #FFFFFF | Sand: #E8E5DC | Border: #E5E2DA
// Primary: #244C3B | Accent: #D97745 | Text: #303A34 / #777A72

// Sidebar menu.
//   tab -> switches the main view
//   to  -> goes to another route
//   neither -> not built yet (shown, but does nothing)
const navItems = [
    { icon: LayoutDashboard, label: "Overview", tab: "overview" },
    { icon: FolderPlus, label: "Add Project", tab: "add-project" },
    { icon: FolderOpen, label: "My Projects", tab: "my-projects" },
    { icon: FileText, label: "Contractor Applications", tab: "quotations" },
    { icon: Bell, label: "Notifications" },
];

function Sidebar({ open, onClose, activeTab, onSelectTab, onNavigate, quotationBadge, reviewBadge }) {
    return (
        <>
            {open && (
                <div
                    onClick={onClose}
                    className="fixed inset-0 bg-black/50 z-40 md:hidden"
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

                <nav className="flex-1 overflow-y-auto px-3 pt-3 space-y-0.5">
                    {navItems.map(({ icon: Icon, label, tab, to }) => {
                        const active = tab && tab === activeTab;
                        const badgeValue =
                            tab === "quotations" ? quotationBadge : tab === "my-projects" ? reviewBadge : 0;
                        return (
                            <button
                                key={label}
                                onClick={() => {
                                    if (tab) onSelectTab(tab);
                                    else if (to) onNavigate(to);
                                    onClose();
                                }}
                                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                                    active
                                        ? "bg-[#244C3B] text-white"
                                        : "text-[#303A34] hover:bg-[#F7F5F0] hover:text-[#244C3B]"
                                }`}
                            >
                                <Icon size={17} strokeWidth={2} />
                                <span className="flex-1 text-left">{label}</span>
                                {!!badgeValue && (
                                    <span
                                        className={`flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10.5px] font-bold ${
                                            active
                                                ? "bg-white text-[#244C3B]"
                                                : "bg-[#244C3B] text-white"
                                        }`}
                                    >
                                        {badgeValue}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </nav>

                <div className="px-3 pb-5 pt-2 border-t border-[#E5E2DA]">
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
                        Logout
                    </button>
                </div>
            </aside>
        </>
    );
}

function Header({ onMenuClick, greeting, firstName, dateLabel, onOpenNotification, onNewNotification }) {
    return (
        <div className="flex items-start justify-between gap-3 px-4 md:px-8 pt-5">
            <button
                onClick={onMenuClick}
                className="md:hidden w-9 h-9 flex items-center justify-center rounded-md text-[#777A72] hover:bg-[#E8E5DC] -ml-1.5"
                aria-label="Open menu"
            >
                <Menu size={20} />
            </button>

            <div className="flex-1" />

            <div className="flex items-center gap-3">
                <NotificationCenter onOpen={onOpenNotification} onNew={onNewNotification} />
                <div className="text-right leading-tight">
                    <p className="text-[11px] text-[#777A72]">{dateLabel}</p>
                    <p className="text-[13px] font-semibold text-[#303A34]">
                        {greeting}, {firstName}.
                    </p>
                </div>
            </div>
        </div>
    );
}

function EmptyProjectState({ onAddProject }) {
    return (
        <div className="rounded-md bg-white border border-dashed border-[#E5E2DA] p-12 flex flex-col items-center text-center">
            <div className="w-14 h-14 rounded-md bg-[#F7F5F0] flex items-center justify-center mb-4">
                <FolderPlus size={24} className="text-[#244C3B]" />
            </div>
            <h2 className="cw-display text-lg font-bold text-[#303A34]">No project yet</h2>
            <p className="text-[13.5px] text-[#777A72] mt-1.5 max-w-sm">
                Add your first project to start tracking progress, payments, and
                updates from your contractor, all in one place.
            </p>
            <button
                onClick={onAddProject}
                className="mt-6 flex items-center justify-center gap-2 bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold px-5 py-2.5 rounded-md text-sm transition-colors"
            >
                <Plus size={16} />
                Add your first project
            </button>
        </div>
    );
}

function DashboardSkeleton() {
    return (
        <div className="p-4 md:p-8 space-y-6 max-w-5xl animate-pulse">
            <div className="h-8 w-64 bg-[#E8E5DC] rounded-md" />
            <div className="h-40 bg-[#E8E5DC] rounded-md" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="h-48 bg-[#E8E5DC] rounded-md" />
                <div className="h-48 bg-[#E8E5DC] rounded-md" />
            </div>
        </div>
    );
}

function DashboardError({ onRetry }) {
    return (
        <div className="p-4 md:p-8 max-w-5xl">
            <div className="rounded-md bg-white border border-red-100 p-8 text-center">
                <p className="text-sm font-semibold text-[#303A34]">
                    Couldn't load your project
                </p>
                <p className="text-[13px] text-[#777A72] mt-1">
                    Check that the API is running and that you're logged in.
                </p>
                <button
                    onClick={onRetry}
                    className="mt-4 bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold px-4 py-2 rounded-md text-[12.5px] transition-colors"
                >
                    Try again
                </button>
            </div>
        </div>
    );
}

// ---------------------------------------------------------------------------
// Overview helpers
// ---------------------------------------------------------------------------
const FINISHED = ["completed", "cancelled"];

// A contractor has been selected and the job is not finished.
const isOngoing = (doc) => !!doc.contractor?.company && !FINISHED.includes(doc.status);
// Still waiting for the customer to choose a contractor.
const isPendingProject = (doc) => doc.status === "open" && !doc.contractor?.company;

function projectStatusBadge(doc) {
    if (doc.status === "completed") return { label: "Completed", cls: "bg-[#E8E5DC] text-[#777A72]" };
    if (doc.status === "cancelled") return { label: "Cancelled", cls: "bg-red-50 text-red-700" };
    if (doc.status === "awaiting_customer_approval")
        return { label: "Waiting for your review", cls: "bg-amber-50 text-amber-700" };
    if (doc.status === "revision_required")
        return { label: "Revision required", cls: "bg-[#D97745]/15 text-[#A4501F]" };
    if (doc.contractor?.company) {
        return doc.contractor.response === "pending"
            ? { label: "Waiting for contractor", cls: "bg-amber-50 text-amber-700" }
            : { label: "Ongoing", cls: "bg-emerald-50 text-emerald-700" };
    }
    return { label: "Finding a contractor", cls: "bg-amber-50 text-amber-700" };
}

// Adding a project lives in the sidebar ("Add Project"), so the Overview has no button for it.
function WelcomeSection({ firstName, stats }) {
    let summary = "Here's an overview of your projects.";
    if (stats.review > 0) {
        summary = `${stats.review} ${
            stats.review === 1 ? "project has" : "projects have"
        } finished work waiting for your review.`;
    } else if (stats.awaiting > 0) {
        summary = `You have ${stats.awaiting} contractor ${
            stats.awaiting === 1 ? "application" : "applications"
        } waiting for your decision.`;
    } else if (stats.pending > 0) {
        summary = `${stats.pending} ${
            stats.pending === 1 ? "project is" : "projects are"
        } waiting for contractor applications.`;
    }

    return (
        <div>
            <h1 className="cw-display text-[26px] font-bold text-[#303A34]">
                Welcome back, {firstName}
            </h1>
            <p className="text-[#777A72] mt-1 text-[13.5px]">{summary}</p>
        </div>
    );
}

function StatCard({ icon: Icon, label, value, note, onClick }) {
    const Wrapper = onClick ? "button" : "div";
    return (
        <Wrapper
            type={onClick ? "button" : undefined}
            onClick={onClick}
            className={`text-left rounded-md bg-white border border-[#E5E2DA] p-5 ${
                onClick
                    ? "hover:border-[#244C3B] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#244C3B]"
                    : ""
            }`}
        >
            <div className="flex items-center justify-between">
                <p className="text-[12.5px] font-semibold text-[#777A72]">{label}</p>
                <span className="w-8 h-8 rounded-md bg-[#E8E5DC] flex items-center justify-center">
                    <Icon size={15} className="text-[#244C3B]" />
                </span>
            </div>
            <p className="cw-display text-[30px] font-bold text-[#303A34] mt-3 leading-none">{value}</p>
            {note && <p className="text-[12px] text-[#777A72] mt-2">{note}</p>}
        </Wrapper>
    );
}

function OverviewStats({ stats, onViewApplications }) {
    return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
                icon={FolderOpen}
                label="Total projects"
                value={stats.total}
                note="Posted so far"
            />
            <StatCard
                icon={Clock}
                label="Pending projects"
                value={stats.pending}
                note="Waiting for you to pick a contractor"
            />
            <StatCard
                icon={FileText}
                label="Contractor applications"
                value={stats.applications}
                note={
                    stats.awaiting > 0
                        ? `${stats.awaiting} awaiting your decision`
                        : "Received from contractors"
                }
                onClick={onViewApplications}
            />
            <StatCard
                icon={HardHat}
                label="Ongoing projects"
                value={stats.ongoing}
                note="With a selected contractor"
            />
        </div>
    );
}

function ProjectThumb({ doc }) {
    const [failed, setFailed] = useState(false);
    const fileName = doc.photos?.[0]?.fileName;

    if (!fileName || failed) {
        return (
            <div className="w-14 h-14 rounded-md bg-[#E8E5DC] flex items-center justify-center shrink-0">
                <FolderOpen size={20} className="text-[#244C3B]" />
            </div>
        );
    }
    return (
        <img
            src={`${API_BASE}/uploads/${encodeURIComponent(fileName)}`}
            alt=""
            loading="lazy"
            onError={() => setFailed(true)}
            className="w-14 h-14 rounded-md object-cover shrink-0"
        />
    );
}

function RecentProjectsSection({ projects }) {
    const recent = [...projects]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 4);

    return (
        <div className="rounded-md bg-white border border-[#E5E2DA] p-6">
            <p className="text-[11px] font-semibold tracking-wide text-[#777A72] mb-4">
                Recent projects
            </p>

            <ul className="divide-y divide-[#E5E2DA]">
                {recent.map((doc) => {
                    const badge = projectStatusBadge(doc);
                    const budget = doc.budgetMax || doc.budgetMin;
                    const where = [doc.address, doc.city, doc.province].filter(Boolean).join(", ");
                    const posted = new Date(doc.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                    });
                    return (
                        <li key={doc._id} className="flex items-center gap-3.5 py-3.5 first:pt-0 last:pb-0">
                            <ProjectThumb doc={doc} />
                            <div className="min-w-0 flex-1">
                                <p className="text-[14px] font-semibold text-[#303A34] truncate">
                                    {doc.title}
                                </p>
                                <p className="text-[12px] text-[#777A72] truncate mt-0.5">
                                    {where || "Location not set"} · Posted {posted}
                                </p>
                                <p className="text-[12.5px] font-semibold text-[#303A34] mt-1">
                                    {budget ? formatNPR(budget) : "Budget not set"}
                                </p>
                            </div>
                            <span
                                className={`text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${badge.cls}`}
                            >
                                {badge.label}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

function DashboardContent({
    allProjects,
    firstName,
    loading,
    error,
    onAddProject,
    quotations,
    onViewAllQuotations,
}) {
    if (loading) return <DashboardSkeleton />;
    if (error) return <DashboardError onRetry={() => window.location.reload()} />;

    const stats = {
        total: allProjects.length,
        pending: allProjects.filter(isPendingProject).length,
        ongoing: allProjects.filter(isOngoing).length,
        applications: quotations.length,
        awaiting: quotations.filter((q) => q.status === "submitted").length,
        review: allProjects.filter((p) => p.status === "awaiting_customer_approval").length,
    };

    return (
        <div className="p-4 md:p-8 space-y-6 max-w-5xl">
            {/* 1. Welcome message */}
            <WelcomeSection firstName={firstName} stats={stats} />

            {allProjects.length > 0 ? (
                <>
                    {/* 2-5. Total, pending, applications, ongoing */}
                    <OverviewStats stats={stats} onViewApplications={onViewAllQuotations} />

                    {/* 6. Recent projects */}
                    <RecentProjectsSection projects={allProjects} />
                </>
            ) : (
                <EmptyProjectState onAddProject={onAddProject} />
            )}
        </div>
    );
}

// ---------------------------------------------------------------------------
// My Projects: every project, and the review of finished work
// ---------------------------------------------------------------------------

async function sendCompletionReview(projectId, decision, description) {
    const token = localStorage.getItem("token");
    const res = await fetch(`${API_BASE}/projects/${projectId}/completion-review`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ decision, description }),
    });
    if (!res.ok) {
        let message = `Request failed (${res.status})`;
        try {
            message = (await res.json())?.message || message;
        } catch {
            // ignore non-JSON error bodies
        }
        throw new Error(message);
    }
}

function shortDate(value) {
    const d = new Date(value);
    return Number.isNaN(d.getTime())
        ? ""
        : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

async function sendContractorReview(projectId, review) {
    const token = localStorage.getItem("token");
    const res = await fetch(`${API_BASE}/projects/${projectId}/review`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(review),
    });
    if (!res.ok) {
        let message = `Request failed (${res.status})`;
        try {
            message = (await res.json())?.message || message;
        } catch {
            // ignore non-JSON error bodies
        }
        throw new Error(message);
    }
}

const RATING_LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

// Five stars. With `onChange` the customer can pick a rating; without it the stars are display only.
function StarRating({ value, onChange, size = 22 }) {
    const [hover, setHover] = useState(0);
    const shown = onChange ? hover || value : value;

    return (
        <div
            className="flex items-center gap-0.5"
            role={onChange ? "radiogroup" : "img"}
            aria-label={onChange ? "Rating" : `${value} out of 5 stars`}
            onMouseLeave={() => setHover(0)}
        >
            {[1, 2, 3, 4, 5].map((n) => {
                const star = (
                    <Star
                        size={size}
                        aria-hidden="true"
                        className={n <= shown ? "fill-[#D97745] text-[#D97745]" : "text-[#CFCBBE]"}
                    />
                );
                return onChange ? (
                    <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={value === n}
                        aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
                        onMouseEnter={() => setHover(n)}
                        onClick={() => onChange(n)}
                        className="p-0.5 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#244C3B]"
                    >
                        {star}
                    </button>
                ) : (
                    <span key={n}>{star}</span>
                );
            })}
        </div>
    );
}

// Shown on a completed project that has not been reviewed yet.
function RateContractor({ project, company, onRate }) {
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState("");
    const [hireAgain, setHireAgain] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    async function submit() {
        setBusy(true);
        setError(null);
        try {
            await onRate(project._id, { rating, comment: comment.trim(), wouldHireAgain: hireAgain });
        } catch (err) {
            setError(err.message || "Couldn't save your review. Please try again.");
            setBusy(false);
        }
        // On success the list reloads and this form is replaced by the saved review.
    }

    return (
        <div className="mt-4 rounded-md bg-[#F7F5F0] px-4 py-4">
            <p className="text-[13px] font-semibold text-[#303A34]">How was your experience with {company}?</p>
            <p className="text-[12.5px] text-[#777A72] mt-0.5">
                Your review helps other customers choose a contractor.
            </p>

            <div className="mt-3 flex items-center gap-3">
                <StarRating value={rating} onChange={setRating} size={26} />
                {rating > 0 && (
                    <span className="text-[12.5px] font-semibold text-[#303A34]">{RATING_LABELS[rating]}</span>
                )}
            </div>

            <label htmlFor={`review-${project._id}`} className="block text-[12.5px] font-semibold text-[#303A34] mt-4 mb-1.5">
                Tell others about the work <span className="font-normal text-[#777A72]">(optional)</span>
            </label>
            <textarea
                id={`review-${project._id}`}
                rows={3}
                maxLength={1000}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="e.g. On time, tidy work, and clear about the price."
                className="w-full text-[13px] px-3.5 py-2.5 rounded-md border border-[#E5E2DA] bg-white outline-none focus:border-[#244C3B] resize-none"
            />

            <div className="mt-3.5">
                <p className="text-[12.5px] font-semibold text-[#303A34] mb-1.5">Would you hire {company} again?</p>
                <div className="inline-flex rounded-md border border-[#E5E2DA] bg-white p-0.5">
                    {[
                        [true, "Yes"],
                        [false, "No"],
                    ].map(([value, label]) => (
                        <button
                            key={label}
                            type="button"
                            aria-pressed={hireAgain === value}
                            onClick={() => setHireAgain(value)}
                            className={`px-4 py-1.5 rounded text-[12.5px] font-semibold transition-colors ${
                                hireAgain === value ? "bg-[#244C3B] text-white" : "text-[#777A72] hover:text-[#303A34]"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 mt-4">
                <button
                    type="button"
                    onClick={submit}
                    disabled={busy || rating === 0}
                    className="bg-[#244C3B] hover:bg-[#1c3b2d] disabled:opacity-60 text-white font-semibold px-4 py-2 rounded-md text-[12.5px] transition-colors"
                >
                    {busy ? "Submitting..." : "Submit review"}
                </button>
                {rating === 0 && <span className="text-[12px] text-[#777A72]">Choose a star rating first.</span>}
            </div>
            {error && (
                <p role="alert" className="text-[12.5px] text-red-600 mt-2.5">
                    {error}
                </p>
            )}
        </div>
    );
}

function MyProjectCard({ project, onReview, onRate }) {
    const [mode, setMode] = useState(null); // null | "confirm" | "issue"
    const [description, setDescription] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    const badge = projectStatusBadge(project);
    const company = project.contractor?.company || "Your contractor";
    const where = [project.address, project.city, project.province].filter(Boolean).join(", ");
    const budget = project.budgetMax || project.budgetMin;
    const awaiting = project.status === "awaiting_customer_approval";
    const lastIssue = project.revisions?.length ? project.revisions[project.revisions.length - 1] : null;

    async function submit(decision) {
        setBusy(true);
        setError(null);
        try {
            await onReview(project._id, decision, description.trim());
        } catch (err) {
            setError(err.message || "Something went wrong. Please try again.");
            setBusy(false);
        }
        // On success the list reloads and this card is replaced.
    }

    return (
        <div
            className={`rounded-md bg-white border p-5 ${
                awaiting ? "border-[#D97745]" : "border-[#E5E2DA]"
            }`}
        >
            <div className="flex items-start gap-4">
                <ProjectThumb doc={project} />
                <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                        <p className="text-[15px] font-bold text-[#303A34] leading-snug">{project.title}</p>
                        <span
                            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${badge.cls}`}
                        >
                            {badge.label}
                        </span>
                    </div>
                    <p className="text-[12.5px] text-[#777A72] mt-0.5 truncate">
                        {[project.projectType, where].filter(Boolean).join(" · ")}
                    </p>
                    <p className="text-[12.5px] text-[#777A72] mt-0.5 truncate">
                        {[
                            project.contractor?.company ? `Contractor: ${project.contractor.company}` : null,
                            budget ? formatNPR(budget) : null,
                            `Posted ${shortDate(project.createdAt)}`,
                        ]
                            .filter(Boolean)
                            .join(" · ")}
                    </p>
                </div>
            </div>

            {/* Work reported as finished: confirm it, or report an issue */}
            {awaiting && (
                <div className="mt-4 rounded-md bg-[#D97745]/10 px-4 py-3.5">
                    <p className="text-[13px] font-semibold text-[#303A34]">
                        {company} reported that the work is completed.
                    </p>
                    <p className="text-[12.5px] text-[#777A72] mt-0.5">
                        Please check the work. Confirm it if you are happy, or report an issue if something
                        needs fixing.
                    </p>
                    {project.completion?.note && (
                        <p className="mt-2.5 text-[12.5px] text-[#303A34] bg-white rounded-md px-3 py-2 border border-[#E5E2DA]">
                            <span className="font-semibold">Note from the contractor: </span>
                            {project.completion.note}
                        </p>
                    )}

                    {mode === null && (
                        <div className="flex flex-wrap items-center gap-2.5 mt-3.5">
                            <button
                                type="button"
                                onClick={() => setMode("confirm")}
                                className="bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold px-4 py-2 rounded-md text-[12.5px] transition-colors"
                            >
                                Confirm completion
                            </button>
                            <button
                                type="button"
                                onClick={() => setMode("issue")}
                                className="bg-white border border-[#E5E2DA] hover:border-[#CFCBBE] text-[#303A34] font-semibold px-4 py-2 rounded-md text-[12.5px]"
                            >
                                Report an issue
                            </button>
                        </div>
                    )}

                    {mode === "confirm" && (
                        <div className="mt-3.5">
                            <p className="text-[12.5px] text-[#303A34]">
                                Confirm that the work is completed? The project will be marked as completed.
                            </p>
                            <div className="flex flex-wrap items-center gap-2.5 mt-3">
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => submit("confirm")}
                                    className="flex items-center gap-1.5 bg-[#244C3B] hover:bg-[#1c3b2d] disabled:opacity-60 text-white font-semibold px-4 py-2 rounded-md text-[12.5px] transition-colors"
                                >
                                    {busy ? "Confirming..." : "Yes, confirm completion"}
                                </button>
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => setMode(null)}
                                    className="bg-white border border-[#E5E2DA] text-[#303A34] font-semibold px-4 py-2 rounded-md text-[12.5px]"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}

                    {mode === "issue" && (
                        <div className="mt-3.5">
                            <label
                                htmlFor={`issue-${project._id}`}
                                className="block text-[12.5px] font-semibold text-[#303A34] mb-1.5"
                            >
                                What needs to be fixed?
                            </label>
                            <textarea
                                id={`issue-${project._id}`}
                                rows={3}
                                maxLength={500}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="e.g. The paint in the second bedroom is uneven near the window."
                                className="w-full text-[13px] px-3.5 py-2.5 rounded-md border border-[#E5E2DA] bg-white outline-none focus:border-[#244C3B] resize-none"
                            />
                            <p className="text-[11.5px] text-[#777A72] mt-1">
                                The project will be marked &ldquo;Revision required&rdquo; and your contractor
                                will be asked to fix it.
                            </p>
                            <div className="flex flex-wrap items-center gap-2.5 mt-3">
                                <button
                                    type="button"
                                    disabled={busy || description.trim().length < 5}
                                    onClick={() => submit("issue")}
                                    className="bg-[#244C3B] hover:bg-[#1c3b2d] disabled:opacity-60 text-white font-semibold px-4 py-2 rounded-md text-[12.5px] transition-colors"
                                >
                                    {busy ? "Sending..." : "Send report"}
                                </button>
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => setMode(null)}
                                    className="bg-white border border-[#E5E2DA] text-[#303A34] font-semibold px-4 py-2 rounded-md text-[12.5px]"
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

            {project.status === "revision_required" && (
                <p className="mt-4 text-[12.5px] text-[#A4501F] bg-[#D97745]/10 rounded-md px-3.5 py-2.5">
                    You reported an issue{lastIssue?.reason ? `: ${lastIssue.reason}` : "."} {company} has been
                    asked to fix it and mark the work as completed again.
                </p>
            )}

            {project.status === "completed" && (
                <p className="mt-4 text-[12.5px] text-[#244C3B] bg-[#244C3B]/10 rounded-md px-3.5 py-2.5">
                    You confirmed this project as completed
                    {project.completion?.confirmedAt ? ` on ${shortDate(project.completion.confirmedAt)}` : ""}.
                </p>
            )}

            {/* Rate the contractor once the project is completed (one review per project) */}
            {project.status === "completed" &&
                project.contractor?.user &&
                (project.review ? (
                    <div className="mt-3 rounded-md border border-[#E5E2DA] px-4 py-3.5">
                        <p className="text-[12px] font-semibold tracking-wide text-[#777A72] mb-2">Your review</p>
                        <div className="flex items-center gap-2">
                            <StarRating value={project.review.rating} size={16} />
                            <span className="text-[12.5px] font-semibold text-[#303A34]">
                                {RATING_LABELS[project.review.rating]}
                            </span>
                        </div>
                        {project.review.comment && (
                            <p className="text-[13px] text-[#303A34] mt-2 whitespace-pre-line">{project.review.comment}</p>
                        )}
                        <p className="text-[12px] text-[#777A72] mt-2">
                            Would hire {company} again: {project.review.wouldHireAgain ? "Yes" : "No"}
                        </p>
                    </div>
                ) : (
                    <RateContractor project={project} company={company} onRate={onRate} />
                ))}
        </div>
    );
}

function MyProjectsPage({ projects, loading, error, onReview, onRate, onAddProject }) {
    if (loading) return <DashboardSkeleton />;
    if (error) return <DashboardError onRetry={() => window.location.reload()} />;

    // Work waiting for the customer's review comes first, then the newest projects.
    const sorted = [...projects].sort(
        (a, b) =>
            Number(b.status === "awaiting_customer_approval") - Number(a.status === "awaiting_customer_approval") ||
            new Date(b.createdAt) - new Date(a.createdAt)
    );

    return (
        <div className="p-4 md:p-8 space-y-4 max-w-3xl">
            <div>
                <h1 className="cw-display text-[22px] font-bold text-[#303A34]">My projects</h1>
                <p className="text-[#777A72] mt-1 text-[13.5px]">
                    Every project you posted. When a contractor reports the work as finished, you review it here.
                </p>
            </div>

            {sorted.length === 0 ? (
                <EmptyProjectState onAddProject={onAddProject} />
            ) : (
                <div className="space-y-3">
                    {sorted.map((p) => (
                        <MyProjectCard key={p._id} project={p} onReview={onReview} onRate={onRate} />
                    ))}
                </div>
            )}
        </div>
    );
}

export default function CustomerDashboard() {
    const user = useCurrentUser();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [activeTab, setActiveTab] = useState("overview");
    const [refreshKey, setRefreshKey] = useState(0);
    const location = useLocation();
    const { allProjects, loading, error } = useProjects(`${location.pathname}-${refreshKey}`);
    const { greeting, dateLabel } = useGreeting();
    const firstName = capitalize(getFirstName(user));
    const navigate = useNavigate();

    // Quotations sent by contractors (polls every 30s for new ones).
    // After the customer selects one, reload the project and return to Overview,
    // where the contractor card now shows the assigned contractor.
    const {
        quotations,
        loading: quotationsLoading,
        unseenCount,
        markSeen,
        selectContractor,
        reload: reloadQuotations,
    } = useQuotations({
        onSelected: () => {
            setRefreshKey((k) => k + 1);
            setActiveTab("overview");
        },
    });
    const [viewingId, setViewingId] = useState(null);
    const viewing = quotations.find((q) => q._id === viewingId) || null;

    // Once the contractor has confirmed the job, that quotation has done its work:
    // it leaves Contractor Applications (the project now shows as ongoing).
    // `quotations` still holds it, so an old notification can still open it.
    const applications = quotations.filter(
        (q) => !(q.status === "accepted" && q.contractorResponse !== "pending")
    );

    function openQuotation(q) {
        setViewingId(q._id);
        if (!q.seenByCustomer) markSeen(q._id);
        window.scrollTo({ top: 0 });
    }

    // Something new happened (a quotation arrived, or the contractor answered):
    // refresh the project and the quotations so the screen is up to date.
    function handleNewNotification() {
        setRefreshKey((k) => k + 1);
        reloadQuotations();
    }

    // The customer reviews finished work in My Projects.
    async function handleReview(projectId, decision, description) {
        await sendCompletionReview(projectId, decision, description);
        setRefreshKey((k) => k + 1);
    }

    // After the project is completed, the customer rates the contractor.
    async function handleRate(projectId, review) {
        await sendContractorReview(projectId, review);
        setRefreshKey((k) => k + 1);
    }

    function openNotification(n) {
        handleNewNotification();
        if (n.type === "work_completed") {
            setActiveTab("my-projects");
            return;
        }
        const q = n.quotation ? quotations.find((x) => String(x._id) === String(n.quotation)) : null;
        if (q) {
            openQuotation(q);
        } else {
            setActiveTab("overview");
        }
    }

    useEffect(() => {
        const handlePageShow = (event) => {
            if (event.persisted && !localStorage.getItem("token")) {
                window.location.reload();
            }
        };
        window.addEventListener("pageshow", handlePageShow);
        return () => window.removeEventListener("pageshow", handlePageShow);
    }, []);

    // Full-page quotation view replaces the dashboard shell.
    if (viewing) {
        return (
            <QuotationView
                quotation={viewing}
                onBack={() => setViewingId(null)}
                onSelect={selectContractor}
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
                onSelectTab={setActiveTab}
                onNavigate={navigate}
                quotationBadge={unseenCount}
                reviewBadge={allProjects.filter((p) => p.status === "awaiting_customer_approval").length}
            />

            <div className="flex-1 flex flex-col min-w-0">
                <Header
                    onMenuClick={() => setSidebarOpen(true)}
                    greeting={greeting}
                    firstName={firstName}
                    dateLabel={dateLabel}
                    onOpenNotification={openNotification}
                    onNewNotification={handleNewNotification}
                />

                <main className="flex-1 overflow-y-auto">
                    {activeTab === "add-project" ? (
                        <div className="p-4 md:p-8 max-w-5xl">
                            <PostProject
                                embedded
                                onCancel={() => setActiveTab("overview")}
                                onPublish={() => {
                                    setRefreshKey((k) => k + 1); // reload projects
                                    setActiveTab("overview");
                                }}
                            />
                        </div>
                    ) : activeTab === "my-projects" ? (
                        <MyProjectsPage
                            projects={allProjects}
                            loading={loading}
                            error={error}
                            onReview={handleReview}
                            onRate={handleRate}
                            onAddProject={() => setActiveTab("add-project")}
                        />
                    ) : activeTab === "quotations" ? (
                        <QuotationsPage
                            quotations={applications}
                            loading={quotationsLoading}
                            onOpen={openQuotation}
                        />
                    ) : (
                        <DashboardContent
                            allProjects={allProjects}
                            firstName={firstName}
                            loading={loading}
                            error={error}
                            onAddProject={() => setActiveTab("add-project")}
                            quotations={applications}
                            onViewAllQuotations={() => setActiveTab("quotations")}
                        />
                    )}
                    <Outlet />
                </main>
            </div>
        </div>
    );
}