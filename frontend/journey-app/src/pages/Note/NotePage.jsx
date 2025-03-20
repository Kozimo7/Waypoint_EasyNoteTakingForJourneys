import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import Toast from "../../components/ToastMessage/Toast";
import axiosInstance from "../../utils/axiosInstance";
import TagInput from "../../components/Input/TagInput";
import { MdDragHandle, MdSave } from "react-icons/md";
import MapView from "./MapHelper";
import LocationModal from "../../components/Modals/LocationModal";

const NotePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [userInfo, setUserInfo] = useState(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState([]);
  const [isPinned, setIsPinned] = useState(false);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("map");
  const [showPreview, setShowPreview] = useState(false);

  // State for resizable panels
  const [splitPosition, setSplitPosition] = useState(65);
  const [isDragging, setIsDragging] = useState(false);
  const splitPaneRef = useRef(null);

  // Location-related states
  const [showLocationSuggestions, setShowLocationSuggestions] = useState(false);
  const [locationSuggestions, setLocationSuggestions] = useState([]);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [cursorPosition, setCursorPosition] = useState(0);
  const textareaRef = useRef(null);
  const [cursorCoordinates, setCursorCoordinates] = useState({
    top: 0,
    left: 0,
  });
  const [currentLineHeight, setCurrentLineHeight] = useState(0);

  // Toast state
  const [showToastMsg, setShowToastMsg] = useState({
    isShown: false,
    message: "",
    type: "add",
  });

  const isEditMode = id !== "new";

  // Add this at the top of your component with other state declarations
  const [previewKey, setPreviewKey] = useState(0);
  const [colorIndex, setColorIndex] = useState(0);

  useEffect(() => {
    getUserInfo();

    if (isEditMode) {
      fetchNoteDetails();
    }

    // Initialize Google Places autocomplete
    loadGoogleMapsScript();
  }, [id]);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isDragging || !splitPaneRef.current) return;

      const containerRect = splitPaneRef.current.getBoundingClientRect();
      const newSplitPosition =
        ((e.clientX - containerRect.left) / containerRect.width) * 100;

      // Limit the split position between 25% and 75%
      if (newSplitPosition >= 25 && newSplitPosition <= 75) {
        setSplitPosition(newSplitPosition);
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging]);

  // Add this useEffect after your other useEffects
  useEffect(() => {
    // Force preview content to re-render when route information changes
    if (mapViewRef.current?.getRouteInformation()) {
      setPreviewKey(prevKey => prevKey + 1);
    }
  }, []);

  // Load Google Maps script
  const loadGoogleMapsScript = () => {
    if (!window.google) {
      const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API;
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
      script.async = true;
      document.head.appendChild(script);
    }
  };

  const showToastMessage = (message, type = "add") => {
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
      type: "add",
    });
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

  const fetchNoteDetails = async () => {
    setIsLoading(true);
    try {
      const response = await axiosInstance.get(`/get-all-notes`);
      if (response.data && response.data.notes) {
        const note = response.data.notes.find((note) => note._id === id);
        if (note) {
          setTitle(note.title);
          setContent(note.content);
          setTags(note.tags || []);
          setIsPinned(note.isPinned || false);
          setColorIndex(typeof note.colorIndex === 'number' ? note.colorIndex : 0);
        } else {
          navigate("/dashboard");
        }
      }
    } catch (error) {
      setError("Failed to load note. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle pin toggle
  const handlePinToggle = async (e) => {
    const pinValue = e.target.checked;
    setIsPinned(pinValue);

    if (isEditMode) {
      try {
        await axiosInstance.put(`/update-note-pinned/${id}`, {
          isPinned: pinValue,
        });
        showToastMessage(
          pinValue ? "Note pinned successfully" : "Note unpinned successfully",
          "pin"
        );
      } catch (error) {
        setError("Failed to update pin status. Please try again.");
        setIsPinned(!pinValue);
      }
    }
  };

  const saveNote = async () => {
    if (!title) {
      setError("Please enter the title");
      return;
    }

    if (!content) {
      setError("Please enter the content");
      return;
    }

    setError("");
    setIsLoading(true);

    try {
      const noteData = {
        title,
        content,
        tags,
        isPinned,
        colorIndex,
      };

      let response;

      if (isEditMode) {
        response = await axiosInstance.put(`/edit-note/${id}`, noteData);
        if (response.data && !response.data.error) {
          showToastMessage("Note updated successfully", "edit");
          setTimeout(() => navigate("/dashboard"), 1000);
        }
      } else {
        response = await axiosInstance.post("/add-note", noteData);
        if (response.data && !response.data.error) {
          showToastMessage("Note added successfully", "add");
          setTimeout(() => navigate("/dashboard"), 1000);
        }
      }
    } catch (error) {
      setError(
        error.response?.data?.message ||
          "Failed to save note. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Location-related functions
  const handleContentChange = (e) => {
    const newContent = e.target.value;
    setContent(newContent);

    const cursorPos = e.target.selectionStart;
    setCursorPosition(cursorPos);

    // Check if we need to show location suggestions
    const lastAtSymbol = newContent.lastIndexOf("@", cursorPos);
    if (
      lastAtSymbol !== -1 &&
      cursorPos > lastAtSymbol &&
      (lastAtSymbol === 0 || /\s/.test(newContent[lastAtSymbol - 1]))
    ) {
      // Extract the search term after the @ symbol
      const term = newContent.substring(lastAtSymbol + 1, cursorPos).trim();

      // Calculate cursor position for dropdown
      if (textareaRef.current) {
        const textarea = textareaRef.current;

        // Get the text before cursor
        const textBeforeCursor = newContent.substring(0, cursorPos);

        // Count how many lines we have before cursor
        const lines = textBeforeCursor.split("\n");
        const currentLineNumber = lines.length;

        // Get line height (approximately)
        const computedStyle = window.getComputedStyle(textarea);
        const lineHeight = parseInt(computedStyle.lineHeight) || 20;

        // Calculate position for dropdown
        const verticalPadding = parseInt(computedStyle.paddingTop);
        const top = currentLineNumber * lineHeight + verticalPadding;

        // Position horizontally at the start of the current line
        const currentLine = lines[lines.length - 1];
        const horizontalPadding = parseInt(computedStyle.paddingLeft);

        // For horizontal position, we want to position it right after the @ symbol
        // on the current line
        const lastAtInCurrentLine = currentLine.lastIndexOf("@");
        const charsAfterAt =
          lastAtInCurrentLine !== -1
            ? currentLine.length - lastAtInCurrentLine
            : 0;

        // Calculate an approximate character width
        const charWidth = 8; // Approximation for monospace, adjust as needed
        const left = horizontalPadding + (lastAtInCurrentLine + 1) * charWidth;

        setCursorCoordinates({ top, left });
        setCurrentLineHeight(lineHeight);
      }

      if (term.length > 0) {
        fetchLocationSuggestions(term);
      } else {
        setShowLocationSuggestions(false);
      }
    } else {
      setShowLocationSuggestions(false);
    }
  };

  const fetchLocationSuggestions = (term) => {
    if (!window.google || !window.google.maps || !window.google.maps.places) {
      return;
    }

    const autocompleteService =
      new window.google.maps.places.AutocompleteService();
    autocompleteService.getPlacePredictions(
      {
        input: term,
        types: ["establishment", "geocode"],
      },
      (predictions, status) => {
        if (
          status === window.google.maps.places.PlacesServiceStatus.OK &&
          predictions
        ) {
          setLocationSuggestions(predictions);
          setShowLocationSuggestions(true);
        } else {
          setShowLocationSuggestions(false);
        }
      }
    );
  };

  const selectLocationSuggestion = (suggestion) => {
    if (!textareaRef.current) return;

    // Find the @ symbol position
    const lastAtSymbol = content.lastIndexOf("@", cursorPosition);
    if (lastAtSymbol === -1) return;

    // Extract just the main place name from the description
    // This will take the text before the first comma
    let placeName = suggestion.description.split(",")[0].trim();

    // Store full description for lookup but display only place name
    const fullDescription = suggestion.description;

    // Replace the @text with the formatted location
    const beforeText = content.substring(0, lastAtSymbol);
    const afterText = content.substring(cursorPosition);
    const newContent = `${beforeText}@location{${placeName}}${afterText}`;

    setContent(newContent);
    setShowLocationSuggestions(false);

    // Set focus back to textarea
    setTimeout(() => {
      textareaRef.current.focus();
      const newCursorPos = lastAtSymbol + `@location{${placeName}}`.length;
      textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
    }, 10);
  };

  const handleLocationClick = (location) => {
    setSelectedLocation(location);
    setShowLocationModal(true);
  };

  // Function to highlight locations in the textarea with preserved whitespace
  const renderHighlightedContent = () => {
    if (!content) return [];

    const parts = [];
    let lastIndex = 0;
    const regex = /@location\{([^}]+)\}/g;
    let match;
    
    // Get route information if available
    const routeInfo = mapViewRef.current?.getRouteInformation?.();

    // First, extract all locations to find sequence
    const locationMatches = [...content.matchAll(regex)];
    const locationNames = locationMatches.map(match => match[1]);

    while ((match = regex.exec(content)) !== null) {
      // Add text before the match with whitespace preserved
      if (match.index > lastIndex) {
        const textBefore = content.substring(lastIndex, match.index);
        parts.push(
          <span key={`text-${lastIndex}`} style={{ whiteSpace: 'pre-wrap' }}>
            {textBefore}
          </span>
        );
      }

      // Add the location mention with highlight
      parts.push(
        <span
          key={`loc-${match.index}`}
          className="bg-blue-100 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400 font-medium px-1 py-0.5 rounded cursor-pointer"
          onClick={() => {
            // Find the location data
            const locationName = match[1];
            
            // Call handleLocationClick with the location data
            handleLocationClick({
              locationName,
              placeId: null, // Will be resolved when needed
            });
            
            // Switch to map tab and highlight the location
            setActiveTab("map");
            
            // Use a slight delay to ensure the map is rendered before trying to highlight
            setTimeout(() => {
              if (mapViewRef.current) {
                mapViewRef.current.highlightLocation({ locationName });
              }
            }, 100);
          }}
        >
          @{match[1]}
        </span>
      );

      // Check if this location has route information to the next one
      if (routeInfo && routeInfo.legs) {
        const currentLocationIndex = locationNames.findIndex(name => name === match[1]);
        
        // If this isn't the last location, show route info to the next location
        if (currentLocationIndex < locationNames.length - 1 && currentLocationIndex !== -1) {
          const routeLeg = routeInfo.legs[currentLocationIndex];
          
          if (routeLeg) {
            parts.push(
              <span
                key={`route-${match.index}`}
                className="bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-500 font-medium px-1 py-0.5 rounded ml-1"
              >
                → {routeLeg.to}: {routeLeg.distance} ({routeLeg.duration})
              </span>
            );
          }
        }
      }

      lastIndex = match.index + match[0].length;
    }

    // Add the remaining text with whitespace preserved
    if (lastIndex < content.length) {
      const textAfter = content.substring(lastIndex);
      parts.push(
        <span key={`text-${lastIndex}`} style={{ whiteSpace: 'pre-wrap' }}>
          {textAfter}
        </span>
      );
    }

    // Add total route information at the end if available
    if (routeInfo && routeInfo.total && locationNames.length >= 2) {
      parts.push(
        <div key="route-summary" className="mt-4 p-3 bg-green-50 dark:bg-green-900/10 rounded-md border border-green-200 dark:border-green-900/30">
          <h4 className="text-sm font-medium text-green-700 dark:text-green-500">
            Total Route: {locationNames[0]} → {locationNames[locationNames.length - 1]}
          </h4>
          <p className="text-sm text-green-600 dark:text-green-400">
            Distance: {routeInfo.total.distance} • Time: {routeInfo.total.duration}
          </p>
        </div>
      );
    }

    return parts;
  };

  // Add this function to your NotePage component to handle location clicks from text
  const handleMapLocationClick = (location) => {
    // We need a reference to the MapView component
    if (mapViewRef.current && location) {
      // Call methods on the map component to highlight the marker
      mapViewRef.current.highlightLocation(location);
    }
  };

  // Add this ref for the MapView component
  const mapViewRef = useRef(null);

  // Handle route changes from MapView component - update this function
  const handleRouteChange = (routeCreated) => {
    // If a route was created, show preview mode
    if (!showPreview) {
      setShowPreview(true);
    }
    
    // Force re-render of preview content
    setPreviewKey(prevKey => prevKey + 1);
  };

  return (
    <>
      <Navbar userInfo={userInfo} />

      <div className="flex flex-col px-2 h-[calc(100vh-64px)] pt-5">
        {/* Resizable split pane container */}
        <div
          ref={splitPaneRef}
          className="flex flex-1 bg-white dark:bg-slate-800 mx-4 mb-3 rounded-lg shadow overflow-hidden"
        >
          {/* Left panel - Note editing */}
          <div
            className="overflow-auto flex flex-col h-full"
            style={{ width: `${splitPosition}%` }}
          >
            <div className="p-6 flex-1 flex flex-col h-full">
              <div className="flex flex-col h-full">
                <div>
                  <label className="input-label block mb-2">TITLE</label>
                  <input
                    type="text"
                    className="w-full text-2xl text-slate-950 dark:text-white outline-none bg-transparent border-b border-slate-200 dark:border-slate-700 pb-2"
                    placeholder="Note title..."
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>

                <div className="mt-4 flex items-center">
                  <input
                    type="checkbox"
                    id="pinned"
                    checked={isPinned}
                    onChange={handlePinToggle}
                    className="mr-2 cursor-pointer accent-primary"
                  />
                  <label
                    htmlFor="pinned"
                    className="text-sm cursor-pointer dark:text-white"
                  >
                    Pin this note
                  </label>
                </div>

                <div className="mt-4 flex-grow flex flex-col relative">
                  <div className="flex justify-between items-center mb-2">
                    <label className="input-label">CONTENT</label>
                    <button
                      onClick={() => setShowPreview(!showPreview)}
                      className="text-xs bg-slate-100 dark:bg-slate-600 px-2 py-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-500"
                    >
                      {showPreview ? "Edit Mode" : "Preview Mode"}
                    </button>
                  </div>

                  <div className="flex-grow relative">
                    {showPreview ? (
                      <div
                        key={previewKey}
                        className="w-full h-full text-sm text-slate-950 dark:text-white bg-slate-50 dark:bg-slate-700 p-4 rounded overflow-y-auto"
                        style={{ minHeight: "250px" }}
                      >
                        {renderHighlightedContent()}
                      </div>
                    ) : (
                      <>
                        <textarea
                          ref={textareaRef}
                          className="w-full h-full text-sm text-slate-950 dark:text-white outline-none bg-slate-50 dark:bg-slate-700 p-4 rounded"
                          placeholder="Write your note content here... Type @ to tag places"
                          value={content}
                          onChange={handleContentChange}
                          style={{ minHeight: "250px", resize: "none" }}
                        />

                        {/* Location suggestions dropdown positioned below cursor line */}
                        {showLocationSuggestions &&
                          locationSuggestions.length > 0 && (
                            <div
                              className="absolute z-10 bg-white dark:bg-slate-700 shadow-lg rounded-md overflow-y-auto"
                              style={{
                                top: `${cursorCoordinates.top}px`,
                                left: `${cursorCoordinates.left}px`,
                                maxHeight: "200px",
                                width: "280px",
                              }}
                            >
                              {locationSuggestions.map((suggestion) => (
                                <div
                                  key={suggestion.place_id}
                                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-600 cursor-pointer border-b border-slate-100 dark:border-slate-600 last:border-0"
                                  onClick={() =>
                                    selectLocationSuggestion(suggestion)
                                  }
                                >
                                  {suggestion.description}
                                </div>
                              ))}
                            </div>
                          )}
                      </>
                    )}
                  </div>

                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Tip: Type @ to mention a location
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div className="">
                    <label className="input-label block mb-2">TAGS</label>
                    <TagInput tags={tags} setTags={setTags} />
                  </div>

                  {/* Updated save button - smaller with icon */}
                  <div className="flex items-end justify-end">
                    <button
                      className="flex items-center gap-1 px-4 py-2 bg-primary text-white text-sm rounded hover:bg-blue-600 disabled:opacity-70"
                      onClick={saveNote}
                      disabled={isLoading}
                    >
                      <MdSave className="text-lg" />
                      {isLoading ? "Saving..." : isEditMode ? "Update" : "Save"}
                    </button>
                  </div>
                </div>

                {error && <p className="text-red-500 text-sm mt-4">{error}</p>}
              </div>
            </div>
          </div>

          {/* Resizer handle */}
          <div
            className="w-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 cursor-col-resize flex items-center justify-center"
            onMouseDown={() => setIsDragging(true)}
          >
            <MdDragHandle className="text-slate-400 dark:text-slate-500" />
          </div>

          {/* Right panel - Map/Chat tabs */}
          <div
            className="overflow-auto"
            style={{ width: `${100 - splitPosition}%` }}
          >
            {/* Tab buttons */}
            <div className="flex border-b dark:border-slate-700 sticky top-0 bg-white dark:bg-slate-800 z-10">
              <button
                className={`flex-1 py-3 text-center font-medium text-sm ${
                  activeTab === "map"
                    ? "text-primary border-b-2 border-primary"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
                }`}
                onClick={() => setActiveTab("map")}
              >
                Map
              </button>

              <button
                className={`flex-1 py-3 text-center font-medium text-sm ${
                  activeTab === "calendar"
                    ? "text-primary border-b-2 border-primary"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
                }`}
                onClick={() => setActiveTab("calendar")}
              >
                Calendar
              </button>

              <button
                className={`flex-1 py-3 text-center font-medium text-sm ${
                  activeTab === "chat"
                    ? "text-primary border-b-2 border-primary"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
                }`}
                onClick={() => setActiveTab("chat")}
              >
                Chat
              </button>
            </div>

            {/* Tab content */}
            <div className="p-6">
              {activeTab === "map" && (
                <div className="h-[calc(100vh-180px)]">
                  <MapView
                    ref={mapViewRef}
                    content={content}
                    onLocationClick={handleLocationClick}
                    onRouteChange={handleRouteChange}
                  />
                </div>
              )}
              {activeTab === "calendar" && (
                <div className="flex items-center justify-center h-[calc(100vh-180px)] text-slate-400 dark:text-slate-500">
                  <p>Calendar view will be implemented here</p>
                </div>
              )}
              {activeTab === "chat" && (
                <div className="flex items-center justify-center h-[calc(100vh-180px)] text-slate-400 dark:text-slate-500">
                  <p>Chat functionality will be implemented here</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Toast positioned with higher z-index */}
      <div className="fixed top-8 right-8 z-50">
        <Toast
          isShown={showToastMsg.isShown}
          message={showToastMsg.message}
          type={showToastMsg.type}
          onClose={handleCloseToast}
        />
      </div>

      {/* Location details modal */}
      <LocationModal
        isOpen={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        location={selectedLocation}
      />
    </>
  );
};

export default NotePage;
