import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import seed from '../../supabase/seed/seed-data.json';
import provenance from '../../supabase/seed/provenance/godzilla-cupu-01459b43/selected-source.json';

const root = new URL('../../', import.meta.url);
const externalTryout = seed.tryouts.find((tryout) => tryout.id === '10000000-0000-4000-8000-000000000005')!;
const allQuestions = seed.tryouts.flatMap((tryout) => tryout.questions);

describe('provenance dan metadata kurasi', () => {
  it('mempertahankan 41 soal original dan 18 soal eksternal dengan label tahun yang benar', () => {
    expect(seed.tryouts).toHaveLength(5);
    expect(seed.tryouts.flatMap((tryout) => tryout.subtests)).toHaveLength(19);
    expect(allQuestions).toHaveLength(59);
    expect(seed.learningResources).toHaveLength(18);
    expect(externalTryout.questions).toHaveLength(18);
    expect(allQuestions.filter((question) => question.sourceCode !== null)).toHaveLength(18);
    expect(seed.tryouts.filter((tryout) => tryout.id !== externalTryout.id).flatMap((tryout) => tryout.questions).every((question) => question.sourceCode === null)).toBe(true);
    expect(externalTryout).toMatchObject({
      sourceType: 'external-practice',
      sourceName: 'GodzillaCupu dan kontributor',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      officialTotalQuestions: 110,
      officialDurationSeconds: 6000,
    });

    const snbt2026 = seed.tryouts.find((tryout) => tryout.id === '10000000-0000-4000-8000-000000000001')!;
    expect(snbt2026).toMatchObject({ officialTotalQuestions: 160, officialDurationSeconds: 11700 });
    expect(snbt2026.subtests.map((subtest) => subtest.name)).toContain('Literasi dalam Bahasa Indonesia');
    expect(snbt2026.questions).toHaveLength(9);
    const snbt2027 = seed.tryouts.find((tryout) => tryout.id === '10000000-0000-4000-8000-000000000004')!;
    expect(snbt2027.subtests.map((subtest) => subtest.name)).toContain('Literasi Ilmu Pengetahuan');
    expect(snbt2027.questions).toHaveLength(14);
  });

  it('mencocokkan setiap adaptasi dengan item snapshot, kunci semantik, pembahasan, dan bobot', () => {
    expect(provenance.questions).toHaveLength(18);
    expect(new Set(provenance.questions.map((item) => item.sourceCode)).size).toBe(18);
    expect(new Set(provenance.questions.map((item) => item.ideaLearnQuestionId)).size).toBe(18);

    for (const entry of provenance.questions) {
      const question = externalTryout.questions.find((item) => item.id === entry.ideaLearnQuestionId);
      expect(question, entry.sourceCode).toBeDefined();
      expect(question?.sourceCode).toBe(entry.sourceCode);
      const source = entry.sourceItem;
      expect(question?.prompt).toBe(source.teks);
      const permutation = question!.options.map((option) => source.pilihan.indexOf(option));
      expect(permutation.every((index) => index >= 0)).toBe(true);
      expect(new Set(permutation).size).toBe(source.pilihan.length);
      expect(question!.options).toHaveLength(source.pilihan.length);
      const sourceCorrectOption = 'skor' in source && source.skor
        ? source.skor.indexOf(Math.max(...source.skor))
        : 'jawaban' in source ? source.jawaban : -1;
      expect(sourceCorrectOption).toBeGreaterThanOrEqual(0);
      expect(question!.options[question!.correctOption]).toBe(source.pilihan[sourceCorrectOption]);
      expect(question!.solutionSteps.join('\n')).toBe(source.pembahasan);
      if ('skor' in source && source.skor) {
        expect(source.skor.filter((score) => score === Math.max(...source.skor))).toHaveLength(1);
        expect(question!.optionScores).toEqual(permutation.map((index) => source.skor![index]));
      }
    }
    expect(externalTryout.questions.map((question) => question.sourceCode)).not.toContain('tiu-001');
    expect(externalTryout.questions.find((question) => question.id.endsWith('0048'))).toMatchObject({
      sourceCode: 'tiu-022',
      correctOption: 2,
    });
  });

  it('menyimpan lisensi dan pemetaan atribusi secara lokal serta pada SQL hasil generate', () => {
    const license = readFileSync(new URL('supabase/seed/provenance/godzilla-cupu-01459b43/LICENSE-CONTENT.md', root), 'utf8');
    const attribution = readFileSync(new URL('ATTRIBUTION.md', root), 'utf8');
    const generatedSql = readFileSync(new URL('supabase/migrations/20261218000300_seed.sql', root), 'utf8');
    expect(license).toContain('Creative Commons Attribution 4.0 International (CC BY 4.0)');
    expect(license).toContain('GodzillaCupu dan kontributor');
    expect(license).toContain('packages/db/seed-data/');
    expect(provenance.source.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(provenance.files).toHaveLength(3);
    expect(provenance.files.every((file) => /^[0-9a-f]{64}$/.test(file.sha256))).toBe(true);
    for (const entry of provenance.questions) expect(attribution).toContain(`\`${entry.sourceCode}\``);
    expect(attribution).toContain('tiu-001');
    expect(attribution).toContain('dikeluarkan');
    expect(generatedSql).toContain('source_code');
    expect(generatedSql).toContain('license_url');
    expect(generatedSql).toContain('tiu-022');
    expect(generatedSql).not.toContain('tiu-001');
    for (const tryout of seed.tryouts) {
      for (const token of tryout.accessTokens) expect(generatedSql).not.toContain(token.token);
    }
  });
});
