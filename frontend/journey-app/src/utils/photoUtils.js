export const getPhotoUrl = (photoReference, maxWidth = 400) => {
  if (!photoReference) return null;
  
  return `https://maps.googleapis.com/maps/api/place/photo?maxwidth=${maxWidth}&photo_reference=${photoReference}&key=${import.meta.env.VITE_GOOGLE_MAPS_API}`;
};