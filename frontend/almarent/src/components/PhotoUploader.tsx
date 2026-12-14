import { useRef, useState } from 'react';
import { uploadPhoto } from '../api/upload';

interface Props {
  photos: string[];
  onChange: (photos: string[]) => void;
  maxPhotos?: number;
}

export const PhotoUploader = ({ photos, onChange, maxPhotos = 10 }: Props) => {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files) return;
    setError('');

    const remaining = maxPhotos - photos.length;
    const selected = Array.from(files).slice(0, remaining);
    if (selected.length === 0) {
      setError(`Можно загрузить не больше ${maxPhotos} фотографий.`);
      return;
    }

    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of selected) {
        uploaded.push(await uploadPhoto(file));
      }
      onChange([...photos, ...uploaded]);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Не удалось загрузить фото.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div>
      <span className="label" style={{ display: 'block', marginBottom: '0.45rem' }}>
        Фотографии ({photos.length}/{maxPhotos})
      </span>
      {error && <p className="field-error" role="alert" style={{ marginBottom: '0.5rem' }}>{error}</p>}

      <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: '0.55rem' }}>
        {photos.map((url, index) => (
          <div
            key={url}
            style={{ position: 'relative', aspectRatio: '1', borderRadius: 10, overflow: 'hidden', border: '1px solid var(--line)' }}
          >
            <img src={url} alt={`Фото ${index + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <button
              type="button"
              onClick={() => onChange(photos.filter((_, photoIndex) => photoIndex !== index))}
              aria-label={`Удалить фото ${index + 1}`}
              style={{
                position: 'absolute', top: 4, right: 4, width: 24, height: 24,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                borderRadius: '50%', border: 'none', background: 'rgba(20,18,14,0.72)', color: '#fff', lineHeight: 1,
              }}
            >
              ×
            </button>
            {index === 0 && (
              <span className="tag" style={{ position: 'absolute', bottom: 4, left: 4 }}>Главное</span>
            )}
          </div>
        ))}

        {photos.length < maxPhotos && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            style={{
              aspectRatio: '1', display: 'flex', flexDirection: 'column', alignItems: 'center',
              justifyContent: 'center', gap: 4, borderRadius: 10, border: '1.5px dashed var(--line-strong)',
              background: 'var(--accent-soft)', color: 'var(--accent-ink)', fontSize: '0.74rem',
            }}
          >
            {uploading ? <span className="spinner" /> : <><span style={{ fontSize: '1.3rem' }}>+</span>Добавить</>}
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={event => handleFiles(event.target.files)}
      />
    </div>
  );
};
