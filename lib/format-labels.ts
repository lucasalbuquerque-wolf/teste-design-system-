// Format labels in Portuguese + badge styles using design tokens
export const formatLabels: Record<string, string> = {
  howto: 'How-To',
  opinion: 'Opinião',
  comparison: 'Comparativo',
  listicle: 'Listicle',
  glossary: 'Glossário',
  checklist: 'Checklist',
};

// Using CSS custom properties from design-tokens.css
export const formatBadgeStyle: Record<string, { bg: string; color: string }> = {
  howto:      { bg: 'var(--fmt-howto-bg)', color: 'var(--fmt-howto)' },
  opinion:    { bg: 'var(--fmt-opinion-bg)', color: 'var(--fmt-opinion)' },
  comparison: { bg: 'var(--fmt-comparison-bg)', color: 'var(--fmt-comparison)' },
  listicle:   { bg: 'var(--fmt-listicle-bg)', color: 'var(--fmt-listicle)' },
  glossary:   { bg: 'var(--fmt-glossary-bg)', color: 'var(--fmt-glossary)' },
  checklist:  { bg: 'var(--fmt-checklist-bg)', color: 'var(--fmt-checklist)' },
};

export function getFormatLabel(format: string): string {
  return formatLabels[format] || format;
}

// Returns inline style object for badges (works with any format)
export function getFormatBadgeProps(format: string): React.CSSProperties {
  const style = formatBadgeStyle[format];
  if (!style) return { background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.4)' };
  return { background: style.bg, color: style.color };
}

// Tailwind class fallback (kept for components that use className)
export const formatBadgeClass: Record<string, string> = {
  howto: 'bg-[rgba(14,202,187,0.12)] text-fmt-howto',
  opinion: 'bg-[rgba(255,107,107,0.12)] text-fmt-opinion',
  comparison: 'bg-[rgba(43,137,127,0.12)] text-fmt-comparison',
  listicle: 'bg-[rgba(95,170,162,0.12)] text-fmt-listicle',
  glossary: 'bg-[rgba(212,168,67,0.12)] text-fmt-glossary',
  checklist: 'bg-[rgba(126,221,211,0.12)] text-fmt-checklist',
};

export function getFormatBadge(format: string): string {
  return formatBadgeClass[format] || 'bg-[rgba(255,255,255,0.06)] text-[rgba(255,255,255,0.4)]';
}
