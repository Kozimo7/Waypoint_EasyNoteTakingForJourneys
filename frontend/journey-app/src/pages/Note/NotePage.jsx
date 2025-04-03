import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import Toast from "../../components/ToastMessage/Toast";
import axiosInstance from "../../utils/axiosInstance";
import TagInput from "../../components/Input/TagInput";
import { MdDragHandle, MdSave } from "react-icons/md";
import LocationModal from "../../components/Modals/LocationModal";
import {
  MdOutlineLocationOn,
  MdOutlineCalendarToday,
  MdOutlineAccessTime,
} from "react-icons/md";
import DatePicker from "../../components/Pickers/DatePicker";
import TimePicker from "../../components/Pickers/TimePicker";
import MapView from "../../components/SidePanel/Map/MapView";
import CalendarView from "../../components/SidePanel/Calendar/CalendarView";
import ChatView from "../../components/SidePanel/Chat/ChatView";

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
  const [splitPosition, setSplitPosition] = useState(60);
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

  // Toast state
  const [showToastMsg, setShowToastMsg] = useState({
    isShown: false,
    message: "",
    type: "add",
  });

  const isEditMode = id !== "new";

  // Additional state variables
  const [previewKey, setPreviewKey] = useState(0);
  const [colorIndex, setColorIndex] = useState(0);
  const [suggestionType, setSuggestionType] = useState(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [currentRouteDay, setCurrentRouteDay] = useState(null);

  // Initial values for change detection
  const [initialTitle, setInitialTitle] = useState("");
  const [initialContent, setInitialContent] = useState("");
  const [initialTags, setInitialTags] = useState([]);
  const [initialIsPinned, setInitialIsPinned] = useState(false);
  const [initialColorIndex, setInitialColorIndex] = useState(0);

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

      // Limit the split position between 40% and 60%
      if (newSplitPosition >= 40 && newSplitPosition <= 60) {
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

  // Force preview content to re-render when route information changes
  useEffect(() => {
    if (mapViewRef.current?.getRouteInformation()) {
      setPreviewKey((prevKey) => prevKey + 1);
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
          setColorIndex(
            typeof note.colorIndex === "number" ? note.colorIndex : 0
          );

          // Store initial values for change detection
          setInitialTitle(note.title);
          setInitialContent(note.content);
          setInitialTags(note.tags || []);
          setInitialIsPinned(note.isPinned || false);
          setInitialColorIndex(
            typeof note.colorIndex === "number" ? note.colorIndex : 0
          );
        } else {
          navigate("/dashboard");
        }
      }
    } catch (error) {
      if (error.response?.status === 401) {
      setError("Failed to load note. Please try again.");
      }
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
        if (error.response?.status === 401) {
        setError("Failed to update pin status. Please try again.");
        setIsPinned(!pinValue);
        }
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

    // In edit mode, check if anything actually changed before saving
    if (isEditMode) {
      const originalNote = {
        title: initialTitle, // You would need to store the initial values when loading the note
        content: initialContent,
        tags: initialTags,
        isPinned: initialIsPinned,
        colorIndex: initialColorIndex
      };
      
      const currentNote = {
        title,
        content,
        tags,
        isPinned,
        colorIndex
      };
      
      // Compare if note data is identical
      const hasNoChanges = 
        originalNote.title === currentNote.title &&
        originalNote.content === currentNote.content &&
        JSON.stringify(originalNote.tags) === JSON.stringify(currentNote.tags) &&
        originalNote.isPinned === currentNote.isPinned &&
        originalNote.colorIndex === currentNote.colorIndex;
      
      if (hasNoChanges) {
        showToastMessage("No changes to save", "info");
        return;
      }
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

    // Check if user just pressed Enter or added a new line
    const prevChar = cursorPos > 0 ? newContent[cursorPos - 1] : "";
    if (prevChar === "\n") {
      // Close suggestions when entering a new line
      setShowLocationSuggestions(false);
      setSuggestionType(null);
      setShowDatePicker(false);
      setShowTimePicker(false);
      return;
    }

    // Check if we just typed a space after a closing bracket to close popups
    if (prevChar === " ") {
      const textBeforeCursor = newContent.substring(0, cursorPos - 1);
      // Check if the space comes after a completed tag
      if (textBeforeCursor.match(/\}$/)) {
        // Close all suggestion popups when a space is added after a completed tag
        setShowLocationSuggestions(false);
        setSuggestionType(null);
        setShowDatePicker(false);
        setShowTimePicker(false);
        return;
      }
    }

    // Extract the text from the current line up to the cursor
    const textBeforeCursor = newContent.substring(0, cursorPos);
    const currentLineStart = textBeforeCursor.lastIndexOf("\n") + 1;
    const currentLine = textBeforeCursor.substring(currentLineStart);

    // Check for location mentions (@)
    const atIndex = currentLine.lastIndexOf("@");
    if (atIndex !== -1 && cursorPos > currentLineStart + atIndex) {
      // Check if we're inside a completed tag
      const textFromSymbolToCursor = currentLine.substring(
        atIndex,
        currentLine.length
      );
      const hasCompleteBrackets =
        textFromSymbolToCursor.includes("{") &&
        textFromSymbolToCursor.includes("}");

      if (hasCompleteBrackets) {
        // If we're typing after a completed tag, don't show suggestions
        setShowLocationSuggestions(false);
        setSuggestionType(null);
        return;
      }

      const term = currentLine.substring(atIndex + 1).trim();
      calculateCursorPosition(
        newContent,
        cursorPos,
        currentLineStart + atIndex
      );

      if (term.length > 0) {
        fetchLocationSuggestions(term);
        setShowLocationSuggestions(true);
        setSuggestionType("location");
        setShowDatePicker(false);
        setShowTimePicker(false);
      } else {
        setShowLocationSuggestions(false);
      }
      return;
    }

    // Check for date mentions (!)
    const exclamationIndex = currentLine.lastIndexOf("!");
    if (
      exclamationIndex !== -1 &&
      cursorPos > currentLineStart + exclamationIndex
    ) {
      // Check if we're inside a completed tag
      const textFromSymbolToCursor = currentLine.substring(
        exclamationIndex,
        currentLine.length
      );
      const hasCompleteBrackets =
        textFromSymbolToCursor.includes("{") &&
        textFromSymbolToCursor.includes("}");

      if (hasCompleteBrackets) {
        // If we're typing after a completed tag, don't show suggestions
        setShowDatePicker(false);
        setSuggestionType(null);
        return;
      }

      const term = currentLine.substring(exclamationIndex + 1).trim();
      calculateCursorPosition(
        newContent,
        cursorPos,
        currentLineStart + exclamationIndex
      );

      if (term.length >= 0) {
        // Instead of suggestions, show the calendar
        setShowLocationSuggestions(false);
        setShowDatePicker(true);
        setShowTimePicker(false);
        setSuggestionType("date");
      } else {
        setShowDatePicker(false);
      }
      return;
    }

    // Check for time mentions (#)
    const hashIndex = currentLine.lastIndexOf("#");
    if (hashIndex !== -1 && cursorPos > currentLineStart + hashIndex) {
      // Check if we're inside a completed tag
      const textFromSymbolToCursor = currentLine.substring(
        hashIndex,
        currentLine.length
      );
      const hasCompleteBrackets =
        textFromSymbolToCursor.includes("{") &&
        textFromSymbolToCursor.includes("}");

      if (hasCompleteBrackets) {
        // If we're typing after a completed tag, don't show suggestions
        setShowTimePicker(false);
        setSuggestionType(null);
        return;
      }

      const term = currentLine.substring(hashIndex + 1).trim();
      calculateCursorPosition(
        newContent,
        cursorPos,
        currentLineStart + hashIndex
      );

      if (term.length >= 0) {
        // Instead of suggestions, show the time picker
        setShowLocationSuggestions(false);
        setShowDatePicker(false);
        setShowTimePicker(true);
        setSuggestionType("time");
      } else {
        setShowTimePicker(false);
      }
      return;
    }

    // If we got here, no suggestions should be shown
    setShowLocationSuggestions(false);
    setSuggestionType(null);
    setShowDatePicker(false);
    setShowTimePicker(false);
  };

  // Helper function to calculate cursor position for dropdowns
  const calculateCursorPosition = (text, symbolPos) => {
    if (!textareaRef.current) return;
  
    const textarea = textareaRef.current;
    
    // Get the textarea's bounding rect relative to the viewport
    const textareaRect = textarea.getBoundingClientRect();
 
    // Get the line where the symbol is
    const symbolLineIndex = text.substring(0, symbolPos).split('\n').length - 1;

    // Get the symbol position within its line
    const symbolLineStart = text.substring(0, symbolPos).lastIndexOf('\n') + 1;
    const symbolPositionInLine = symbolPos - symbolLineStart;
    
    // Calculate approximate character width and line height
    const computedStyle = window.getComputedStyle(textarea);
    const fontSize = parseInt(computedStyle.fontSize);
    const lineHeight = parseInt(computedStyle.lineHeight) || Math.round(fontSize * 1.2);
    const charWidth = fontSize * 0.6; // Approximation for character width
    
    // Calculate the vertical position, accounting for scrolling
    const verticalPadding = parseInt(computedStyle.paddingTop);
    const top = textareaRect.top + (symbolLineIndex * lineHeight) - textarea.scrollTop + verticalPadding + window.scrollY;
    
    // Calculate the horizontal position
    const horizontalPadding = parseInt(computedStyle.paddingLeft);
    const left = textareaRect.left + (symbolPositionInLine * charWidth) + horizontalPadding + window.scrollX;
    
    // Set these coordinates for the popup
    setCursorCoordinates({ 
      top: top + lineHeight, // Position below the current line
      left: left
    });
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

    // Extract the text from the current line up to the cursor
    const textBeforeCursor = content.substring(0, cursorPosition);
    const currentLineStart = textBeforeCursor.lastIndexOf("\n") + 1;
    const currentLine = textBeforeCursor.substring(currentLineStart);

    switch (suggestionType) {
      case "location": {
        const atIndex = currentLine.lastIndexOf("@");
        if (atIndex === -1) return;

        // Get the absolute position of @ in the content
        const absoluteAtPosition = currentLineStart + atIndex;

        // Create the location tag
        let placeName = suggestion.description.split(",")[0].trim();
        const beforeText = content.substring(0, absoluteAtPosition);
        const afterText = content.substring(cursorPosition);
        const newContent = `${beforeText}@location{${placeName}}${afterText}`;

        setContent(newContent);
        setShowLocationSuggestions(false);
        setSuggestionType(null);

        // Set focus back to textarea
        setTimeout(() => {
          textareaRef.current.focus();
          const newCursorPos =
            absoluteAtPosition + `@location{${placeName}}`.length;
          textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
        }, 10);
        break;
      }

      case "date": {
        const exclamationIndex = currentLine.lastIndexOf("!");
        if (exclamationIndex === -1) return;

        // Get the absolute position of ! in the content
        const absoluteExclamationPosition = currentLineStart + exclamationIndex;

        // Create the date value
        let dateValue;
        switch (suggestion.id) {
          case "today":
            dateValue = new Date().toLocaleDateString();
            break;
          case "tomorrow": {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            dateValue = tomorrow.toLocaleDateString();
            break;
          }
          case "nextweek": {
            const nextWeek = new Date();
            nextWeek.setDate(nextWeek.getDate() + 7);
            dateValue = nextWeek.toLocaleDateString();
            break;
          }
          case "custom":
            dateValue = "Custom Date"; // User can edit this placeholder
            break;
          default:
            dateValue = suggestion.description || suggestion.id;
        }

        const beforeText = content.substring(0, absoluteExclamationPosition);
        const afterText = content.substring(cursorPosition);
        const newContent = `${beforeText}!date{${dateValue}}${afterText}`;

        setContent(newContent);
        setShowLocationSuggestions(false);
        setSuggestionType(null);

        // Set focus back to textarea
        setTimeout(() => {
          textareaRef.current.focus();
          const newCursorPos =
            absoluteExclamationPosition + `!date{${dateValue}}`.length;
          textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
        }, 10);
        break;
      }

      case "time": {
        const hashIndex = currentLine.lastIndexOf("#");
        if (hashIndex === -1) return;

        // Get the absolute position of # in the content
        const absoluteHashPosition = currentLineStart + hashIndex;

        // Create the time value
        let timeValue;
        switch (suggestion.id) {
          case "morning":
            timeValue = "9:00 AM";
            break;
          case "noon":
            timeValue = "12:00 PM";
            break;
          case "afternoon":
            timeValue = "3:00 PM";
            break;
          case "evening":
            timeValue = "6:00 PM";
            break;
          case "night":
            timeValue = "9:00 PM";
            break;
          case "custom":
            timeValue = "Custom Time"; // User can edit this placeholder
            break;
          default:
            timeValue = suggestion.description || suggestion.id;
        }

        const beforeText = content.substring(0, absoluteHashPosition);
        const afterText = content.substring(cursorPosition);
        const newContent = `${beforeText}#time{${timeValue}}${afterText}`;

        setContent(newContent);
        setShowLocationSuggestions(false);
        setSuggestionType(null);

        // Set focus back to textarea
        setTimeout(() => {
          textareaRef.current.focus();
          const newCursorPos =
            absoluteHashPosition + `#time{${timeValue}}`.length;
          textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
        }, 10);
        break;
      }

      default:
        // Should not get here, but just in case
        setShowLocationSuggestions(false);
        setSuggestionType(null);
    }
  };

  const handleLocationClick = (location) => {
    setSelectedLocation(location);
    setShowLocationModal(true);
  };

  // Function to highlight locations in the textarea with preserved whitespace
  const renderHighlightedContent = () => {
    if (!content) return [];

    // Get the locations from the map component
    const locations = mapViewRef.current?.getLocations?.() || [];

    const parts = [];
    let lastIndex = 0;
    
    // Create combined regex to match all special types
    const combinedRegex = /(@location\{([^}]+)\}|!date\{([^}]+)\}|#time\{([^}]+)\})/g;
    let match;
  
    // Get route information if available
    const routeInfo = mapViewRef.current?.getRouteInformation?.();
    
    // Determine the current section/day based on date position
    let currentSection = "before";
    if (currentRouteDay && currentRouteDay !== "All days" && currentRouteDay !== "Before trip") {
      currentSection = currentRouteDay;
    }
  
    // Debug information
    console.log("Current route day:", currentRouteDay);
    console.log("Route info:", routeInfo);
    
    while ((match = combinedRegex.exec(content)) !== null) {
      // Add text before the match with whitespace preserved
      if (match.index > lastIndex) {
        const textBefore = content.substring(lastIndex, match.index);
        parts.push(
          <span key={`text-${lastIndex}`} style={{ whiteSpace: "pre-wrap" }}>
            {textBefore}
          </span>
        );
      }
  
      const matchedText = match[0];
  
      // Handle date mentions - use this to determine current section
      if (matchedText.startsWith("!date")) {
        const dateValue = match[3];
        parts.push(
          <span
            key={`date-${match.index}`}
            className={`bg-orange-100 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400 font-medium px-1 py-0.5 rounded ${
              dateValue === currentRouteDay ? "ring-2 ring-orange-400 dark:ring-orange-500" : ""
            }`}
          >
            {dateValue}
          </span>
        );
        
        // Update the current section for subsequent locations
        currentSection = dateValue;
      }
      // Handle location mentions
      else if (matchedText.startsWith("@location")) {
        const locationName = match[2];
        
        // Find the corresponding location in the map data to get consistent naming
        const correspondingMapLocation = locations.find(loc => 
          loc.locationName === locationName || loc.name === locationName
        );
        
        // Use the preferred name (map name if available, otherwise original name)
        const displayName = correspondingMapLocation ? 
          (correspondingMapLocation.name || correspondingMapLocation.locationName) : 
          locationName;
        
        parts.push(
          <span
            key={`loc-${match.index}`}
            className="bg-blue-100 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400 font-medium px-1 py-0.5 rounded cursor-pointer"
            onClick={() => {
              handleLocationClick({
                locationName: displayName,
                placeId: correspondingMapLocation?.placeId || null,
              });
              setActiveTab("map");
              setTimeout(() => {
                if (mapViewRef.current) {
                  mapViewRef.current.highlightLocation({ locationName: displayName });
                }
              }, 100);
            }}
          >
            {displayName}
          </span>
        );
      
        // Add route information for locations...
        if (routeInfo && routeInfo.legs && routeInfo.total) {
          // Use the same displayName for route matching
          const isRelevantRoute = 
            currentRouteDay === undefined || 
            routeInfo.total.day === currentSection || 
            (currentRouteDay === "All days" && !routeInfo.total.day);
      
          if (isRelevantRoute) {
            const routeLeg = routeInfo.legs.find(leg => leg.from === displayName);
            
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
      }
      // Handle time mentions
      else if (matchedText.startsWith("#time")) {
        const timeValue = match[4];
        parts.push(
          <span
            key={`time-${match.index}`}
            className="bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-500 font-medium px-1 py-0.5 rounded"
          >
            {timeValue}
          </span>
        );
      }
  
      lastIndex = match.index + match[0].length;
    }
  
    // Add the remaining text with whitespace preserved
    if (lastIndex < content.length) {
      const textAfter = content.substring(lastIndex);
      parts.push(
        <span key={`text-${lastIndex}`} style={{ whiteSpace: "pre-wrap" }}>
          {textAfter}
        </span>
      );
    }
  
    return parts;
  };

  // Add this ref for the MapView component
  const mapViewRef = useRef(null);

  // Handle route changes from MapView component
  const handleRouteChange = (hasRoute, day) => {
    // If a route was created, show preview mode
    if (!showPreview && hasRoute) {
      setShowPreview(true);
    }
  
    // Store the day information in a state variable
    setCurrentRouteDay(day);
  
    // Force re-render of preview content
    setPreviewKey((prevKey) => prevKey + 1);
  };

  const handleDateSelect = (selectedDate) => {
    if (!textareaRef.current) return;

    // Extract the text from the current line up to the cursor
    const textBeforeCursor = content.substring(0, cursorPosition);
    const currentLineStart = textBeforeCursor.lastIndexOf("\n") + 1;
    const currentLine = textBeforeCursor.substring(currentLineStart);

    const exclamationIndex = currentLine.lastIndexOf("!");
    if (exclamationIndex === -1) return;

    // Get the absolute position of ! in the content
    const absoluteExclamationPosition = currentLineStart + exclamationIndex;

    // Create the date value
    const beforeText = content.substring(0, absoluteExclamationPosition);
    const afterText = content.substring(cursorPosition);
    const newContent = `${beforeText}!date{${selectedDate}}${afterText}`;

    setContent(newContent);
    setShowDatePicker(false);

    // Set focus back to textarea
    setTimeout(() => {
      textareaRef.current.focus();
      const newCursorPos =
        absoluteExclamationPosition + `!date{${selectedDate}}`.length;
      textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
    }, 10);
  };

  const handleTimeSelect = (selectedTime) => {
    if (!textareaRef.current) return;

    // Extract the text from the current line up to the cursor
    const textBeforeCursor = content.substring(0, cursorPosition);
    const currentLineStart = textBeforeCursor.lastIndexOf("\n") + 1;
    const currentLine = textBeforeCursor.substring(currentLineStart);

    const hashIndex = currentLine.lastIndexOf("#");
    if (hashIndex === -1) return;

    // Get the absolute position of # in the content
    const absoluteHashPosition = currentLineStart + hashIndex;

    // Create the time value
    const beforeText = content.substring(0, absoluteHashPosition);
    const afterText = content.substring(cursorPosition);
    const newContent = `${beforeText}#time{${selectedTime}}${afterText}`;

    setContent(newContent);
    setShowTimePicker(false);

    // Set focus back to textarea
    setTimeout(() => {
      textareaRef.current.focus();
      const newCursorPos =
        absoluteHashPosition + `#time{${selectedTime}}`.length;
      textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
    }, 10);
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
                          placeholder="Write your note content here... Use @ for locations, ! for dates, and # for times"
                          value={content}
                          onChange={handleContentChange}
                          style={{ minHeight: "250px", resize: "none" }}
                        />

                        {/* Location suggestions dropdown positioned below cursor line */}
                        {showLocationSuggestions && locationSuggestions.length > 0 && (
                          <div
                            className="fixed z-10 bg-white dark:bg-slate-700 shadow-lg rounded-md overflow-y-auto" // Changed to fixed
                            style={{
                              top: `${cursorCoordinates.top}px`,
                              left: `${cursorCoordinates.left}px`,
                              maxHeight: "200px",
                              width: "280px",
                            }}
                          >
                            {locationSuggestions.map((suggestion, index) => (
                              <div
                                key={
                                  suggestion.place_id ||
                                  suggestion.id ||
                                  `suggestion-${index}`
                                }
                                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-600 cursor-pointer border-b border-slate-100 dark:border-slate-600 last:border-0 flex items-center"
                                onClick={() =>
                                  selectLocationSuggestion(suggestion)
                                }
                              >
                                {suggestionType === "location" && (
                                  <MdOutlineLocationOn className="mr-2 text-blue-500" />
                                )}
                                {suggestionType === "date" && (
                                  <MdOutlineCalendarToday className="mr-2 text-orange-500" />
                                )}
                                {suggestionType === "time" && (
                                  <MdOutlineAccessTime className="mr-2 text-green-500" />
                                )}
                                <span>
                                  {suggestion.description || suggestion.id}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Date picker popup */}
                        <DatePicker
                          isOpen={showDatePicker}
                          onSelect={handleDateSelect}
                          onClose={() => setShowDatePicker(false)}
                          position={cursorCoordinates}
                        />

                        {/* Time picker popup */}
                        <TimePicker
                          isOpen={showTimePicker}
                          onSelect={handleTimeSelect}
                          onClose={() => setShowTimePicker(false)}
                          position={cursorCoordinates}
                        />
                      </>
                    )}
                  </div>

                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Tip: Type @ for locations, ! for dates, and # for times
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
            <div className="p-2">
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
                <div className="h-[calc(100vh-180px)]">
                  <CalendarView content={content} />
                </div>
              )}
              {activeTab === "chat" && (
                <div className="h-[calc(100vh-180px)]">
                  <ChatView />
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
