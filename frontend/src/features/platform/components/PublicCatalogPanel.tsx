import { useEffect, useState } from 'react';
import {
    approvePublicCollege,
    deactivatePublicCollege,
    getAdminPublicCollegeDetail,
    listPendingPublicColleges,
    updatePublicCollegeVerification,
    type AdminPublicCollegeDetail,
    type PendingPublicCollege,
    type VerificationStatus,
} from '@/features/colleges/publicCatalogApi';

export function PublicCatalogPanel() {
    const [pending, setPending] = useState<PendingPublicCollege[]>([]);
    const [selected, setSelected] = useState<AdminPublicCollegeDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [busySlug, setBusySlug] = useState<string | null>(null);

    const loadPending = async () => {
        setLoading(true);
        setError(null);
        try {
            const items = await listPendingPublicColleges();
            setPending(items);
        } catch {
            setError('Failed to load pending public institutions.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        listPendingPublicColleges()
            .then((items) => {
                if (active) setPending(items);
            })
            .catch(() => {
                if (active) setError('Failed to load pending public institutions.');
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const handleInspect = async (slug: string) => {
        setBusySlug(slug);
        setError(null);
        try {
            const detail = await getAdminPublicCollegeDetail(slug);
            setSelected(detail);
        } catch {
            setError(`Failed to load details for ${slug}.`);
        } finally {
            setBusySlug(null);
        }
    };

    const handleApprove = async (slug: string) => {
        setBusySlug(slug);
        setError(null);
        try {
            await approvePublicCollege(slug);
            setPending((prev) => prev.filter((item) => item.slug !== slug));
            if (selected?.slug === slug) {
                setSelected((prev) => (prev ? { ...prev, status: 'ACTIVE' } : null));
            }
        } catch {
            setError(`Failed to approve ${slug}.`);
        } finally {
            setBusySlug(null);
        }
    };

    const handleDeactivate = async (slug: string) => {
        setBusySlug(slug);
        setError(null);
        try {
            await deactivatePublicCollege(slug);
            if (selected?.slug === slug) {
                setSelected((prev) => (prev ? { ...prev, status: 'INACTIVE' } : null));
            }
        } catch {
            setError(`Failed to deactivate ${slug}.`);
        } finally {
            setBusySlug(null);
        }
    };

    const handleVerificationChange = async (slug: string, status: VerificationStatus) => {
        setBusySlug(slug);
        setError(null);
        try {
            await updatePublicCollegeVerification(slug, status);
            if (selected?.slug === slug) {
                setSelected((prev) => (prev ? { ...prev, verificationStatus: status } : null));
            }
        } catch {
            setError(`Failed to update verification status for ${slug}.`);
        } finally {
            setBusySlug(null);
        }
    };

    return (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-label="Public College Catalog Review">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
                <div>
                    <h2 className="text-base font-semibold text-slate-900">Public College Catalog Queue</h2>
                    <p className="text-xs text-slate-500">Review, verify provenance, and approve public institutions.</p>
                </div>
                <button
                    type="button"
                    onClick={() => void loadPending()}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                    Refresh
                </button>
            </div>

            {error && (
                <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {error}
                </div>
            )}

            {loading ? (
                <p className="mt-4 text-sm text-slate-500">Loading pending public institutions...</p>
            ) : pending.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No pending public institutions in the queue.</p>
            ) : (
                <ul className="mt-4 divide-y divide-slate-100">
                    {pending.map((item) => (
                        <li key={item.slug} className="flex flex-wrap items-center justify-between gap-3 py-3">
                            <div>
                                <p className="text-sm font-medium text-slate-900">{item.name}</p>
                                <p className="text-xs text-slate-500">{item.slug} · {item.status}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={busySlug === item.slug}
                                    onClick={() => void handleInspect(item.slug)}
                                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                    Inspect
                                </button>
                                <button
                                    type="button"
                                    disabled={busySlug === item.slug}
                                    onClick={() => void handleApprove(item.slug)}
                                    className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                                >
                                    Approve
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {selected && (
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{selected.name}</h3>
                        <span className="rounded bg-slate-200 px-2 py-0.5 font-medium">{selected.status}</span>
                    </div>
                    <p className="mt-1">{selected.city ?? '—'}, {selected.state ?? '—'}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                        <label htmlFor="verification-select" className="font-medium">Verification:</label>
                        <select
                            id="verification-select"
                            value={selected.verificationStatus ?? 'NEEDS_REVIEW'}
                            onChange={(e) => void handleVerificationChange(selected.slug, e.target.value as VerificationStatus)}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                            <option value="VERIFIED">VERIFIED</option>
                            <option value="NEEDS_REVIEW">NEEDS_REVIEW</option>
                            <option value="NOT_VERIFIED">NOT_VERIFIED</option>
                            <option value="OUTDATED">OUTDATED</option>
                        </select>
                        <button
                            type="button"
                            onClick={() => void handleDeactivate(selected.slug)}
                            className="ml-auto rounded border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                            Deactivate
                        </button>
                    </div>
                    {selected.sourceUrls.length > 0 && (
                        <ul className="mt-2 list-disc pl-4">
                            {selected.sourceUrls.map((url) => (
                                <li key={url}>
                                    <a href={url} target="_blank" rel="noreferrer" className="text-blue-600 underline">
                                        {url}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </section>
    );
}
