import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    approvePublicCollege,
    comparePublicCatalog,
    deactivatePublicCollege,
    getPublicCatalogDetail,
    listPendingPublicColleges,
    listPublicCatalog,
    updatePublicCollegeVerification,
} from '@/features/colleges/publicCatalogApi';
import { httpClient } from '@/services/api/httpClient';

describe('publicCatalogApi', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it('lists public catalog colleges with filters', async () => {
        const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValueOnce({
            data: { data: [{ slug: 'iit-madras', name: 'IIT Madras' }], success: true },
        });

        const result = await listPublicCatalog({ q: 'Madras', state: 'Tamil Nadu', degree: 'B.Tech' });
        expect(getSpy).toHaveBeenCalledWith(
            '/public/colleges?q=Madras&state=Tamil+Nadu&degree=B.Tech'
        );
        expect(result).toHaveLength(1);
        expect(result[0]?.slug).toBe('iit-madras');
    });

    it('fetches public college detail and compare by slug', async () => {
        const getSpy = vi.spyOn(httpClient, 'get')
            .mockResolvedValueOnce({
                data: { data: { slug: 'iit-madras', name: 'IIT Madras', courses: [], sources: [] }, success: true },
            })
            .mockResolvedValueOnce({
                data: { data: [{ slug: 'iit-madras' }, { slug: 'iit-bombay' }], success: true },
            });

        const detail = await getPublicCatalogDetail('iit-madras');
        expect(getSpy).toHaveBeenCalledWith('/public/colleges/iit-madras');
        expect(detail.slug).toBe('iit-madras');

        const compared = await comparePublicCatalog(['iit-madras', 'iit-bombay']);
        expect(getSpy).toHaveBeenCalledWith('/public/colleges/compare?slugs=iit-madras&slugs=iit-bombay');
        expect(compared).toHaveLength(2);
    });

    it('calls Platform Admin approval, deactivation, and verification endpoints', async () => {
        vi.spyOn(httpClient, 'get').mockResolvedValueOnce({
            data: { data: [{ slug: 'iit-hyderabad', status: 'PENDING_REVIEW' }], success: true },
        });
        const pending = await listPendingPublicColleges();
        expect(pending).toHaveLength(1);

        vi.spyOn(httpClient, 'post')
            .mockResolvedValueOnce({
                data: { data: { slug: 'iit-hyderabad', status: 'ACTIVE' }, success: true },
            })
            .mockResolvedValueOnce({
                data: { data: { slug: 'iit-hyderabad', status: 'INACTIVE' }, success: true },
            });

        const approved = await approvePublicCollege('iit-hyderabad');
        expect(approved.status).toBe('ACTIVE');

        vi.spyOn(httpClient, 'patch').mockResolvedValueOnce({
            data: { data: 'VERIFIED', success: true },
        });
        const verified = await updatePublicCollegeVerification('iit-hyderabad', 'VERIFIED');
        expect(verified).toBe('VERIFIED');

        const deactivated = await deactivatePublicCollege('iit-hyderabad');
        expect(deactivated.status).toBe('INACTIVE');
    });
});
