import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import MapView from "../../components/SidePanel/Map/MapView";
import Toast from "../../components/ToastMessage/Toast";
import axiosInstance from "../../utils/axiosInstance";
import { extractLocationMentions } from "../../components/SidePanel/Map/MapView";
import LocationModal from "../../components/Modals/LocationModal"; // Add this import

const MapPage = () => {
  const navigate = useNavigate();
  const [userInfo, setUserInfo] = useState(null);
  const [notes, setNotes] = useState([]);
  const [notesWithLocations, setNotesWithLocations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showToastMsg, setShowToastMsg] = useState({
    isShown: false,
    message: "",
    type: "info",
  });
  // Add these state variables for the location modal
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const mapViewRef = useRef(null);

  useEffect(() => {
    getUserInfo();
    getAllNotes();
  }, []);

  useEffect(() => {
    if (notes.length > 0) {
      processNotesLocations();
    }
  }, [notes]);

  const processNotesLocations = () => {
    const processedNotes = notes.map(note => {
      // Extract locations from each note's content
      const extractedLocations = extractLocationMentions(note.content);
      
      // Return enhanced note object with extracted locations
      return {
        ...note,
        locations: extractedLocations.map(loc => ({
          locationName: loc.locationName,
          fullMatch: loc.fullMatch
        }))
      };
    });
    
    // Filter notes that have locations
    const notesWithValidLocations = processedNotes.filter(note => 
      note.locations && note.locations.length > 0
    );
    
    setNotesWithLocations(notesWithValidLocations);
  };

  const getUserInfo = async () => {
    try {
      const response = await axiosInstance.get("/get-user");
      if (response.data && response.data.user) {
        setUserInfo(response.data.user);
      }
    } catch (error) {
      if (error.response?.status === 401) {
        localStorage.clear();
        navigate("/login");
      }
    }
  };

  const getAllNotes = async () => {
    try {
      setIsLoading(true);
      const response = await axiosInstance.get("/get-all-notes");
      if (response.data && response.data.notes) {
        setNotes(response.data.notes);
      }
    } catch (error) {
      console.error("Error fetching notes:", error);
      showToastMessage("Failed to load notes", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const showToastMessage = (message, type = "info") => {
    setShowToastMsg({
      isShown: true,
      message,
      type,
    });
  };

  const handleCloseToast = () => {
    setShowToastMsg({
      isShown: false,
      message: "",
      type: "info",
    });
  };

  const handleNoteClick = (noteId) => {
    navigate(`/note/${noteId}`);
  };

  // Add this handler function for location clicks
  const handleLocationClick = (location) => {
    setSelectedLocation(location);
    setShowLocationModal(true);
  };

  return (
    <div className="flex flex-col h-screen">
      <Navbar userInfo={userInfo} pageTitle="Travel Maps" />

      <div className="container mx-auto px-4 py-6 flex-1">
        {/* Map container with styling similar to NotePage */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg p-4 h-full relative">
          {isLoading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-slate-800/80 z-10 rounded-xl">
              <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-primary"></div>
            </div>
          ) : null}

          {/* Map with rounded corners to match container */}
          <div className="h-full rounded-lg overflow-hidden">
            <MapView 
              ref={mapViewRef}
              content={notes.map(note => note.content).join('\n')}
              fullMapMode={true}
              notes={notesWithLocations}
              onNoteClick={handleNoteClick}
              showCustomMarkers={true}
              hideLocationsList={true}
              onLocationClick={handleLocationClick} // Add this prop
            />
          </div>
          
          {/* Floating panel with note count */}
          {notesWithLocations.length > 0 && (
            <div className="absolute top-6 left-6 bg-white dark:bg-slate-700 shadow-lg rounded-lg p-3 z-10">
              <p className="text-sm font-medium text-slate-700 dark:text-white">
                {notesWithLocations.length} {notesWithLocations.length === 1 ? 'location' : 'locations'} from your notes
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="fixed top-8 right-8 z-50">
        <Toast
          isShown={showToastMsg.isShown}
          message={showToastMsg.message}
          type={showToastMsg.type}
          onClose={handleCloseToast}
        />
      </div>

      {/* Add the Location Modal */}
      <LocationModal
        isOpen={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        location={selectedLocation}
      />
    </div>
  );
};

export default MapPage;
