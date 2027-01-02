import { execFileSync } from 'node:child_process';

// One build-time history scan. Ignore file moves, initial imports and shallow
// clone boundaries. Keep the published revision dates when history is absent.
export function contentDates() {
  const dates = new Map();
  try {
    const history = execFileSync('git', [
      'log', '--format=@%cs', '--name-only', '--diff-filter=M', '--',
      'docs/content', 'src/i18n', 'src/data', 'src/pages/guides', 'src/components/ContactSection.vue',
      'src/pages/pricing.astro', 'src/components/PricingSection.vue',
    ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    let date;
    for (const line of history.split('\n')) {
      if (line.startsWith('@')) date = line.slice(1);
      else if (line && date && !dates.has(line)) dates.set(line, date);
    }
  } catch {
    console.warn('Sitemap using published dates because Git history is unavailable.');
  }
  return dates;
}
