const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'dmy2mszbu';
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_PRESET || 'almarent_unsigned';

interface CloudinaryResponse {
  secure_url?: string;
}

export const uploadPhoto = async (file: File): Promise<string> => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', UPLOAD_PRESET);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) throw new Error('Не удалось загрузить фото. Попробуйте другое изображение.');

  const data = (await res.json()) as CloudinaryResponse;
  if (!data.secure_url) throw new Error('Сервис фото не вернул ссылку на изображение.');
  return data.secure_url;
};

export { attachPhotoToListing } from './listings';
