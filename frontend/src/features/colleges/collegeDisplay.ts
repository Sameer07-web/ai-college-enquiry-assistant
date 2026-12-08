const FILLER_WORDS = new Set(['of', 'and', 'for', 'the', 'in', 'at', '&']);

const CATEGORY_LABELS: Record<string, string> = {
  COURSES: 'Courses',
  FEES: 'Fees',
  ADMISSIONS: 'Admissions',
  SCHOLARSHIPS: 'Scholarships',
  HOSTEL: 'Hostel',
  GENERAL: 'General',
};

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

export type KnowledgeExplorerTab = 'all' | 'courses' | 'fees' | 'policies';

/**
 * Generates a two-letter institutional monogram from significant words in a college name.
 */
export function getCollegeInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0 && !FILLER_WORDS.has(word.toLowerCase()));
  const source = words.length > 0 ? words : name.trim().split(/\s+/);
  const first = source[0]?.[0] ?? 'C';
  const second = source[1]?.[0] ?? source[0]?.[1] ?? '';
  return `${first}${second}`.toUpperCase();
}

/**
 * Formats singular/plural item counts without parenthetical "(s)" suffixes.
 */
export function formatCountLabel(count: number, singular: string, plural = `${singular}s`): string {
  return `${String(count)} ${count === 1 ? singular : plural}`;
}

/**
 * Formats an ISO timestamp for public institutional profile displays.
 */
export function formatProfileDate(isoTimestamp: string): string {
  const parsedMs = Date.parse(isoTimestamp);
  if (!Number.isFinite(parsedMs)) {
    return 'Date unavailable';
  }
  return DATE_FORMATTER.format(new Date(parsedMs));
}

/**
 * Converts backend enum document categories into readable labels.
 */
export function formatDocumentCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}

/**
 * Maps a knowledge base category slug to its Explorer tab and optional exact sub-category filter.
 */
export function resolveExplorerFilterForCategory(category: string): {
  tab: KnowledgeExplorerTab;
  exactCategory: string | null;
} {
  if (category === 'COURSES') {
    return { tab: 'courses', exactCategory: null };
  }
  if (category === 'FEES') {
    return { tab: 'fees', exactCategory: null };
  }
  if (
    category === 'ADMISSIONS' ||
    category === 'SCHOLARSHIPS' ||
    category === 'HOSTEL' ||
    category === 'GENERAL'
  ) {
    return { tab: 'policies', exactCategory: category };
  }
  return { tab: 'all', exactCategory: null };
}
