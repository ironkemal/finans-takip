import { randomUUID } from 'expo-crypto';

const fallback = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`;

/** Yeni kayıt kimliği (UUID; yerel modül yoksa zaman+rastgele). */
export const newId = (): string => {
  try {
    const id = randomUUID();
    if (typeof id === 'string' && id.length > 0) return id;
  } catch { /* yerel modül yok (test ortamı) */ }
  return fallback();
};
