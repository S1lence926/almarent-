export const ListingSkeleton = () => (
  <div className="skeleton-card" aria-hidden="true">
    <div className="skeleton-img" />
    <div className="skeleton-line skeleton-line--title" />
    <div className="skeleton-line" style={{ width: '58%' }} />
    <div className="skeleton-line" style={{ width: '38%' }} />
  </div>
);
