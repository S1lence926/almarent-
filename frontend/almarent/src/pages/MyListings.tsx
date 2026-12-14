import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { archiveListing, getMyListings, hardDeleteListing, restoreListing } from '../api/listings';
import { useAuth } from '../context/AuthContext';
import type { Listing } from '../types';
import { EmptyState } from '../components/EmptyState';
import { ListingSkeleton } from '../components/ListingSkeleton';
import { formatPrice, roomsLabel } from '../utils/format';

type Tab = 'active' | 'archived';

export const MyListings = () => {
  const { token } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);
  const [tab, setTab] = useState<Tab>('active');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const data = await getMyListings(token);
      setListings(Array.isArray(data) ? data : []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить объявления.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const changeStatus = async (id: string, action: 'archive' | 'restore') => {
    if (!token) return;
    setBusyId(id);
    setError('');
    try {
      if (action === 'archive') await archiveListing(id, token);
      else await restoreListing(id, token);
      await load();
      setTab(action === 'archive' ? 'archived' : 'active');
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Не удалось изменить статус объявления.');
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async () => {
    if (!token || !deleteId) return;
    setDeleting(true);
    setError('');
    try {
      await hardDeleteListing(deleteId, token);
      setDeleteId(null);
      await load();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Не удалось удалить объявление.');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = listings.filter(listing => (tab === 'active' ? listing.status === 'active' : listing.status === 'archived'));
  const activeCount = listings.filter(listing => listing.status === 'active').length;
  const archivedCount = listings.filter(listing => listing.status === 'archived').length;

  return (
    <div className="container" style={{ maxWidth: 900 }}>
      <div className="results-head">
        <div>
          <span className="eyebrow">Кабинет арендодателя</span>
          <h2 style={{ marginTop: '0.35rem' }}>Мои объявления</h2>
          <p className="results-count">{activeCount} активных · {archivedCount} в архиве</p>
        </div>
        <Link to="/listings/create" className="btn btn-primary btn-sm">+ Объявление</Link>
      </div>

      <div className="tabs" role="tablist" aria-label="Статус объявлений">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'active'}
          className={`tab${tab === 'active' ? ' is-active' : ''}`}
          onClick={() => setTab('active')}
        >
          Активные ({activeCount})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'archived'}
          className={`tab${tab === 'archived' ? ' is-active' : ''}`}
          onClick={() => setTab('archived')}
        >
          Архив ({archivedCount})
        </button>
      </div>

      {error && <div className="form-alert" role="alert" style={{ marginBottom: '1rem' }}>{error}</div>}

      {loading ? (
        <div className="card-grid">
          {Array.from({ length: 3 }, (_, index) => <ListingSkeleton key={index} />)}
        </div>
      ) : filtered.length === 0 ? (
        tab === 'active' ? (
          <EmptyState
            icon="🏠"
            title="У вас нет активных объявлений"
            text="Разместите объявление — это займёт пару минут."
            actionLabel="Разместить объявление"
            actionTo="/listings/create"
          />
        ) : (
          <EmptyState
            icon="📦"
            title="Архив пуст"
            text="Архивированные объявления будут появляться здесь."
            actionLabel="К моим объявлениям"
            onAction={() => setTab('active')}
          />
        )
      ) : (
        <div className="stack" style={{ gap: '0.7rem' }}>
          {filtered.map(listing => (
            <article className="listing-row" key={listing.id}>
              <div className="listing-row-media">
                {listing.photos[0] ? <img src={listing.photos[0]} alt={listing.title} loading="lazy" /> : null}
              </div>
              <div className="listing-row-body">
                <Link to={`/listings/${listing.id}`} className="listing-row-title">{listing.title}</Link>
                <div className="listing-row-meta">
                  {listing.city} · {listing.district} · {roomsLabel(listing.rooms)} · {formatPrice(listing.price)}/мес
                </div>
              </div>
              <div className="row-actions">
                {tab === 'active' ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busyId === listing.id}
                    onClick={() => changeStatus(listing.id, 'archive')}
                  >
                    В архив
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busyId === listing.id}
                    onClick={() => changeStatus(listing.id, 'restore')}
                  >
                    Восстановить
                  </button>
                )}
                <button type="button" className="btn btn-danger btn-sm" onClick={() => setDeleteId(listing.id)}>
                  Удалить
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {deleteId && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Подтверждение удаления">
          <div className="modal">
            <h2>Удалить объявление?</h2>
            <p>Это действие необратимо: объявление и связанные фото будут удалены навсегда.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setDeleteId(null)} disabled={deleting}>
                Отмена
              </button>
              <button type="button" className="btn btn-danger" onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Удаляем…' : 'Удалить'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
