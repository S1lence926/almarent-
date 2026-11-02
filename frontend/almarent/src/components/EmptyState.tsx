import { Link } from 'react-router-dom';

interface Props {
  icon?: string;
  title: string;
  text?: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
}

export const EmptyState = ({ icon = '♡', title, text, actionLabel, actionTo, onAction }: Props) => {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">{icon}</div>
      <div className="empty-state-title">{title}</div>
      {text && <div className="empty-state-text">{text}</div>}
      {actionLabel && actionTo && (
        <Link to={actionTo} className="btn-primary">{actionLabel}</Link>
      )}
      {actionLabel && onAction && (
        <button type="button" className="btn-primary" onClick={onAction}>{actionLabel}</button>
      )}
    </div>
  );
};