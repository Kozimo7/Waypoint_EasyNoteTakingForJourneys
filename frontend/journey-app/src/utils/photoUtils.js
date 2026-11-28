import { BASE_URL } from "./constants";

export const getPhotoUrl = (photoReference, maxWidth = 400) => {
  if (!photoReference) return null;
  return `${BASE_URL}/api/maps/photo?maxWidth=${maxWidth}&photoReference=${encodeURIComponent(photoReference)}`;
};
