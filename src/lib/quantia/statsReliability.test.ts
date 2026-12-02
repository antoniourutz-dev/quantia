import { describe, expect, it } from 'vitest';
import { buildCurriculumCandidates, getCurriculumAliasCandidates } from './curriculumRegistry';

describe('stats & curriculum alias reliability', () => {
  it('resolves gv_adm_c1_2026 and gv-administrativo-c1-2026 mutually as curriculum candidates', () => {
    const fromSlug = buildCurriculumCandidates('gv-administrativo-c1-2026');
    const fromKey = buildCurriculumCandidates('gv_adm_c1_2026');

    expect(fromSlug).toContain('gv_adm_c1_2026');
    expect(fromSlug).toContain('gv-adm-c1-2026');
    expect(fromKey).toContain('gv-administrativo-c1-2026');
    expect(fromKey).toContain('gv_administrativo_c1_2026');
    expect(getCurriculumAliasCandidates('gv-administrativo-c1-2026')).toContain('gv_adm_c1_2026');
  });
});
