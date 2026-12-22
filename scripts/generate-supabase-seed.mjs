import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const seedUrl = new URL('../supabase/seed/seed-data.json', import.meta.url);
const outputUrl = new URL('../supabase/migrations/20261218000300_seed.sql', import.meta.url);
const seed = JSON.parse(await readFile(seedUrl, 'utf8'));
const provenanceUrl = new URL('../supabase/seed/provenance/godzilla-cupu-01459b43/selected-source.json', import.meta.url);
const provenance = JSON.parse(await readFile(provenanceUrl, 'utf8'));
const provenanceTryoutId = '10000000-0000-4000-8000-000000000005';
const provenanceByQuestionId = new Map(provenance.questions.map((item) => [item.ideaLearnQuestionId, item]));
const usedProvenanceIds = new Set();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const tracks = new Set(['cpns', 'kedinasan', 'snbt']);
const sourceTypes = new Set(['original', 'official', 'external-practice', 'guide']);

function assert(condition, message) {
  if (!condition) throw new Error(`Seed tidak valid: ${message}`);
}
function sqlString(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}
function sqlValue(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return String(value);
  return sqlString(value);
}
function jsonValue(value) {
  return value === null || value === undefined ? 'null' : `${sqlString(JSON.stringify(value))}::jsonb`;
}
function assertUuid(value, label) {
  assert(uuidPattern.test(value), `${label} harus berupa UUID`);
}
function assertUrl(value, label, nullable = false) {
  if (nullable && (value === null || value === undefined)) return;
  assert(typeof value === 'string' && value.startsWith('https://'), `${label} harus berupa URL HTTPS`);
}

assert(Array.isArray(seed.tryouts) && seed.tryouts.length > 0, 'minimal satu tryout diperlukan');
assert(Array.isArray(seed.learningResources), 'learningResources harus berupa array');
const tryoutIds = new Set();
const subtestIds = new Set();
const questionIds = new Set();
const tokenIds = new Set();
const tokenValues = new Set();
const resourceIds = new Set();
const resourcePositions = new Set();

for (const tryout of seed.tryouts) {
  assertUuid(tryout.id, 'ID tryout');
  assert(!tryoutIds.has(tryout.id), `ID tryout duplikat: ${tryout.id}`);
  tryoutIds.add(tryout.id);
  assert(tracks.has(tryout.track), `track tidak valid: ${tryout.id}`);
  assert(Number.isInteger(tryout.frameworkYear), `tahun tidak valid: ${tryout.id}`);
  assert(sourceTypes.has(tryout.sourceType), `sourceType tidak valid: ${tryout.id}`);
  if (tryout.id === provenanceTryoutId) {
    assert(tryout.sourceType === 'external-practice', 'paket provenance harus berlabel eksternal');
    assert(tryout.sourceName === provenance.source.attribution, `atribusi tidak sesuai: ${tryout.id}`);
    assert(tryout.licenseUrl === provenance.source.licenseUrl, `URL lisensi tidak sesuai: ${tryout.id}`);
  }
  assertUrl(tryout.sourceUrl, `sourceUrl ${tryout.id}`, true);
  assert(typeof tryout.licenseNote === 'string' && tryout.licenseNote.trim().length > 10, `licenseNote kosong: ${tryout.id}`);
  assertUrl(tryout.licenseUrl, `licenseUrl ${tryout.id}`, true);
  assertUrl(tryout.referenceUrl, `referenceUrl ${tryout.id}`, true);
  assert(Array.isArray(tryout.accessTokens) && tryout.accessTokens.length > 0, `token kosong: ${tryout.id}`);
  assert(Array.isArray(tryout.subtests) && tryout.subtests.length > 0, `subtes kosong: ${tryout.id}`);
  assert(Array.isArray(tryout.questions) && tryout.questions.length > 0, `soal kosong: ${tryout.id}`);

  const localSubtests = new Set();
  const localPositions = new Set();
  for (const subtest of tryout.subtests) {
    assertUuid(subtest.id, `ID subtes ${subtest.name}`);
    assert(!subtestIds.has(subtest.id), `ID subtes duplikat: ${subtest.id}`);
    subtestIds.add(subtest.id);
    localSubtests.add(subtest.id);
    assert(!localPositions.has(subtest.position), `posisi subtes duplikat: ${tryout.id}/${subtest.position}`);
    localPositions.add(subtest.position);
    assert(Number.isInteger(subtest.position) && subtest.position > 0, `posisi subtes tidak valid: ${subtest.id}`);
    assert(subtest.durationSeconds >= 60 && subtest.durationSeconds <= 21600, `durasi ${subtest.name} di luar rentang`);
    assert(subtest.officialQuestionCount === null || (Number.isInteger(subtest.officialQuestionCount) && subtest.officialQuestionCount > 0), `jumlah soal resmi tidak valid: ${subtest.id}`);
    assert(['binary', 'weighted'].includes(subtest.scoringMode), `scoringMode tidak valid: ${subtest.id}`);
    assert(Number.isInteger(subtest.pointsPerQuestion) && subtest.pointsPerQuestion > 0 && subtest.pointsPerQuestion <= 5, `pointsPerQuestion tidak valid: ${subtest.id}`);
  }
  for (const token of tryout.accessTokens) {
    assertUuid(token.id, 'ID token');
    assert(!tokenIds.has(token.id), `ID token duplikat: ${token.id}`);
    tokenIds.add(token.id);
    assert(/^[A-Za-z0-9-]{8,128}$/.test(token.token), 'format token tidak valid');
    assert(!tokenValues.has(token.token), 'token mentah duplikat');
    tokenValues.add(token.token);
    assert(Number.isInteger(token.maxUses) && token.maxUses > 0, 'maxUses tidak valid');
    assert(!Number.isNaN(Date.parse(token.expiresAt)), 'expiresAt tidak valid');
  }

  const localQuestions = new Set();
  const promptKeys = new Set();
  const positionKeys = new Set();
  for (const question of tryout.questions) {
    assertUuid(question.id, `ID soal ${question.position}`);
    assert(!questionIds.has(question.id), `ID soal duplikat: ${question.id}`);
    questionIds.add(question.id);
    assert(localSubtests.has(question.subtestId), `subtes tidak ditemukan untuk soal ${question.id}`);
    assert(!localQuestions.has(question.id), `soal duplikat dalam tryout: ${question.id}`);
    localQuestions.add(question.id);
    assert(question.prompt.trim().length >= 10, `prompt terlalu pendek: ${question.id}`);
    assert(Number.isInteger(question.position) && question.position > 0, `posisi soal tidak valid: ${question.id}`);
    assert(['Mudah', 'Sedang', 'Sulit'].includes(question.difficulty), `kesulitan tidak valid: ${question.id}`);
    assert(typeof question.isActive === 'boolean', `isActive tidak valid: ${question.id}`);
    assert(Object.hasOwn(question, 'sourceCode') && (question.sourceCode === null || typeof question.sourceCode === 'string'), `sourceCode tidak valid: ${question.id}`);
    assert(Array.isArray(question.options) && question.options.length >= 2 && question.options.length <= 6, `jumlah opsi tidak valid: ${question.id}`);
    const normalizedOptions = question.options.map((option) => option.trim().toLowerCase());
    assert(new Set(normalizedOptions).size === normalizedOptions.length, `opsi duplikat: ${question.id}`);
    assert(Number.isInteger(question.correctOption) && question.correctOption >= 0 && question.correctOption < question.options.length, `kunci di luar rentang: ${question.id}`);
    assert(Array.isArray(question.solutionSteps) && question.solutionSteps.length > 0, `pembahasan kosong: ${question.id}`);
    const subtest = tryout.subtests.find((item) => item.id === question.subtestId);
    if (subtest.scoringMode === 'weighted') {
      assert(Array.isArray(question.optionScores) && question.optionScores.length === question.options.length, `optionScores tidak lengkap: ${question.id}`);
      assert(question.optionScores.every((score) => Number.isInteger(score) && score >= 0 && score <= subtest.pointsPerQuestion), `bobot opsi tidak valid: ${question.id}`);
      assert(question.optionScores[question.correctOption] === subtest.pointsPerQuestion, `kunci weighted bukan nilai maksimum: ${question.id}`);
      assert(question.optionScores.filter((score) => score === subtest.pointsPerQuestion).length === 1, `nilai maksimum weighted harus unik: ${question.id}`);
    } else {
      assert(question.optionScores === null, `optionScores binary harus null: ${question.id}`);
    }

    if (tryout.id === provenanceTryoutId) {
      const provenanceItem = provenanceByQuestionId.get(question.id);
      assert(provenanceItem, `soal tidak ada dalam snapshot provenance: ${question.id}`);
      assert(!usedProvenanceIds.has(question.id), `soal provenance diimpor ganda: ${question.id}`);
      usedProvenanceIds.add(question.id);
      assert(question.sourceCode === provenanceItem.sourceCode, `sourceCode tidak sesuai snapshot: ${question.id}`);
      const source = provenanceItem.sourceItem;
      assert(question.prompt === source.teks, `prompt menyimpang dari snapshot: ${question.sourceCode}`);
      const permutation = question.options.map((option) => source.pilihan.indexOf(option));
      assert(permutation.every((index) => index >= 0) && new Set(permutation).size === source.pilihan.length && question.options.length === source.pilihan.length, `opsi menyimpang dari snapshot: ${question.sourceCode}`);
      const sourceScores = Array.isArray(source.skor) ? source.skor : null;
      const sourceCorrectOption = sourceScores ? sourceScores.indexOf(Math.max(...sourceScores)) : source.jawaban;
      assert(Number.isInteger(sourceCorrectOption) && sourceCorrectOption >= 0, `kunci sumber tidak valid: ${question.sourceCode}`);
      assert(question.options[question.correctOption] === source.pilihan[sourceCorrectOption], `kunci semantik menyimpang: ${question.sourceCode}`);
      assert(question.solutionSteps.join('\n') === source.pembahasan, `pembahasan menyimpang dari snapshot: ${question.sourceCode}`);
      if (sourceScores) {
        assert(sourceScores.filter((score) => score === Math.max(...sourceScores)).length === 1, `maksimum sumber tidak unik: ${question.sourceCode}`);
        assert(JSON.stringify(question.optionScores) === JSON.stringify(permutation.map((index) => sourceScores[index])), `bobot tidak mengikuti rotasi: ${question.sourceCode}`);
      }
    } else {
      assert(question.sourceCode === null, `sourceCode hanya boleh pada paket provenance: ${question.id}`);
    }
    const promptKey = `${question.subtestId}:${question.prompt.trim().toLowerCase()}`;
    const positionKey = `${question.subtestId}:${question.position}`;
    assert(!promptKeys.has(promptKey), `prompt duplikat: ${question.id}`);
    assert(!positionKeys.has(positionKey), `posisi duplikat: ${question.id}`);
    promptKeys.add(promptKey);
    positionKeys.add(positionKey);
  }
}

assert(usedProvenanceIds.size === provenance.questions.length, `kurasi provenance harus memuat ${provenance.questions.length} item unik`);
for (const item of provenance.questions) assert(usedProvenanceIds.has(item.ideaLearnQuestionId), `item snapshot belum diimpor: ${item.sourceCode}`);

for (const resource of seed.learningResources) {
  assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(resource.id), `ID materi tidak valid: ${resource.id}`);
  assert(!resourceIds.has(resource.id), `ID materi duplikat: ${resource.id}`);
  resourceIds.add(resource.id);
  assert(tracks.has(resource.track), `track materi tidak valid: ${resource.id}`);
  assert(sourceTypes.has(resource.resourceType), `tipe materi tidak valid: ${resource.id}`);
  assertUrl(resource.sourceUrl, `URL materi ${resource.id}`);
  assert(Object.hasOwn(resource, 'licenseUrl'), `licenseUrl materi belum dideklarasikan: ${resource.id}`);
  assertUrl(resource.licenseUrl, `URL lisensi materi ${resource.id}`, true);
  assert(resource.licenseNote.trim().length > 10, `catatan lisensi kosong: ${resource.id}`);
  if (resource.id.startsWith('cpns-cc-by-')) assert(resource.licenseUrl === provenance.source.licenseUrl && resource.sourceName === provenance.source.attribution, `atribusi materi tidak sesuai: ${resource.id}`);
  assert(Number.isInteger(resource.estimatedMinutes) && resource.estimatedMinutes > 0, `estimasi materi tidak valid: ${resource.id}`);
  const positionKey = `${resource.track}:${resource.position}`;
  assert(!resourcePositions.has(positionKey), `posisi materi duplikat: ${positionKey}`);
  resourcePositions.add(positionKey);
}

const lines = [
  '-- Generated by scripts/generate-supabase-seed.mjs. Do not edit manually.',
  '-- Provenance, atribusi, dan lisensi dicatat per tryout; 18 item eksternal divalidasi terhadap snapshot lokal.',
  '-- Raw token tidak ditulis ke migration. Rotate token sebelum production.',
  'begin;',
  '',
  'insert into public.tryouts (',
  '  id, title, description, track, framework_year, source_type, source_name, source_url,',
  '  license_note, license_url, reference_name, reference_url, official_total_questions, official_duration_seconds, is_published',
  ') values',
];
seed.tryouts.forEach((tryout, index) => {
  lines.push(`  (${[tryout.id, tryout.title, tryout.description, tryout.track, tryout.frameworkYear, tryout.sourceType, tryout.sourceName, tryout.sourceUrl, tryout.licenseNote, tryout.licenseUrl, tryout.referenceName, tryout.referenceUrl, tryout.officialTotalQuestions, tryout.officialDurationSeconds, tryout.isPublished].map(sqlValue).join(', ')})${index === seed.tryouts.length - 1 ? '' : ','}`);
});
lines.push('on conflict (id) do nothing;', '', 'insert into public.subtests (', '  id, tryout_id, name, duration_seconds, position, scoring_mode, points_per_question, official_question_count', ') values');
const allSubtests = seed.tryouts.flatMap((tryout) => tryout.subtests.map((subtest) => ({ tryout, subtest })));
allSubtests.forEach(({ tryout, subtest }, index) => {
  lines.push(`  (${[subtest.id, tryout.id, subtest.name, subtest.durationSeconds, subtest.position, subtest.scoringMode, subtest.pointsPerQuestion, subtest.officialQuestionCount].map(sqlValue).join(', ')})${index === allSubtests.length - 1 ? '' : ','}`);
});
lines.push('on conflict (id) do nothing;', '', 'insert into public.access_tokens (id, tryout_id, token_hash, expires_at, max_uses, used_count, is_active) values');
const allTokens = seed.tryouts.flatMap((tryout) => tryout.accessTokens.map((token) => ({ tryout, token })));
allTokens.forEach(({ tryout, token }, index) => {
  const hash = createHash('sha256').update(token.token, 'utf8').digest('hex');
  lines.push(`  (${[token.id, tryout.id, hash, token.expiresAt, token.maxUses, 0, true].map(sqlValue).join(', ')})${index === allTokens.length - 1 ? '' : ','}`);
});
lines.push('on conflict (id) do nothing;', '', 'insert into public.questions (', '  id, subtest_id, source_code, prompt, options, correct_option, option_scores, difficulty, solution_steps, tip, position, is_active', ') values');
const allQuestions = seed.tryouts.flatMap((tryout) => tryout.questions);
allQuestions.forEach((question, index) => {
  const values = [question.id, question.subtestId, question.sourceCode, question.prompt].map(sqlValue);
  values.push(jsonValue(question.options), String(question.correctOption), jsonValue(question.optionScores), sqlString(question.difficulty), jsonValue(question.solutionSteps), sqlValue(question.tip), String(question.position), sqlValue(question.isActive));
  lines.push(`  (${values.join(', ')})${index === allQuestions.length - 1 ? '' : ','}`);
});
lines.push('on conflict (id) do nothing;', '', 'insert into public.learning_resources (', '  id, track, subtest_key, subtest_name, title, description, resource_type, framework_year,', '  source_name, source_url, license_note, license_url, estimated_minutes, position, is_active', ') values');
seed.learningResources.forEach((resource, index) => {
  lines.push(`  (${[resource.id, resource.track, resource.subtestKey, resource.subtestName, resource.title, resource.description, resource.resourceType, resource.frameworkYear, resource.sourceName, resource.sourceUrl, resource.licenseNote, resource.licenseUrl, resource.estimatedMinutes, resource.position, resource.isActive].map(sqlValue).join(', ')})${index === seed.learningResources.length - 1 ? '' : ','}`);
});
lines.push('on conflict (id) do nothing;', '', 'commit;', '');

await writeFile(outputUrl, lines.join('\n'), 'utf8');
console.log(`Seed SQL dibuat: ${seed.tryouts.length} tryout, ${allSubtests.length} subtes, ${allQuestions.length} soal, ${seed.learningResources.length} materi. Raw token tidak ditulis ke migration.`);
