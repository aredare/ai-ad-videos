// Checks an ad brief before any prompt is written, so a missing or
// misspelled field shows up as a clear message instead of a gap in a prompt.
import { readFileSync } from 'node:fs';

// Text fields a template may use as {placeholders}.
export const TEXT_FIELDS = [
  'business.name',
  'business.kind',
  'product',
  'product_visual',
  'offer',
  'audience',
  'call_to_action',
  'look',
];

export const MIN_LENGTH_SECONDS = 15;
export const MAX_LENGTH_SECONDS = 30;

const TOP_LEVEL_FIELDS = [
  'invented',
  'business',
  'template',
  'product',
  'product_visual',
  'offer',
  'audience',
  'call_to_action',
  'look',
  'length_seconds',
];
const BUSINESS_FIELDS = ['name', 'kind', 'website'];

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

// Returns a list of problems. An empty list means the brief is ready.
export function validateBrief(brief, templateIds) {
  if (!isObject(brief)) return ['The brief must be a JSON object.'];

  const problems = [];
  const business = isObject(brief.business) ? brief.business : {};
  if (!isObject(brief.business)) problems.push('"business" must be an object with "name" and "kind".');

  for (const key of Object.keys(brief)) {
    if (!TOP_LEVEL_FIELDS.includes(key)) problems.push(`"${key}" is not a brief field.`);
  }
  for (const key of Object.keys(business)) {
    if (!BUSINESS_FIELDS.includes(key)) problems.push(`"business.${key}" is not a brief field.`);
  }

  for (const field of TEXT_FIELDS) {
    const value = field.startsWith('business.') ? business[field.slice('business.'.length)] : brief[field];
    if (!hasText(value)) problems.push(`"${field}" needs some text.`);
  }
  if ('website' in business && !hasText(business.website)) {
    problems.push('"business.website" needs some text, or leave it out.');
  }
  if ('invented' in brief && typeof brief.invented !== 'boolean') {
    problems.push('"invented" must be true or false.');
  }

  if (!templateIds.includes(brief.template)) {
    problems.push(`"template" is "${brief.template}". Use one of: ${templateIds.join(', ')}.`);
  }

  const length = brief.length_seconds;
  if (!Number.isInteger(length) || length < MIN_LENGTH_SECONDS || length > MAX_LENGTH_SECONDS) {
    problems.push(`"length_seconds" must be a whole number from ${MIN_LENGTH_SECONDS} to ${MAX_LENGTH_SECONDS}.`);
  }

  return problems;
}

// Reads and checks a brief file. Throws one error that lists every problem.
export function readBrief(file, templateIds) {
  let brief;
  try {
    brief = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${file}: could not read the brief as JSON. ${error.message}`);
  }
  const problems = validateBrief(brief, templateIds);
  if (problems.length > 0) {
    throw new Error(`${file} has ${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  }
  return brief;
}
