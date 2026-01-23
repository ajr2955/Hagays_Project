/**
 * Event Title Parser Utility
 * Extracts patient names from Google Calendar event titles
 */

const DELIMITERS = ['-', ':', '|'];
const KNOWN_PREFIXES = ['Couples Therapy', 'Individual Therapy', 'Coaching', 'Session'];
const TRAILING_CONTEXT_PATTERN = /\s*\([^)]*\)\s*$/;

/**
 * Normalizes a string by trimming whitespace and collapsing multiple spaces
 */
function normalize(str: string): string {
  return str.trim().replace(/\s+/g, ' ');
}

/**
 * Removes trailing context like (Zoom), (in-person), etc.
 */
function removeTrailingContext(str: string): string {
  return str.replace(TRAILING_CONTEXT_PATTERN, '');
}

/**
 * Tries to split the title by known delimiters and return the right-hand side
 * Returns null if no delimiter found
 */
function tryDelimiterSplit(title: string): string | null {
  for (const delimiter of DELIMITERS) {
    const parts = title.split(delimiter);
    if (parts.length >= 2) {
      // Take the right-hand side (everything after the first delimiter)
      const rightSide = parts.slice(1).join(delimiter);
      return rightSide;
    }
  }
  return null;
}

/**
 * Tries to remove known prefixes from the title
 * Returns null if no prefix found
 */
function tryRemovePrefix(title: string): string | null {
  const lowerTitle = title.toLowerCase();

  for (const prefix of KNOWN_PREFIXES) {
    const lowerPrefix = prefix.toLowerCase();
    if (lowerTitle.startsWith(lowerPrefix)) {
      return title.slice(prefix.length);
    }
  }
  return null;
}

/**
 * Extracts patient name from an event title/summary
 *
 * Strategy:
 * 1. Try delimiter split first (-, :, |), take right-hand side
 * 2. Fall back to removing known prefixes
 * 3. Remove trailing context like (Zoom)
 * 4. Normalize whitespace
 * 5. Return null if no name can be extracted
 *
 * @param summary - The event title/summary string
 * @returns Extracted patient name or null if none can be extracted
 */
export function extractPatientName(summary: string | null | undefined): string | null {
  if (!summary || typeof summary !== 'string') {
    return null;
  }

  let extracted: string | null = null;

  // Strategy 1: Try delimiter split
  extracted = tryDelimiterSplit(summary);

  // Strategy 2: Fall back to prefix removal if no delimiter found
  if (extracted === null) {
    extracted = tryRemovePrefix(summary);
  }

  // If neither strategy worked, we can't extract a name
  if (extracted === null) {
    return null;
  }

  // Remove trailing context like (Zoom), (in-person)
  extracted = removeTrailingContext(extracted);

  // Normalize whitespace
  extracted = normalize(extracted);

  // Return null if result is empty after processing
  if (extracted.length === 0) {
    return null;
  }

  return extracted;
}
