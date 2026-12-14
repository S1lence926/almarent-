import { Link } from 'react-router-dom';

interface Props {
  icon?: string;
  title: string;
  text?: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
}

export const EmptyState = ({ icon = '♡', title, text, actionLabel, actionTo, onAction }: Props) => (
  <div className="empty-state">
    <div className="empty-state-icon" aria-hidden="true">{icon}</div>
    <div className="empty-state-title">{title}</div>
    {text && <p className="empty-state-text">{text}</p>}
    {actionLabel && actionTo && <Link to={actionTo} className="btn btn-primary">{actionLabel}</Link>}
    {actionLabel && onAction && (
      <button type="button" className="btn btn-primary" onClick={onAction}>{actionLabel}</button>
    )}
  </div>
);
