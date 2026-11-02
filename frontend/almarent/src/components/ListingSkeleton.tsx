export const ListingSkeleton = () => {
  return (
    <div className="skeleton-card" aria-hidden="true">
      <div className="skeleton-img" />
      <div className="skeleton-line" style={{ width: '75%' }} />
      <div className="skeleton-line" style={{ width: '50%' }} />
      <div className="skeleton-line" style={{ width: '35%' }} />
    </div>
  );
};