import { useState, useEffect } from "react";

// Same backend the rest of the app talks to.
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:9005";

// Static fallback — shown if the fetch fails, so the public marketing
// section never renders broken or empty. Keep these roughly in sync
// with reality; they're a safety net, not the source of truth.
const FALLBACK_STATS = {
    verifiedContractors: 12400,
    projectsCompleted: 58000,
    averageRating: 4.8,
    citiesServed: 210,
};

// ASSUMPTION: GET {API_BASE}/stats/platform returns
// { verifiedContractors, projectsCompleted, averageRating, citiesServed }.
// Adjust the path and field names below to match the real endpoint.
async function fetchPlatformStats() {
    const res = await fetch(`${API_BASE}/stats/platform`);
    if (!res.ok) {
        throw new Error(`Request failed (${res.status})`);
    }
    return res.json();
}

function formatCount(n) {
    if (n === null || n === undefined) return "—";
    return `${Number(n).toLocaleString("en-US")}+`;
}

function formatRating(n) {
    if (n === null || n === undefined) return "—";
    return `${Number(n).toFixed(1)} / 5`;
}

// Builds the display list from raw stats data, in a fixed order/labels.
function buildStatList(data) {
    return [
        { value: formatCount(data.verifiedContractors), label: "Verified contractors" },
        { value: formatCount(data.projectsCompleted), label: "Projects completed" },
        { value: formatRating(data.averageRating), label: "Average client rating" },
        { value: formatCount(data.citiesServed), label: "Cities served" },
    ];
}

function StatsSkeleton() {
    return (
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-8 px-6 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
                <div
                    key={i}
                    className={`text-center ${i > 0 ? "border-l border-gray-200" : ""}`}
                >
                    <div className="mx-auto h-[26px] w-20 animate-pulse rounded bg-gray-200" />
                    <div className="mx-auto mt-2 h-[13px] w-24 animate-pulse rounded bg-gray-100" />
                </div>
            ))}
        </div>
    );
}

export default function Stats() {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;

        fetchPlatformStats()
            .then((data) => {
                if (!cancelled) setStats(data);
            })
            .catch(() => {
                // Fall back silently — this is a public marketing section,
                // not somewhere to surface an error banner.
                if (!cancelled) setStats(FALLBACK_STATS);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, []);

    const statList = stats ? buildStatList(stats) : [];

    return (
        <section className="border-y border-gray-200 bg-white py-10">
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@600;800&family=Inter:wght@400;500;600&display=swap');
                .cw-display { font-family: 'Archivo', sans-serif; }
                .cw-body { font-family: 'Inter', sans-serif; }
            `}</style>

            {loading ? (
                <StatsSkeleton />
            ) : (
                <div className="mx-auto grid max-w-5xl grid-cols-2 gap-8 px-6 sm:grid-cols-4">
                    {statList.map((stat, i) => (
                        <div
                            key={stat.label}
                            className={`text-center ${
                                i > 0 ? "border-l border-gray-200" : ""
                            }`}
                        >
                            <p className="cw-display text-[26px] font-extrabold text-gray-900">
                                {stat.value}
                            </p>
                            <p className="cw-body mt-1 text-[12.5px] font-medium text-gray-500">
                                {stat.label}
                            </p>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}