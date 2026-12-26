import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, HardHat, Loader2, AlertCircle, Plus, ImageIcon } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:9005";

class ApiError extends Error {
    constructor(message, status) {
        super(message);
        this.status = status;
    }
}

async function apiFetch(path, options = {}) {
    const token = localStorage.getItem("token");
    const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(options.headers || {}),
        },
    });

    if (res.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/Login";
        throw new ApiError("Unauthorized", 401);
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
    return res.json();
}

// For file uploads. Deliberately doesn't set Content-Type — the
// browser sets it automatically for FormData, including the boundary
// string multer needs to parse the multipart body. Setting it
// manually (like apiFetch does for JSON) would break the upload.
async function apiFetchMultipart(path, formData) {
    const token = localStorage.getItem("token");
    const res = await fetch(`${API_BASE}${path}`, {
        method: "POST",
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
    });

    if (res.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/Login";
        throw new ApiError("Unauthorized", 401);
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
    return res.json();
}

// Same category set used in Signup.jsx and PostProject.jsx, so a
// contractor's trades stay comparable to what customers select.
const TRADE_OPTIONS = ["Painting", "Plumbing", "Electrical", "Carpentry", "Flooring & Tiling"];

const inputClass =
    "cw-body w-full rounded-md border-[1.5px] border-[#E5E2DA] bg-white px-3.5 py-2.5 text-sm text-[#303A34] placeholder:text-[#777A72]/70 focus:outline-none focus:ring-2 focus:ring-[#244C3B]/15 focus:border-[#244C3B] transition-shadow";

function Field({ label, children, hint }) {
    return (
        <div>
            <label className="cw-body block text-sm font-medium text-[#303A34] mb-1.5">
                {label}
            </label>
            {children}
            {hint && <p className="cw-body text-xs text-[#777A72] mt-1.5">{hint}</p>}
        </div>
    );
}

function SectionHeading({ children }) {
    return (
        <div className="mb-6">
            <h2 className="cw-display text-base font-bold tracking-wide text-[#303A34] uppercase">
                {children}
            </h2>
            <span className="block w-8 h-[3px] bg-[#D97745] rounded-full mt-2" />
        </div>
    );
}

export default function EditContractorProfile() {
    const navigate = useNavigate();

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(null);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState(null);
    const [saved, setSaved] = useState(false);

    const [form, setForm] = useState({
        businessName: "",
        serviceCity: "",
        phone: "",
        bio: "",
        yearsExperience: "",
        trades: [],
    });

    const [portfolio, setPortfolio] = useState([]);
    const [addingItem, setAddingItem] = useState(false);
    const [newItem, setNewItem] = useState({ caption: "", trade: "", completedAt: "", photoFile: null });
    const [photoPreviewUrl, setPhotoPreviewUrl] = useState(null);
    const [portfolioError, setPortfolioError] = useState(null);

    useEffect(() => {
        let cancelled = false;

        async function load() {
            setLoading(true);
            setLoadError(null);
            try {
                const storedUser = JSON.parse(localStorage.getItem("user") || "null");
                if (!storedUser?.id) {
                    throw new ApiError("Not logged in", 401);
                }

                // /auth/me only returns {id, firstName, lastName, email,
                // role} (see AuthCheck middleware) — it doesn't carry
                // businessName/trades/bio/portfolio. GET /users/:id
                // returns the full profile, so that's what this page
                // needs, using the id already stored at login.
                const me = await apiFetch(`/users/${storedUser.id}`);
                if (cancelled) return;

                setForm({
                    businessName: me.businessName || "",
                    serviceCity: me.serviceCity || "",
                    phone: me.phone || "",
                    bio: me.bio || "",
                    yearsExperience: me.yearsExperience ?? "",
                    trades: me.trades || [],
                });
                setPortfolio(me.portfolio || []);
            } catch (err) {
                if (!cancelled) setLoadError(err.message || "Couldn't load your profile.");
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        load();
        return () => {
            cancelled = true;
        };
    }, []);

    function update(patch) {
        setForm((f) => ({ ...f, ...patch }));
        setSaved(false);
    }

    function handlePhotoSelect(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        setNewItem((n) => ({ ...n, photoFile: file }));
        if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
        setPhotoPreviewUrl(URL.createObjectURL(file));
    }

    function toggleTrade(trade) {
        setForm((f) => ({
            ...f,
            trades: f.trades.includes(trade)
                ? f.trades.filter((t) => t !== trade)
                : [...f.trades, trade],
        }));
        setSaved(false);
    }

    async function handleSave(e) {
        e.preventDefault();
        setSaving(true);
        setSaveError(null);
        setSaved(false);
        try {
            await apiFetch("/users/me", {
                method: "PATCH",
                body: JSON.stringify({
                    businessName: form.businessName,
                    serviceCity: form.serviceCity,
                    phone: form.phone,
                    bio: form.bio,
                    yearsExperience: form.yearsExperience === "" ? undefined : Number(form.yearsExperience),
                    trades: form.trades,
                }),
            });
            setSaved(true);
        } catch (err) {
            setSaveError(err.message || "Couldn't save your changes. Please try again.");
        } finally {
            setSaving(false);
        }
    }

    async function handleAddPortfolioItem(e) {
        e.preventDefault();
        if (!newItem.caption.trim() || !newItem.trade) {
            setPortfolioError("Add a caption and pick a trade before saving.");
            return;
        }
        setAddingItem(true);
        setPortfolioError(null);
        try {
            const formData = new FormData();
            formData.append("caption", newItem.caption);
            formData.append("trade", newItem.trade);
            if (newItem.completedAt) formData.append("completedAt", newItem.completedAt);
            if (newItem.photoFile) formData.append("photo", newItem.photoFile);

            const updated = await apiFetchMultipart("/users/me/portfolio", formData);
            setPortfolio(updated.portfolio || []);
            setNewItem({ caption: "", trade: "", completedAt: "", photoFile: null });
            if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
            setPhotoPreviewUrl(null);
        } catch (err) {
            setPortfolioError(err.message || "Couldn't add that item. Please try again.");
        } finally {
            setAddingItem(false);
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center">
                <Loader2 size={20} className="animate-spin text-[#777A72]" />
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="min-h-screen bg-[#F7F5F0] flex flex-col items-center justify-center gap-3 text-center px-4">
                <AlertCircle size={20} className="text-red-600" />
                <p className="cw-body text-sm text-[#303A34]">{loadError}</p>
                <button
                    onClick={() => window.location.reload()}
                    className="cw-body text-[13px] font-semibold text-[#244C3B] hover:underline"
                >
                    Try again
                </button>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F7F5F0] py-10 px-4 sm:px-6">
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
                .cw-display { font-family: 'Archivo', sans-serif; }
                .cw-body { font-family: 'Inter', sans-serif; }
            `}</style>

            <div className="max-w-2xl mx-auto">
                <div className="mb-8 flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#244C3B]">
                        <HardHat size={18} className="text-white" strokeWidth={2.5} />
                    </div>
                    <span className="cw-display text-[18px] font-bold tracking-tight text-[#244C3B]">
                        Build<span className="text-[#D97745]">Connect</span>
                    </span>
                </div>

                <h1 className="cw-display text-xl sm:text-2xl font-bold tracking-wide text-[#303A34] mb-8">
                    EDIT YOUR PROFILE
                </h1>

                {/* Basic details */}
                <form
                    onSubmit={handleSave}
                    className="bg-white rounded-md border border-[#E5E2DA] p-6 sm:p-8 mb-6"
                >
                    <SectionHeading>Business details</SectionHeading>
                    <div className="space-y-5">
                        <Field label="Business / trade name">
                            <input
                                className={inputClass}
                                value={form.businessName}
                                onChange={(e) => update({ businessName: e.target.value })}
                                placeholder="e.g. Sharma Builders"
                            />
                        </Field>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <Field label="Service city">
                                <input
                                    className={inputClass}
                                    value={form.serviceCity}
                                    onChange={(e) => update({ serviceCity: e.target.value })}
                                    placeholder="e.g. Kathmandu"
                                />
                            </Field>
                            <Field label="Phone number">
                                <input
                                    type="tel"
                                    className={inputClass}
                                    value={form.phone}
                                    onChange={(e) => update({ phone: e.target.value })}
                                    placeholder="98XXXXXXXX"
                                />
                            </Field>
                        </div>

                        <Field label="Years of experience">
                            <input
                                type="number"
                                min="0"
                                className={inputClass}
                                value={form.yearsExperience}
                                onChange={(e) => update({ yearsExperience: e.target.value })}
                                placeholder="e.g. 5"
                            />
                        </Field>

                        <Field label="Trades you work in">
                            <div className="grid grid-cols-2 gap-2">
                                {TRADE_OPTIONS.map((trade) => {
                                    const active = form.trades.includes(trade);
                                    return (
                                        <button
                                            key={trade}
                                            type="button"
                                            onClick={() => toggleTrade(trade)}
                                            className={[
                                                "cw-body flex items-center gap-2 rounded-md border px-3.5 py-2.5 text-[13px] font-medium text-left transition-colors",
                                                active
                                                    ? "border-[#244C3B] bg-[#244C3B]/10 text-[#244C3B]"
                                                    : "border-[#E5E2DA] bg-white text-[#303A34] hover:border-[#244C3B]",
                                            ].join(" ")}
                                        >
                                            <span
                                                className={[
                                                    "w-4 h-4 rounded flex items-center justify-center border shrink-0",
                                                    active ? "bg-[#244C3B] border-[#244C3B]" : "border-[#CFCBBE]",
                                                ].join(" ")}
                                            >
                                                {active && <Check size={11} className="text-white" />}
                                            </span>
                                            {trade}
                                        </button>
                                    );
                                })}
                            </div>
                        </Field>

                        <Field
                            label="About your business"
                            hint={`${form.bio.length}/600`}
                        >
                            <textarea
                                className={[inputClass, "min-h-[100px] resize-none"].join(" ")}
                                maxLength={600}
                                value={form.bio}
                                onChange={(e) => update({ bio: e.target.value })}
                                placeholder="A short intro customers will see on your profile — what you specialize in, how long you've been working, anything that sets you apart."
                            />
                        </Field>
                    </div>

                    {saveError && (
                        <div
                            role="alert"
                            className="cw-body mt-6 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700"
                        >
                            {saveError}
                        </div>
                    )}
                    {saved && (
                        <div className="cw-body mt-6 rounded-md border border-[#244C3B]/20 bg-[#244C3B]/10 px-3.5 py-2.5 text-[13px] text-[#244C3B]">
                            Saved.
                        </div>
                    )}

                    <div className="flex items-center justify-end gap-3 mt-8 pt-6 border-t border-[#E5E2DA]">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="cw-body text-sm font-semibold text-[#777A72] hover:text-[#303A34] px-4 py-2.5 transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="cw-body inline-flex items-center gap-2 rounded-md bg-[#244C3B] hover:bg-[#1c3b2d] text-white font-semibold px-6 py-2.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {saving ? "Saving..." : "Save changes"}
                        </button>
                    </div>
                </form>

                {/* Portfolio */}
                <div className="bg-white rounded-md border border-[#E5E2DA] p-6 sm:p-8">
                    <SectionHeading>Past work</SectionHeading>

                    <p className="cw-body text-[12.5px] text-[#777A72] mb-5">
                        Add a real photo of the finished work — this is what customers actually trust, more than a caption alone.
                    </p>

                    {portfolio.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
                            {portfolio.map((item, i) => (
                                <div
                                    key={i}
                                    className="rounded-md border border-[#E5E2DA] bg-[#F7F5F0] p-3 flex flex-col gap-2"
                                >
                                    <div className="aspect-square rounded-md bg-[#E8E5DC] flex items-center justify-center overflow-hidden">
                                        {item.photo?.fileName ? (
                                            <img
                                                src={`${API_BASE}/uploads/${item.photo.fileName}`}
                                                alt={item.caption || "Completed work"}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <ImageIcon size={18} className="text-[#777A72]" />
                                        )}
                                    </div>
                                    {item.trade && (
                                        <p className="cw-body text-[10.5px] font-semibold text-[#A4501F] uppercase tracking-wide">
                                            {item.trade}
                                        </p>
                                    )}
                                    <p className="cw-body text-[12px] text-[#303A34]">{item.caption}</p>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="rounded-md border border-dashed border-[#CFCBBE] bg-[#F7F5F0] p-5 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Field label="Trade">
                                <select
                                    className={inputClass}
                                    value={newItem.trade}
                                    onChange={(e) => setNewItem((n) => ({ ...n, trade: e.target.value }))}
                                >
                                    <option value="" className="bg-white">Select a trade</option>
                                    {TRADE_OPTIONS.map((t) => (
                                        <option key={t} className="bg-white">{t}</option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="Completed on (optional)">
                                <input
                                    type="date"
                                    className={inputClass}
                                    value={newItem.completedAt}
                                    onChange={(e) => setNewItem((n) => ({ ...n, completedAt: e.target.value }))}
                                />
                            </Field>
                        </div>
                        <Field label="Caption">
                            <input
                                className={inputClass}
                                value={newItem.caption}
                                onChange={(e) => setNewItem((n) => ({ ...n, caption: e.target.value }))}
                                placeholder="e.g. Repainted a 2-bedroom apartment in Baneshwor"
                            />
                        </Field>

                        <Field label="Photo (JPEG, PNG, or WEBP, under 5MB)">
                            <div className="flex items-center gap-3">
                                {photoPreviewUrl && (
                                    <img
                                        src={photoPreviewUrl}
                                        alt="Preview"
                                        className="w-14 h-14 rounded-md object-cover border border-[#E5E2DA] shrink-0"
                                    />
                                )}
                                <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handlePhotoSelect}
                                    className="cw-body text-[12.5px] text-[#777A72] file:mr-3 file:py-2 file:px-3 file:rounded-md file:border-0 file:text-[12.5px] file:font-semibold file:bg-[#244C3B]/10 file:text-[#244C3B] hover:file:bg-[#244C3B]/20"
                                />
                            </div>
                        </Field>

                        {portfolioError && (
                            <p className="cw-body text-xs text-red-600">{portfolioError}</p>
                        )}

                        <button
                            type="button"
                            onClick={handleAddPortfolioItem}
                            disabled={addingItem}
                            className="cw-body inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#244C3B] hover:underline disabled:opacity-60"
                        >
                            <Plus size={14} />
                            {addingItem ? "Adding..." : "Add to portfolio"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}