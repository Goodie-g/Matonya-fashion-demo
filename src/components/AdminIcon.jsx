// Custom rendition of Lucide's layout-dashboard icon (ISC licence) so the
// four dashboard tiles can be animated individually — they stay in the grid
// and each does a small rotation; see .admin-tile in index.css.
export default function AdminIcon({ size = 20, strokeWidth = 1.5, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`admin-icon ${className}`}
      aria-hidden="true"
    >
      <rect className="admin-tile admin-tile-1" x="3" y="3" width="7" height="9" rx="1" />
      <rect className="admin-tile admin-tile-2" x="14" y="3" width="7" height="5" rx="1" />
      <rect className="admin-tile admin-tile-3" x="14" y="12" width="7" height="9" rx="1" />
      <rect className="admin-tile admin-tile-4" x="3" y="12" width="7" height="5" rx="1" />
    </svg>
  )
}
