import React, { useState, useEffect, useRef } from "react";
import { IoClose } from "react-icons/io5";
import {
  FaGlobe,
  FaPhone,
  FaClock,
  FaStar,
  FaMapMarkerAlt,
  FaExternalLinkAlt,
} from "react-icons/fa";
import { getPhotoUrl } from '../../utils/photoUtils';

const LocationModal = ({ isOpen, onClose, location }) => {
  const [placeDetails, setPlaceDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const modalRef = useRef(null);

  useEffect(() => {
    if (isOpen && location) {
      fetchPlaceDetails();
    }

    // Clean up when modal closes
    return () => {
      if (!isOpen) {
        setPlaceDetails(null);
      }
    };
  }, [isOpen, location]);

  // Add click outside handler
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  const fetchPlaceDetails = () => {
    if (!window.google || !location) {
      setLoading(false);
      return;
    }

    setLoading(true);

    // Create a Places service (needs a DOM element)
    const placesService = new window.google.maps.places.PlacesService(
      document.createElement("div")
    );

    // If we already have a placeId, use it directly
    if (location.placeId) {
      placesService.getDetails(
        {
          placeId: location.placeId,
          fields: [
            "name",
            "formatted_address",
            "geometry",
            "photos",
            "place_id",
            "rating",
            "website",
            "formatted_phone_number",
            "opening_hours",
            "user_ratings_total",
            "url",
          ],
        },
        (place, status) => {
          if (status === window.google.maps.places.PlacesServiceStatus.OK) {
            setPlaceDetails(place);
          }
          setLoading(false);
        }
      );
    }
    // Otherwise, search for the place first
    else {
      placesService.findPlaceFromQuery(
        {
          query: location.locationName,
          fields: ["place_id"],
        },
        (results, status) => {
          if (
            status === window.google.maps.places.PlacesServiceStatus.OK &&
            results &&
            results.length > 0
          ) {
            // Get complete details with the placeId
            placesService.getDetails(
              {
                placeId: results[0].place_id,
                fields: [
                  "name",
                  "formatted_address",
                  "geometry",
                  "photos",
                  "place_id",
                  "rating",
                  "website",
                  "formatted_phone_number",
                  "opening_hours",
                  "user_ratings_total",
                  "url",
                ],
              },
              (place, detailsStatus) => {
                if (
                  detailsStatus ===
                  window.google.maps.places.PlacesServiceStatus.OK
                ) {
                  setPlaceDetails(place);
                }
                setLoading(false);
              }
            );
          } else {
            setLoading(false);
          }
        }
      );
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div 
        ref={modalRef}
        className="bg-white dark:bg-slate-800 rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="sticky top-0 z-10 flex justify-between items-center p-4 border-b dark:border-slate-700 bg-white dark:bg-slate-800">
          <h2 className="text-xl font-medium dark:text-white">
            {loading
              ? "Loading location details..."
              : placeDetails?.name || location.locationName}
          </h2>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <IoClose size={24} />
          </button>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="flex justify-center my-8">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
            </div>
          ) : placeDetails ? (
            <div className="space-y-6">
              {/* Hero image */}
              {placeDetails.photos && placeDetails.photos[0] && (
                <div className="h-64 w-full rounded-lg overflow-hidden">
                  <img
                    src={placeDetails.photos[0].getUrl({ maxWidth: 1000 })}
                    alt={placeDetails.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Address */}
              <div className="flex items-start gap-3 text-slate-600 dark:text-slate-300">
                <FaMapMarkerAlt className="text-primary mt-1 flex-shrink-0" />
                <p>{placeDetails.formatted_address}</p>
              </div>

              {/* Rating */}
              {placeDetails.rating && (
                <div className="flex items-center gap-3 pl-0.5">
                  <div className="flex items-center">
                    {[...Array(5)].map((_, i) => (
                      <FaStar
                        key={i}
                        className={`w-5 h-5 ${
                          i < Math.floor(placeDetails.rating)
                            ? "text-yellow-400"
                            : i < placeDetails.rating
                            ? "text-yellow-300" // For partial stars
                            : "text-slate-300 dark:text-slate-600"
                        }`}
                      />
                    ))}
                  </div>

                  {/* Number of reviews */}
                  <span className="text-slate-600 dark:text-slate-300">
                    {placeDetails.rating.toFixed(1)} (
                    {placeDetails.user_ratings_total || 72} reviews)
                  </span>
                  
                </div>
              )}

              {/* Contact & Website */}
              <div className="space-y-3">
                {placeDetails.website && (
                  <div className="flex items-center gap-3">
                    <FaGlobe className="text-primary" />
                    <a
                      href={placeDetails.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline flex items-center"
                    >
                      {new URL(placeDetails.website).hostname}
                      <FaExternalLinkAlt className="ml-1 h-3 w-3" />
                    </a>
                  </div>
                )}

                {placeDetails.formatted_phone_number && (
                  <div className="flex items-center gap-3">
                    <FaPhone className="text-primary" />
                    <span className="text-slate-600 dark:text-slate-300">
                      {placeDetails.formatted_phone_number}
                    </span>
                  </div>
                )}

                {placeDetails.opening_hours && (
                  <div className="flex items-start gap-3">
                    <FaClock className="text-primary mt-1" />
                    <div>
                      <div className="text-slate-600 dark:text-slate-300">
                        {placeDetails.opening_hours.isOpen ? (
                          <span className="text-green-600 dark:text-green-400 font-medium">
                            Open now
                          </span>
                        ) : (
                          <span className="text-red-600 dark:text-red-400 font-medium">
                            Closed now
                          </span>
                        )}
                      </div>
                      {placeDetails.opening_hours.weekday_text && (
                        <div className="mt-2 text-sm space-y-1">
                          {placeDetails.opening_hours.weekday_text.map(
                            (day, index) => (
                              <div
                                key={index}
                                className="text-slate-600 dark:text-slate-300"
                              >
                                {day}
                              </div>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* View on Google Maps button */}
              {placeDetails.url && (
                <div className="pt-4">
                  <a
                    href={placeDetails.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white font-medium rounded-md hover:bg-blue-600 transition-colors"
                  >
                    View on Google Maps
                    <FaExternalLinkAlt className="h-3 w-3" />
                  </a>
                </div>
              )}

              {/* Photo gallery */}
              {placeDetails.photos && placeDetails.photos.length > 1 && (
                <div className="pt-6 border-t dark:border-slate-700">
                  <h3 className="text-lg font-medium mb-4 dark:text-white">
                    Photos
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {placeDetails.photos.slice(1, 7).map((photo, index) => (
                      <div
                        key={index}
                        className="aspect-square rounded-md overflow-hidden"
                      >
                        <img
                          src={photo.getUrl({ maxWidth: 400 })}
                          alt={`${placeDetails.name} - Photo ${index + 1}`}
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Reviews section */}
              {placeDetails.reviews && placeDetails.reviews.length > 0 && (
                <div className="pt-6 border-t dark:border-slate-700">
                  <h3 className="text-lg font-medium mb-4 dark:text-white">
                    Reviews
                  </h3>
                  <div className="space-y-4">
                    {placeDetails.reviews.slice(0, 3).map((review, index) => (
                      <div
                        key={index}
                        className="pb-4 border-b dark:border-slate-700 last:border-0"
                      >
                        <div className="flex items-center gap-2 mb-2">
                          {review.profile_photo_url && (
                            <div className="w-8 h-8 rounded-full overflow-hidden">
                              <img
                                src={review.profile_photo_url}
                                alt={review.author_name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          <span className="font-medium dark:text-white">
                            {review.author_name}
                          </span>
                        </div>
                        <div className="flex items-center mb-2">
                          {[...Array(5)].map((_, i) => (
                            <FaStar
                              key={i}
                              className={`w-3 h-3 ${
                                i < review.rating
                                  ? "text-yellow-400"
                                  : "text-slate-300 dark:text-slate-600"
                              }`}
                            />
                          ))}
                          <span className="text-xs text-slate-500 ml-2">
                            {new Date(review.time * 1000).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-300">
                          {review.text}
                        </p>
                      </div>
                    ))}
                  </div>
                  {placeDetails.reviews.length > 3 && placeDetails.url && (
                    <div className="mt-3 text-center">
                      <a
                        href={placeDetails.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline text-sm"
                      >
                        View all {placeDetails.reviews.length} reviews on Google
                        Maps
                      </a>
                    </div>
                  )}
                </div>
              )}

              {/* Photo by reference */}
              {placeDetails.photo?.photoReference && (
                <div className="mb-4">
                  <img
                    src={getPhotoUrl(placeDetails.photo.photoReference, 400)}
                    alt={placeDetails.name}
                    className="w-full h-48 object-cover rounded-lg"
                    onError={(e) => {
                      e.target.style.display = 'none';
                    }}
                  />
                  {placeDetails.photo.attributions && (
                    <div 
                      className="text-xs text-gray-500 mt-1"
                      dangerouslySetInnerHTML={{ 
                        __html: placeDetails.photo.attributions[0] 
                      }}
                    />
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-600 dark:text-slate-300">
              No details available for this location.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LocationModal;
