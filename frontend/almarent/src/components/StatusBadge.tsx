import { statusLabel } from '../utils/format';

export const StatusBadge = ({ status }: { status: string }) => (
  <span className="status-badge" data-status={status}>
    {statusLabel[status] ?? status}
  </span>
);
