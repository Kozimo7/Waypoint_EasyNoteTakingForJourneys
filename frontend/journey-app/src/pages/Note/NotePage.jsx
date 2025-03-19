import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import Toast from "../../components/ToastMessage/Toast";
import axiosInstance from "../../utils/axiosInstance";
import TagInput from "../../components/Input/TagInput";
import { MdDragHandle, MdSave } from "react-icons/md";
import MapHelper from "./MapHelper";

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

  // Map and location state
  const [detectedLocations, setDetectedLocations] = useState([]);
  const [mapCenter, setMapCenter] = useState({ lat: 51.5074, lng: -0.1278 }); // Default to London
  const [mapZoom, setMapZoom] = useState(10);
  const [geocodingCache, setGeocodingCache] = useState({});

  // Autocomplete state
  const [autocompleteVisible, setAutocompleteVisible] = useState(false);
  const [autocompletePosition, setAutocompletePosition] = useState({
    top: 0,
    left: 0,
  });
  const [suggestions, setSuggestions] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [atPosition, setAtPosition] = useState(-1);
  const textareaRef = useRef(null);

  // State for resizable panels
  const [splitPosition, setSplitPosition] = useState(65);
  const [isDragging, setIsDragging] = useState(false);
  const splitPaneRef = useRef(null);

  // Toast state
  const [showToastMsg, setShowToastMsg] = useState({
    isShown: false,
    message: "",
    type: "add",
  });

  // Load Google Maps with Places library
  const { isLoaded } = MapHelper.useGoogleMapsLoader();

  // Initialize map services
  const { autocompleteService, placesService } =
    MapHelper.useMapServices(isLoaded);

  const isEditMode = id !== "new";

  useEffect(() => {
    getUserInfo();

    if (isEditMode) {
      fetchNoteDetails();
    }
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

  // Handle clicks outside the autocomplete dropdown to close it
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (autocompleteVisible && !e.target.closest(".autocomplete-dropdown")) {
        setAutocompleteVisible(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [autocompleteVisible]);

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

  // Debounced version of suggestion fetching
  const debouncedGetSuggestions = MapHelper.debounce(async (term) => {
    const results = await MapHelper.getLocationSuggestions(
      term,
      autocompleteService
    );
    setSuggestions(results);
  }, 300);

  // Modify insertLocationSuggestion to be more responsive
  const insertLocationSuggestion = async (suggestion) => {
    if (atPosition === -1) return;
  
    // Get the text before the @ symbol
    const beforeAt = content.substring(0, atPosition);
  
    // Find where the user's text after @ ends (at space, newline, or end of content)
    const textAfterAt = content.substring(atPosition + 1);
    const match = textAfterAt.match(/^([^\s\n,;.]*)/);
    const userEnteredText = match ? match[0] : "";
    const afterUserText = textAfterAt.substring(userEnteredText.length);
  
    // Process location name to make it shorter - remove country and county
    // Format is typically: "City, County, Country" or "City, Country"
    const shortLocationName = suggestion.description.split(",")[0].trim();
  
    // Replace with simplified suggestion
    const newLocationText = `@${shortLocationName}`;
    const newContent =
      beforeAt +
      newLocationText +
      (afterUserText.startsWith(" ") ? "" : " ") +
      afterUserText;
  
    // Update content state immediately
    setContent(newContent);
    setAutocompleteVisible(false);
    setSuggestions([]);
  
    // Move cursor to end of inserted location + space immediately
    const newCursorPosition = atPosition + newLocationText.length + 1; // +1 for the space
    
    // Use setTimeout with minimum delay to ensure the state update happens first
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(
          newCursorPosition,
          newCursorPosition
        );
      }
    }, 10);
  
    // Get place details to add coordinates immediately
    if (placesService.current) {
      placesService.current.getDetails(
        { placeId: suggestion.placeId, fields: ["geometry"] },
        (place, status) => {
          if (
            status === window.google.maps.places.PlacesServiceStatus.OK &&
            place?.geometry?.location
          ) {
            const coordinates = {
              lat: place.geometry.location.lat(),
              lng: place.geometry.location.lng(),
            };
  
            // Calculate the end position based on the shortened suggestion length
            const endPosition = atPosition + newLocationText.length;
  
            // Add to detected locations
            const newLocation = {
              name: shortLocationName, // Use the shortened name
              fullName: suggestion.description, // Keep the full name for the map tooltip
              start: atPosition,
              end: endPosition,
              type: "tagged",
              coordinates,
            };
  
            // Check if this location already exists
            const locationExists = detectedLocations.some(
              (loc) =>
                loc.name === shortLocationName && loc.start === atPosition
            );
  
            if (!locationExists) {
              setDetectedLocations((prev) => [...prev, newLocation]);
            }
  
            // Update geocoding cache - use both short and full names
            setGeocodingCache((prev) => ({
              ...prev,
              [shortLocationName]: coordinates,
              [suggestion.description]: coordinates,
            }));
  
            // Center map on this location
            setMapCenter(coordinates);
            setMapZoom(13);
          }
        }
      );
    }
  };
  

  // Process all detected locations to get their coordinates
  const processDetectedLocations = async (locations) => {
    return MapHelper.processDetectedLocations(
      locations,
      geocodingCache,
      setGeocodingCache
    );
  };

  // Debounced version of geocoding
  const debouncedGeocodeLocations = MapHelper.debounce(async (locations) => {
    const processedLocations = await processDetectedLocations(locations);
    setDetectedLocations(processedLocations);

    // Find the first location with coordinates to center the map
    const firstWithCoordinates = processedLocations.find(
      (loc) => loc.coordinates
    );
    if (firstWithCoordinates) {
      setMapCenter(firstWithCoordinates.coordinates);
      setMapZoom(13);
    }
  }, 1000);

  // Handle content change with location detection and autocomplete
  const handleContentChange = (e) => {
    const newContent = e.target.value;
    setContent(newContent);

    // Get cursor position
    const cursorPosition = e.target.selectionStart;

    // Check if we're in the middle of typing a location (after @ symbol)
    const textBeforeCursor = newContent.substring(0, cursorPosition);
    const lastAtIndex = textBeforeCursor.lastIndexOf("@");

    if (lastAtIndex !== -1) {
      // Check if there's a space between @ and cursor
      const textAfterAt = textBeforeCursor.substring(lastAtIndex + 1);
      if (!textAfterAt.includes(" ") && !textAfterAt.includes("\n")) {
        // We're currently typing after an @ symbol
        setAtPosition(lastAtIndex);
        setSearchTerm(textAfterAt);

        // Position autocomplete dropdown
        if (textareaRef.current) {
          const coords = MapHelper.getCaretCoordinates(
            textareaRef.current,
            cursorPosition
          );

          // Position dropdown below the current line
          setAutocompletePosition({
            top: coords.top + 24, // Position dropdown below text with reasonable space
            left: coords.left, // Keep aligned with cursor
          });
        }

        // Get suggestions if we have at least 2 characters
        if (textAfterAt.length >= 2) {
          setAutocompleteVisible(true);
          debouncedGetSuggestions(textAfterAt);
        } else {
          setSuggestions([]);
          setAutocompleteVisible(false);
        }
      } else {
        // Not in the middle of typing a location
        setAutocompleteVisible(false);
      }
    } else {
      setAutocompleteVisible(false);
    }

    // Detect completed locations for highlighting and map
    const detectedLocs = MapHelper.detectLocations(newContent);

    if (detectedLocs.length > 0) {
      // Immediately update UI with detected locations (without coordinates yet)
      setDetectedLocations(
        detectedLocs.map((loc) => {
          // Check if we already have coordinates for this location in our state
          const existingLoc = detectedLocations.find(
            (existing) => existing.name === loc.name
          );

          if (existingLoc && existingLoc.coordinates) {
            return { ...loc, coordinates: existingLoc.coordinates };
          }

          return loc;
        })
      );

      // Start the geocoding process with debouncing
      debouncedGeocodeLocations(detectedLocs);
    } else {
      setDetectedLocations([]);
    }
  };

  // Update focusLocationOnMap to ensure animation is visible
  const focusLocationOnMap = (location) => {
    if (!location || !location.coordinates) return;

    // First set the active tab to ensure the map is visible
    setActiveTab("map");

    // Then center map with a slight delay to ensure map is rendered
    setTimeout(() => {
      setMapCenter(location.coordinates);
      setMapZoom(15); // Zoom in closer for better visibility

      // Add a flag to indicate which marker should animate
      setDetectedLocations((prev) =>
        prev.map((loc) => ({
          ...loc,
          isActive: loc.name === location.name && loc.start === location.start,
        }))
      );
    }, 100);
  };

  const fetchNoteDetails = async () => {
    setIsLoading(true);
    try {
      const response = await axiosInstance.get(`/get-all-notes`);
      if (response.data && response.data.notes) {
        const note = response.data.notes.find((note) => note._id === id);
        if (note) {
          setTitle(note.title);

          // We need to set content and then process it for locations
          setContent(note.content);
          const detectedLocs = MapHelper.detectLocations(note.content);
          const processedLocations = await processDetectedLocations(
            detectedLocs
          );
          setDetectedLocations(processedLocations);

          // Center map if locations found
          if (
            processedLocations.length > 0 &&
            processedLocations[0].coordinates
          ) {
            setMapCenter(processedLocations[0].coordinates);
            setMapZoom(13);
          }

          setTags(note.tags || []);
          setIsPinned(note.isPinned || false);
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
      setIsLoading(false);
    }
  };

  // Updated StyledContent component for better alignment
  const StyledContent = () => {
    if (!content) return null;

    let lastIndex = 0;
    const parts = [];

    // Sort locations by start position to process in order
    const sortedLocations = [...detectedLocations].sort(
      (a, b) => a.start - b.start
    );

    sortedLocations.forEach((loc, idx) => {
      // Add text before the location
      if (loc.start > lastIndex) {
        parts.push(
          <span key={`text-${idx}`}>
            {content.substring(lastIndex, loc.start)}
          </span>
        );
      }

      // Add styled location text with improved styling and interactivity
      const locationText = content.substring(loc.start, loc.end);
      parts.push(
        <span
          key={`loc-${idx}`}
          className={`${
            loc.coordinates
              ? "text-blue-600 dark:text-blue-300 font-medium bg-blue-50 dark:bg-blue-900/20 px-1.5 py-0.5 rounded-md"
              : "text-gray-400 bg-gray-50 dark:bg-gray-700/50 px-1 rounded"
          } hover:bg-blue-100 dark:hover:bg-blue-800/30 pointer-events-auto`}
          onClick={(e) => {
            e.stopPropagation();
            focusLocationOnMap(loc);
          }}
          title={
            loc.fullName ||
            (loc.coordinates ? `View ${loc.name} on map` : "Location not found")
          }
          style={{ cursor: 'pointer' }}
        >
          {locationText}
        </span>
      );

      lastIndex = loc.end;
    });

    // Add any remaining text
    if (lastIndex < content.length) {
      parts.push(<span key="text-end">{content.substring(lastIndex)}</span>);
    }

    return (
      <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
        {parts}
      </div>
    );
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

                {/* Update the content area to handle interactions better */}
                <div className="mt-4 flex-grow flex flex-col">
                  <label className="input-label block mb-2">CONTENT</label>
                  <div className="relative w-full flex-grow bg-slate-50 dark:bg-slate-700 rounded overflow-hidden">
                    {/* Hidden textarea that captures actual input */}
                    <textarea
                      ref={textareaRef}
                      className="absolute inset-0 p-4 text-sm text-transparent caret-slate-950 dark:caret-white outline-none bg-transparent z-10"
                      placeholder="Write your note content here. Use @Location to tag specific places (e.g. @Paris)"
                      value={content}
                      onChange={handleContentChange}
                      style={{ minHeight: "250px", resize: "none" }}
                    />

                    {/* Visible styled content layer with pointer events for locations */}
                    <div
                      className="w-full h-full p-4 text-sm text-slate-950 dark:text-white"
                      style={{ minHeight: "250px", pointerEvents: "none" }}
                      onClick={(e) => {
                        // Focus the textarea when clicking the container, but not when clicking a location
                        if (e.target === e.currentTarget) {
                          textareaRef.current?.focus();
                        }
                      }}
                    >
                      {content ? (
                        <StyledContent />
                      ) : (
                        <span className="text-slate-400">
                          Write your note content here. Use @Location to tag
                          specific places (e.g. @Paris)
                        </span>
                      )}
                    </div>

                    {/* Autocomplete dropdown */}
                    <MapHelper.SuggestionsDropdown
                      visible={autocompleteVisible}
                      suggestions={suggestions}
                      textareaRef={textareaRef}
                      position={autocompletePosition}
                      onSelect={insertLocationSuggestion}
                    />
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div className="">
                    <label className="input-label block mb-2">TAGS</label>
                    <TagInput tags={tags} setTags={setTags} />
                  </div>

                  {/* Save button */}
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
            className="overflow-auto h-full"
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
            <div className="h-[calc(100vh-180px)]">
              {activeTab === "map" && (
                <MapHelper.MapView
                  isLoaded={isLoaded}
                  mapCenter={mapCenter}
                  mapZoom={mapZoom}
                  locations={detectedLocations}
                />
              )}
              {activeTab === "calendar" && (
                <div className="flex items-center justify-center h-full text-slate-400 dark:text-slate-500">
                  <p>Calendar view will be implemented here</p>
                </div>
              )}
              {activeTab === "chat" && (
                <div className="flex items-center justify-center h-full text-slate-400 dark:text-slate-500">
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
    </>
  );
};

export default NotePage;
