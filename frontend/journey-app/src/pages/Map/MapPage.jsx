import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import MapView from "../../components/SidePanel/Map/MapView";
import Toast from "../../components/ToastMessage/Toast";
import axiosInstance from "../../utils/axiosInstance";
import { extractLocationMentions } from "../../components/SidePanel/Map/MapView";
import LocationModal from "../../components/Modals/LocationModal"; 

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
      const extractedLocations = extractLocationMentions(note.content);
      
      return {
        ...note,
        locations: extractedLocations.map(loc => ({
          locationName: loc.locationName,
          fullMatch: loc.fullMatch
        }))
      };
    });
    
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

  const handleLocationClick = (location) => {
    setSelectedLocation(location);
    setShowLocationModal(true);
  };

  return (
    <div className="flex flex-col h-screen">
      <Navbar userInfo={userInfo} pageTitle="Travel Maps" />

      <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 flex-1">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm p-3 sm:p-4 h-full relative">
          {isLoading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-slate-900/80 z-10 rounded-2xl">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
            </div>
          ) : null}

          <div className="h-full rounded-xl overflow-hidden">
            <MapView 
              ref={mapViewRef}
              content={notes.map(note => note.content).join('\n')}
              fullMapMode={true}
              notes={notesWithLocations}
              onNoteClick={handleNoteClick}
              showCustomMarkers={true}
              hideLocationsList={true}
              onLocationClick={handleLocationClick} 
            />
          </div>
          
          {/* Floating panel with note count */}
          {notesWithLocations.length > 0 && (
            <div className="absolute top-6 left-6 bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-700 shadow-md rounded-xl px-3.5 py-2 z-10">
              <p className="text-sm font-medium text-slate-700 dark:text-white tabular-nums">
                {notesWithLocations.length} notes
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
