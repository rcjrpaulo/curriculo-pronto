// The checker limits, all in one place, and the way to record a notice.

export const LIMITS = {
  objectiveMax: 300,
  summaryMin: 80,
  summaryMax: 700,
  descriptionMaxLines: 6,
  descriptionMaxChars: 750,
  lineMax: 230,
  skillsMin: 4,
  skillsMax: 14,
  skillMaxChars: 45,
  coursesMax: 8,
  pagesMax: 2,
  gapMonths: 12,
};

/** Collects the notices in the order the rules run, which is the order they appear on the screen. */
export function createCollector() {
  const notices = [];
  const add = (level, id, section, title, detail, extra = {}) =>
    notices.push({ level, id, section, title, detail, ...extra });
  return { notices, add };
}
