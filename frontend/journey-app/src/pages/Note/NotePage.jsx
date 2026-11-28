import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import Toast from "../../components/ToastMessage/Toast";
import axiosInstance from "../../utils/axiosInstance";
import TagInput from "../../components/Input/TagInput";
import LocationModal from "../../components/Modals/LocationModal";
import AttachmentViewerModal from "../../components/Modals/AttachmentViewerModal";
import {
  MdDragHandle,
  MdSave,
  MdOutlineLocationOn,
  MdOutlineCalendarToday,
  MdOutlineAccessTime,
  MdAdd,
  MdAttachFile,
  MdClose,
  MdImage,
  MdPictureAsPdf,
} from "react-icons/md";
import DatePicker from "../../components/Pickers/DatePicker";
import TimePicker from "../../components/Pickers/TimePicker";
import MapView from "../../components/SidePanel/Map/MapView";
import CalendarView from "../../components/SidePanel/Calendar/CalendarView";
import ChatView from "../../components/SidePanel/Chat/ChatView";
import ItineraryView from "../../components/SidePanel/Itinerary/ItineraryView";
import { getWeatherForecast } from "../../services/weatherService";
import { isWithinBusinessHours } from "../../utils/timeUtils";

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
  const [activeTab, setActiveTab] = useState("note");
  const [showPreview, setShowPreview] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const [showAttachments, setShowAttachments] = useState(false);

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

  // Weather data variables
  const [weatherData, setWeatherData] = useState({});
  const [isLoadingWeather, setIsLoadingWeather] = useState(false);
  const [showWeather, setShowWeather] = useState(false);
  const [fullWeatherResults, setFullWeatherResults] = useState([]);

  // Attachment-related states
  const [attachments, setAttachments] = useState([]);
  const [initialAttachments, setInitialAttachments] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [showAttachmentModal, setShowAttachmentModal] = useState(false);
  const [selectedAttachment, setSelectedAttachment] = useState(null);
  const fileInputRef = useRef(null);

  // State variables for pending attachments and deletions
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [pendingAttachmentDeletes, setPendingAttachmentDeletes] = useState([]);

  const [modalCloseHandler, setModalCloseHandler] = useState(
    () => () => setShowAttachmentModal(false)
  );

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

  useEffect(() => {
    if (mapViewRef.current?.getRouteInformation()) {
      setPreviewKey((prevKey) => prevKey + 1);
    }
  }, []);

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
      const response = await axiosInstance.get(`/get-note/${id}`);
      if (response.data && response.data.note) {
        const note = response.data.note;
        setTitle(note.title);
        setContent(note.content);
        setTags(note.tags || []);
        setIsPinned(note.isPinned);
        setColorIndex(note.colorIndex || 0);
        setAttachments(note.attachments || []);

        setPendingAttachments([]);
        setPendingAttachmentDeletes([]);

        setInitialTitle(note.title);
        setInitialContent(note.content);
        setInitialTags(note.tags || []);
        setInitialIsPinned(note.isPinned);
        setInitialColorIndex(note.colorIndex || 0);
        setInitialAttachments(note.attachments || []);
      }
    } catch (error) {
      console.error("Failed to fetch note details:", error);
      setError("Failed to load note details.");
    } finally {
      setIsLoading(false);
    }
  };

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

    const hasAttachmentChanges =
      pendingAttachments.length > 0 ||
      pendingAttachmentDeletes.length > 0 ||
      JSON.stringify(attachments) !== JSON.stringify(initialAttachments);

    if (isEditMode) {
      const hasContentChanged =
        title !== initialTitle ||
        content !== initialContent ||
        JSON.stringify(tags) !== JSON.stringify(initialTags) ||
        isPinned !== initialIsPinned ||
        colorIndex !== initialColorIndex;

      if (!hasContentChanged && !hasAttachmentChanges) {
        showToastMessage("No changes to save.", "info");
        return;
      }
    }

    const noteData = {
      title,
      content,
      tags,
      isPinned,
      colorIndex,
    };

    setIsLoading(true);
    setError("");

    try {
      let noteId = id;
      let response;

      // If only attachment changes and no content changes, consider a special case
      const onlyAttachmentChanges =
        isEditMode &&
        hasAttachmentChanges &&
        title === initialTitle &&
        content === initialContent &&
        JSON.stringify(tags) === JSON.stringify(initialTags) &&
        isPinned === initialIsPinned &&
        colorIndex === initialColorIndex;

      if (isEditMode && !onlyAttachmentChanges) {
        response = await axiosInstance.put(`/edit-note/${id}`, noteData);
      } else if (isEditMode && onlyAttachmentChanges) {
        response = { data: { error: false, note: { _id: id } } };
      } else {
        response = await axiosInstance.post("/add-note", noteData);
        if (response.data && !response.data.error) {
          noteId = response.data.note._id;
        }
      }

      if (response.data && !response.data.error) {
        if (pendingAttachments.length > 0) {
          setIsUploading(true);
          const formData = new FormData();
          pendingAttachments.forEach((attachment) => {
            formData.append("attachments", attachment.file);
          });

          try {
            const uploadResponse = await axiosInstance.post(
              `/notes/${noteId}/attachments`,
              formData,
              {
                headers: {
                  "Content-Type": "multipart/form-data",
                },
              }
            );

            if (uploadResponse.data && !uploadResponse.data.error) {
              setAttachments((prev) => [
                ...prev,
                ...uploadResponse.data.attachments,
              ]);
            }
          } catch (uploadError) {
            console.error("Upload error during save:", uploadError);
            setError(
              uploadError.response?.data?.message ||
                "Failed to upload attachments"
            );
          } finally {
            setIsUploading(false);
            setPendingAttachments([]);
          }
        }

        if (pendingAttachmentDeletes.length > 0) {
          const deletePromises = pendingAttachmentDeletes.map((fileId) =>
            axiosInstance
              .delete(`/notes/${noteId}/attachments/${fileId}`)
              .catch((err) =>
                console.error(`Failed to delete attachment ${fileId}:`, err)
              )
          );

          await Promise.allSettled(deletePromises);
          setPendingAttachmentDeletes([]);
        }

        let message;
        let type;

        if (!isEditMode) {
          message = "Note added successfully";
          type = "add";
        } else if (onlyAttachmentChanges) {
          message = "Attachments updated successfully";
          type = "edit";
        } else {
          message = "Note updated successfully";
          type = "edit";
        }

        showToastMessage(message, type);

        // Update initial states to reflect saved state
        setInitialTitle(title);
        setInitialContent(content);
        setInitialTags([...tags]);
        setInitialIsPinned(isPinned);
        setInitialColorIndex(colorIndex);

        if (!isEditMode) {
          navigate(`/note/${noteId}`, { replace: true });
        } else if (hasAttachmentChanges) {
          fetchNoteDetails();
        } else {
          setInitialAttachments([...attachments]);
        }
      }
    } catch (error) {
      setError(error.response?.data?.message || "Failed to save note.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddAttachmentClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const newPendingAttachments = Array.from(files).map((file) => ({
      id: `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      file: file,
      filename: file.name,
      contentType: file.type,
      isLocal: true,
    }));

    setPendingAttachments((prev) => [...prev, ...newPendingAttachments]);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDeleteAttachment = (attachmentId, isLocalAttachment = false) => {
    if (isLocalAttachment) {
      setPendingAttachments((prev) =>
        prev.filter((att) => att.id !== attachmentId)
      );

      showToastMessage("Pending attachment removed", "delete");
    } else {
      if (!pendingAttachmentDeletes.includes(attachmentId)) {
        setPendingAttachmentDeletes((prev) => [...prev, attachmentId]);
        
        showToastMessage("Attachment marked for deletion", "delete");
      }
    }
  };

  const handleViewAttachment = (attachment) => {
    if (!attachment.isLocal) {
      setSelectedAttachment(attachment);
      setShowAttachmentModal(true);
      return;
    }

    const file = attachment.file;
    const temporaryUrl = URL.createObjectURL(file);

    setSelectedAttachment({
      ...attachment,
      fileUrl: temporaryUrl, 
    });
    setShowAttachmentModal(true);

    const handleModalClose = () => {
      URL.revokeObjectURL(temporaryUrl);
      setShowAttachmentModal(false);
    };

    setModalCloseHandler(handleModalClose);
  };

  const handleContentChange = (e) => {
    const newContent = e.target.value;
    setContent(newContent);

    const cursorPos = e.target.selectionStart;
    setCursorPosition(cursorPos);

    const prevChar = cursorPos > 0 ? newContent[cursorPos - 1] : "";
    
    // Special case for newline - clear all suggestions
    if (prevChar === "\n") {
      setShowLocationSuggestions(false);
      setSuggestionType(null);
      setShowDatePicker(false);
      setShowTimePicker(false);
      return;
    }

    // Clear suggestions after typing a space following a closing brace
    if (prevChar === " ") {
      const textBeforeCursor = newContent.substring(0, cursorPos - 1);
      if (textBeforeCursor.match(/\}$/)) {
        setShowLocationSuggestions(false);
        setSuggestionType(null);
        setShowDatePicker(false);
        setShowTimePicker(false);
        return;
      }
    }

    // Check if the character immediately before cursor is a trigger character
    if (prevChar === "@") {
      calculateCursorPosition(newContent, cursorPos - 1);
      fetchLocationSuggestions(""); 
      setShowLocationSuggestions(true);
      setSuggestionType("location");
      setShowDatePicker(false);
      setShowTimePicker(false);
      return;
    }
    
    if (prevChar === "!") {
      calculateCursorPosition(newContent, cursorPos - 1);
      setShowLocationSuggestions(false);
      setShowDatePicker(true);
      setShowTimePicker(false);
      setSuggestionType("date");
      return;
    }
    
    if (prevChar === "#") {
      calculateCursorPosition(newContent, cursorPos - 1);
      setShowLocationSuggestions(false);
      setShowDatePicker(false);
      setShowTimePicker(true);
      setSuggestionType("time");
      return;
    }
    
    if (prevChar === "$") {
      calculateCursorPosition(newContent, cursorPos - 1);
      const fileOptions = [
        ...attachments.map(att => ({
          id: att.fileId,
          description: att.filename,
          attachment: att,
        })),
        ...pendingAttachments.map(att => ({
          id: att.id,
          description: `${att.filename} (pending)`,
          attachment: att,
          isPending: true,
        })),
      ];
      
      setLocationSuggestions(fileOptions);
      setShowLocationSuggestions(true);
      setSuggestionType("file");
      setShowDatePicker(false);
      setShowTimePicker(false);
      return;
    }

    // Check if we're typing after a trigger character (handling multi-character input)
    const textBeforeCursor = newContent.substring(0, cursorPos);
    const currentLineStart = textBeforeCursor.lastIndexOf("\n") + 1;
    const currentLine = textBeforeCursor.substring(currentLineStart);

    // For location suggestions (typing after @)
    const atIndex = currentLine.lastIndexOf("@");
    if (atIndex !== -1 && cursorPos > currentLineStart + atIndex + 1) {
      const textFromSymbolToCursor = currentLine.substring(atIndex, currentLine.length);
      
      // Check if we're between the opening and closing brackets
      if (textFromSymbolToCursor.includes("{") && !textFromSymbolToCursor.includes("}")) {
        return; 
      }
      
      // Check if we're after a complete tag
      if (textFromSymbolToCursor.includes("{") && textFromSymbolToCursor.includes("}")) {
        // Do nothing and let other symbols be checked
      } else {
        // We're typing after @ but haven't completed the tag yet
        const term = currentLine.substring(atIndex + 1).trim();
        calculateCursorPosition(newContent, cursorPos, currentLineStart + atIndex);
        
        if (term.length > 0) {
          fetchLocationSuggestions(term);
          setShowLocationSuggestions(true);
          setSuggestionType("location");
          setShowDatePicker(false);
          setShowTimePicker(false);
          return;
        }
      }
    }

    setShowLocationSuggestions(false);
    setSuggestionType(null);
    setShowDatePicker(false);
    setShowTimePicker(false);
  };

  const calculateCursorPosition = (text, symbolPos) => {
    if (!textareaRef.current) return;

    const textarea = textareaRef.current;

    const textareaRect = textarea.getBoundingClientRect();

    const symbolLineIndex = text.substring(0, symbolPos).split("\n").length - 1;

    const symbolLineStart = text.substring(0, symbolPos).lastIndexOf("\n") + 1;
    const symbolPositionInLine = symbolPos - symbolLineStart;

    const computedStyle = window.getComputedStyle(textarea);
    const fontSize = parseInt(computedStyle.fontSize);
    const lineHeight =
      parseInt(computedStyle.lineHeight) || Math.round(fontSize * 1.2);
    const charWidth = fontSize * 0.6;

    const verticalPadding = parseInt(computedStyle.paddingTop);
    const top =
      textareaRect.top +
      symbolLineIndex * lineHeight -
      textarea.scrollTop +
      verticalPadding +
      window.scrollY;

    const horizontalPadding = parseInt(computedStyle.paddingLeft);
    const left =
      textareaRect.left +
      symbolPositionInLine * charWidth +
      horizontalPadding +
      window.scrollX;

    setCursorCoordinates({
      top: top + lineHeight,
      left: left,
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

    const textBeforeCursor = content.substring(0, cursorPosition);
    const currentLineStart = textBeforeCursor.lastIndexOf("\n") + 1;
    const currentLine = textBeforeCursor.substring(currentLineStart);

    switch (suggestionType) {
      case "location": {
        const atIndex = currentLine.lastIndexOf("@");
        if (atIndex === -1) return;

        const absoluteAtPosition = currentLineStart + atIndex;

        let placeName = suggestion.description.split(",")[0].trim();
        const beforeText = content.substring(0, absoluteAtPosition);
        const afterText = content.substring(cursorPosition);
        const newContent = `${beforeText}@location{${placeName}}${afterText}`;

        setContent(newContent);
        setShowLocationSuggestions(false);
        setSuggestionType(null);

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

        const absoluteExclamationPosition = currentLineStart + exclamationIndex;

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
            dateValue = "Custom Date";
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

        const absoluteHashPosition = currentLineStart + hashIndex;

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
            timeValue = "Custom Time";
            break;
          default:
            timeValue = suggestion.description || suggestion.id;
        }

        const beforeText = content.substring(0, absoluteHashPosition);
        const afterText = content.substring(cursorPosition);
        const newContent = `${beforeText}#time{${timeValue}}${afterText}`;

        setContent(newContent);
        setShowTimePicker(false);
        setSuggestionType(null);

        setTimeout(() => {
          textareaRef.current.focus();
          const newCursorPos =
            absoluteHashPosition + `#time{${timeValue}}`.length;
          textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
        }, 10);
        break;
      }

      case "file": {
        const dollarIndex = currentLine.lastIndexOf("$");
        if (dollarIndex === -1) return;

        const absoluteDollarPosition = currentLineStart + dollarIndex;

        const fileValue = suggestion.description.split(" (pending)")[0];

        const beforeText = content.substring(0, absoluteDollarPosition);
        const afterText = content.substring(cursorPosition);
        const newContent = `${beforeText}$file{${fileValue}}${afterText}`;

        setContent(newContent);
        setShowLocationSuggestions(false);
        setSuggestionType(null);

        setTimeout(() => {
          textareaRef.current.focus();
          const newCursorPos =
            absoluteDollarPosition + `$file{${fileValue}}`.length;
          textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
        }, 10);
        break;
      }

      default:
        setShowLocationSuggestions(false);
        setSuggestionType(null);
    }
  };

  const handleLocationClick = (location) => {
    setSelectedLocation(location);
    setShowLocationModal(true);
  };

  const renderHighlightedContent = () => {
    if (!content) return [];

    const locations = mapViewRef.current?.getLocations?.() || [];

    const parts = [];
    let lastIndex = 0;

    // Regex to include file references and URLs
    const combinedRegex =
      /(@location\{([^}]+)\}|!date\{([^}]+)\}|#time\{([^}]+)\}|\$file\{([^}]+)\}|(https?:\/\/[^\s]+)|(www\.[^\s]+))/g;
    let match;

    const routeInfo = mapViewRef.current?.getRouteInformation?.();

    let currentSection = "before";
    if (
      currentRouteDay &&
      currentRouteDay !== "All days" &&
      currentRouteDay !== "Before trip"
    ) {
      currentSection = currentRouteDay;
    }

    const locationToRouteMap = {};
    if (
      routeInfo &&
      routeInfo.legs &&
      routeInfo.total &&
      routeInfo.total.day === "All days"
    ) {
      routeInfo.legs.forEach((leg) => {
        const fromName = leg.from.replace(/^\[[^\]]+\]\s*/, "");
        locationToRouteMap[fromName] = leg;
      });
    }

    let currentOpacity = 1;

    while ((match = combinedRegex.exec(content)) !== null) {
      if (match.index > lastIndex) {
        const textBefore = content.substring(lastIndex, match.index);
        parts.push(
          <span
            key={`text-${lastIndex}`}
            style={{ whiteSpace: "pre-wrap", opacity: currentOpacity }}
          >
            {textBefore}
          </span>
        );
      }

      const matchedText = match[0];

      // Handle direct URLs (http:// or https://)
      if (match[6]) {
        const url = match[6]; 
        parts.push(
          <a
            key={`url-${match.index}`}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-500 font-semibold hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {url}
          </a>
        );
      }
      // Handle www. URLs 
      else if (match[7]) {
        const wwwUrl = match[7]; 
        parts.push(
          <a
            key={`url-${match.index}`}
            href={`https://${wwwUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-500 font-semibold hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {wwwUrl}
          </a>
        );
      }
      else if (matchedText.startsWith("$file")) {
        const fileValue = match[5]; 

        const referencedAttachment = [
          ...attachments,
          ...pendingAttachments,
        ].find(
          (att) =>
            att.filename === fileValue ||
            att.id === fileValue ||
            att.fileId === fileValue
        );

        if (referencedAttachment) {
          const isPdf = referencedAttachment.contentType === "application/pdf";
          const isImage =
            referencedAttachment.contentType?.startsWith("image/");

          parts.push(
            <span
              key={`file-${match.index}`}
              className="inline-flex items-center bg-purple-100 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400 font-medium px-2 py-1 rounded mx-1 my-0.5 cursor-pointer hover:bg-purple-200 dark:hover:bg-purple-800/30"
              style={{ opacity: currentOpacity }}
              onClick={() => handleViewAttachment(referencedAttachment)}
            >
              {isImage ? (
                <MdImage className="h-4 w-4 mr-1.5" />
              ) : isPdf ? (
                <MdPictureAsPdf className="h-4 w-4 mr-1.5" />
              ) : (
                <MdAttachFile className="h-4 w-4 mr-1.5" />
              )}
              {fileValue}
              {referencedAttachment.isLocal && (
                <span className="ml-1 text-xs">(pending)</span>
              )}
            </span>
          );
        } else {
          // Handle missing file reference
          parts.push(
            <span
              key={`file-${match.index}`}
              className="inline-flex items-center bg-gray-100 text-gray-500 dark:bg-gray-800/30 dark:text-gray-400 font-medium px-2 py-1 rounded mx-1 my-0.5"
              style={{ opacity: currentOpacity }}
            >
              <MdAttachFile className="h-4 w-4 mr-1.5" />
              {fileValue} (not found)
            </span>
          );
        }
      }
      // Handle dates
      else if (matchedText.startsWith("!date")) {
        const dateValue = match[3];

        try {
          let dateObj;
          if (dateValue.includes("/")) {
            const [first, second, year] = dateValue.split("/");
            dateObj = new Date(`${year}-${second}-${first}`);
          } else {
            dateObj = new Date(dateValue);
          }

          const today = new Date();
          today.setHours(0, 0, 0, 0);

          const isPast = !isNaN(dateObj.getTime()) && dateObj < today;
          if (isPast) {
            currentOpacity = 0.7;
          } else {
            currentOpacity = 1;
          }
        } catch (e) {
          console.error("Date parsing error:", e);
        }

        const formattedDate = (() => {
          try {
            let parsedDate;
            if (dateValue.includes("/")) {
              const [first, second, year] = dateValue.split("/");
              if (parseInt(first) > 12) {
                return dateValue;
              } else {
                parsedDate = new Date(`${year}-${second}-${first}`);
              }
            } else {
              parsedDate = new Date(dateValue);
            }

            if (!isNaN(parsedDate.getTime())) {
              const day = parsedDate.getDate().toString().padStart(2, "0");
              const month = (parsedDate.getMonth() + 1)
                .toString()
                .padStart(2, "0");
              const year = parsedDate.getFullYear();
              return `${day}/${month}/${year}`;
            }
            return dateValue;
          } catch (e) {
            console.error("Date formatting error:", e);
            return dateValue;
          }
        })();

        parts.push(
          <span
            key={`date-${match.index}`}
            className={`inline-flex items-center bg-orange-100 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400 font-medium px-2 py-1 rounded mx-1 my-0.5 ${
              dateValue === currentRouteDay
                ? "ring-2 ring-orange-400 dark:ring-orange-500"
                : ""
            }`}
            style={{ opacity: currentOpacity }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4 mr-1.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            {formattedDate}
          </span>
        );

        currentSection = dateValue;
      }
      // Handle locations
      else if (matchedText.startsWith("@location")) {
        const locationName = match[2];

        const correspondingMapLocation = locations.find(
          (loc) =>
            loc.locationName === locationName || loc.name === locationName
        );

        const displayName = correspondingMapLocation
          ? correspondingMapLocation.name ||
            correspondingMapLocation.locationName
          : locationName;

        parts.push(
          <span
            key={`loc-${match.index}`}
            className="inline-flex items-center bg-blue-100 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400 font-medium px-2 py-1 rounded mx-1 my-0.5 cursor-pointer hover:bg-blue-200 dark:hover:bg-blue-800/30"
            style={{ opacity: currentOpacity }}
            onClick={() => {
              handleLocationClick({
                locationName: displayName,
                placeId: correspondingMapLocation?.placeId || null,
              });
              setActiveTab("map");
              setTimeout(() => {
                if (mapViewRef.current) {
                  mapViewRef.current.highlightLocation({
                    locationName: displayName,
                  });
                }
              }, 100);
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4 mr-1.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            {displayName}
          </span>
        );

        // Route info 
        if (routeInfo && routeInfo.legs && routeInfo.total) {
          let routeLeg = null;

          if (
            routeInfo.total.day === "All days" &&
            locationToRouteMap[displayName]
          ) {
            routeLeg = locationToRouteMap[displayName];
          } else {
            const isRelevantRoute =
              currentRouteDay === undefined ||
              routeInfo.total.day === currentSection ||
              routeInfo.total.day === "All days";

            if (isRelevantRoute) {
              routeLeg = routeInfo.legs.find(
                (leg) =>
                  leg.from.endsWith(displayName) || leg.from === displayName
              );
            }
          }

          if (routeLeg) {
            const destinationName = routeLeg.to.replace(/^\[[^\]]+\]\s*/, "");

            parts.push(
              <span
                key={`route-${match.index}`}
                className="inline-flex items-center bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-500 font-medium px-2 py-1 rounded mx-1 my-0.5"
                style={{ opacity: currentOpacity }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4 mr-1.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 8l4 4m0 0l-4 4m4-4H3"
                  />
                </svg>
                {destinationName}: {routeLeg.distance} ({routeLeg.duration})
              </span>
            );
          }
        }
      }
      // Handle times
      else if (matchedText.startsWith("#time")) {
        const timeValue = match[4];
        const timePosition = match.index;

        const isOpen = isWithinBusinessHours(timeValue);

        const timeElement = (
          <span
            key={`time-${match.index}`}
            className="inline-flex items-center bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-500 font-medium px-2 py-1 rounded mx-1 my-0.5"
            style={{ opacity: currentOpacity }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4 mr-1.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            {timeValue}

            {showPreview && !isOpen && (
              <span className="ml-2 bg-amber-400/45 text-amber-700 dark:bg-amber-900/30 dark:text-amber-500 text-xs px-2 py-0.5 rounded flex items-center">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-3 w-3 mr-0.5"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
                The location is closed at this hour!
              </span>
            )}
          </span>
        );

        const hasWeatherData = showWeather && weatherData[timePosition];

        if (hasWeatherData) {
          const data = weatherData[timePosition].weather;
          parts.push(
            <span
              key={`time-container-${match.index}`}
              className="inline-flex items-center flex-wrap gap-1 my-1"
              style={{ opacity: currentOpacity }}
            >
              {timeElement}
              <span className="inline-flex items-center bg-zinc-200 text-zinc-700 dark:bg-zinc-900/20 dark:text-zinc-400 font-medium px-2 py-1 rounded mx-1 my-0.5">
                {data.error ? (
                  <span className="text-red-500 text-xs flex items-center gap-1">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                    >
                      <path
                        fillRule="evenodd"
                        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                        clipRule="evenodd"
                      />
                    </svg>
                    {data.message || "Weather unavailable"}
                  </span>
                ) : (
                  <>
                    <img
                      src={`https://openweathermap.org/img/wn/${data.icon}.png`}
                      alt={data.description}
                      className="w-5 h-5 mr-1"
                    />
                    {data.temp !== null ? `${data.temp}°C ` : ""}
                    <span className="capitalize text-xs">
                      {"-" + data.description}
                    </span>
                    <span className="ml-1.5 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 text-xs px-1.5 py-0.5 rounded-full flex items-center">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-3 w-3 mr-0.5"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path d="M7 7V3H5v4H3l4 4 4-4H9V3H7v4z" />
                      </svg>
                      {data.precipitation !== undefined &&
                      data.precipitation !== null
                        ? `${data.precipitation}%`
                        : "0%"}
                    </span>
                    {data.note && (
                      <span
                        className="text-xs text-zinc-500 ml-1 cursor-help"
                        title={data.note}
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-3 w-3"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                      </span>
                    )}
                  </>
                )}
              </span>
            </span>
          );
        } else {
          parts.push(timeElement);
        }
      }

      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < content.length) {
      const textAfter = content.substring(lastIndex);
      parts.push(
        <span
          key={`text-${lastIndex}`}
          style={{ whiteSpace: "pre-wrap", opacity: currentOpacity }}
        >
          {textAfter}
        </span>
      );
    }

    return parts;
  };

  const mapViewRef = useRef(null);

  const handleRouteChange = (hasRoute, day) => {
    if (!showPreview && hasRoute) {
      setShowPreview(true);
    }

    setCurrentRouteDay(day);

    setPreviewKey((prevKey) => prevKey + 1);
  };

  const handleDateSelect = (selectedDate) => {
    if (!textareaRef.current) return;

    const textBeforeCursor = content.substring(0, cursorPosition);
    const currentLineStart = textBeforeCursor.lastIndexOf("\n") + 1;
    const currentLine = textBeforeCursor.substring(currentLineStart);

    const exclamationIndex = currentLine.lastIndexOf("!");
    if (exclamationIndex === -1) return;

    const absoluteExclamationPosition = currentLineStart + exclamationIndex;

    let formattedDate = selectedDate;
    if (selectedDate instanceof Date) {
      const day = selectedDate.getDate().toString().padStart(2, "0");
      const month = (selectedDate.getMonth() + 1).toString().padStart(2, "0");
      const year = selectedDate.getFullYear();
      formattedDate = `${day}/${month}/${year}`;
    }

    const beforeText = content.substring(0, absoluteExclamationPosition);
    const afterText = content.substring(cursorPosition);
    const newContent = `${beforeText}!date{${formattedDate}}${afterText}`;

    setContent(newContent);
    setShowDatePicker(false);

    setTimeout(() => {
      textareaRef.current.focus();
      const newCursorPos =
        absoluteExclamationPosition + `!date{${formattedDate}}`.length;
      textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
    }, 10);
  };

  const handleTimeSelect = (selectedTime) => {
    if (!textareaRef.current) return;

    const textBeforeCursor = content.substring(0, cursorPosition);
    const currentLineStart = textBeforeCursor.lastIndexOf("\n") + 1;
    const currentLine = textBeforeCursor.substring(currentLineStart);

    const hashIndex = currentLine.lastIndexOf("#");
    if (hashIndex === -1) return;

    const absoluteHashPosition = currentLineStart + hashIndex;

    const beforeText = content.substring(0, absoluteHashPosition);
    const afterText = content.substring(cursorPosition);
    const newContent = `${beforeText}#time{${selectedTime}}${afterText}`;

    setContent(newContent);
    setShowTimePicker(false);

    setTimeout(() => {
      textareaRef.current.focus();
      const newCursorPos =
        absoluteHashPosition + `#time{${selectedTime}}`.length;
      textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
    }, 10);
  };

  const fetchAllWeatherData = async () => {
    const newWeatherState = !showWeather;
    setShowWeather(newWeatherState);

    if (!newWeatherState) {
      setPreviewKey((prevKey) => prevKey + 1);
      return;
    }

    if (!showPreview) {
      setShowPreview(true);
    }

    setIsLoadingWeather(true);

    const mapLocations = mapViewRef.current?.getLocations?.() || [];

    const locationRegex = /@location\{([^}]+)\}/g;
    const timeRegex = /#time\{([^}]+)\}/g;

    const locationMatches = [...content.matchAll(locationRegex)].map(
      (match) => {
        const name = match[1];
        const mapLocation = mapLocations.find(
          (loc) => loc.locationName === name || loc.name === name
        );

        return {
          name,
          position: match.index,
          lat: mapLocation?.lat || mapLocation?.coordinates?.lat || null,
          lng: mapLocation?.lng || mapLocation?.coordinates?.lng || null,
          address:
            mapLocation?.address || mapLocation?.formattedAddress || null,
          coordinates:
            mapLocation?.coordinates ||
            (mapLocation?.lat && mapLocation?.lng
              ? { lat: mapLocation.lat, lng: mapLocation.lng }
              : null),
        };
      }
    );

    const timeMatches = [...content.matchAll(timeRegex)].map((match) => ({
      value: match[1],
      position: match.index,
    }));

    if (timeMatches.length === 0 || locationMatches.length === 0) {
      setIsLoadingWeather(false);
      showToastMessage(
        "No times or locations found in content. Add @location and #time tags.",
        "info"
      );
      return;
    }

    const timesToFetch = [];

    timeMatches.forEach((time) => {
      let closestLocation = null;
      let minDistance = Infinity;

      locationMatches.forEach((loc) => {
        const distance = Math.abs(time.position - loc.position);
        if (distance < minDistance && distance < 500) {
          minDistance = distance;
          closestLocation = loc;
        }
      });

      if (closestLocation) {
        const dateContext = getDateContextForTime(time.position);
        const timeContext = dateContext
          ? `${dateContext} ${time.value}`
          : time.value;

        timesToFetch.push({
          time: time.value,
          timeContext,
          location: {
            name: closestLocation.name,
            lat: closestLocation.lat,
            lng: closestLocation.lng,
            address: closestLocation.address,
            coordinates: closestLocation.coordinates,
          },
          timePosition: time.position,
          key: `${time.position}-${closestLocation.name}`,
        });
      }
    });

    if (timesToFetch.length === 0) {
      setIsLoadingWeather(false);
      showToastMessage(
        "No valid time-location pairs found. Place times and locations near each other.",
        "info"
      );
      return;
    }

    const weatherPromises = timesToFetch.map(async (item) => {
      try {
        const weather = await getWeatherForecast(
          item.location,
          item.timeContext
        );

        return {
          ...item,
          weather,
        };
      } catch (error) {
        console.error(
          `Error fetching weather for ${item.location.name} at ${item.time}:`,
          error
        );
        return {
          ...item,
          weather: {
            error: true,
            message: error.message || "Failed to fetch weather",
            icon: "50d",
          },
        };
      }
    });

    const weatherResults = await Promise.all(weatherPromises);

    setFullWeatherResults(weatherResults);

    console.log("Weather results:", weatherResults);

    const weatherDataMap = {};
    weatherResults.forEach((result) => {
      weatherDataMap[result.timePosition] = result;
    });

    setWeatherData(weatherDataMap);
    setIsLoadingWeather(false);

    if (weatherResults.every((result) => result.weather.error)) {
      showToastMessage(
        "Could not fetch weather data. Please check your API key.",
        "error"
      );
    } else {
      showToastMessage(
        `Weather data loaded for ${
          weatherResults.filter((r) => !r.weather.error).length
        } locations`,
        "info"
      );
      setPreviewKey((prevKey) => prevKey + 1);
    }
  };

  const getDateContextForTime = (timePosition) => {
    const dateRegex = /!date\{([^}]+)\}/g;
    const dateMatches = [...content.matchAll(dateRegex)];

    let closestDate = null;
    let minDistance = Infinity;

    dateMatches.forEach((match) => {
      const datePosition = match.index;
      if (datePosition < timePosition) {
        const distance = timePosition - datePosition;
        if (distance < minDistance) {
          minDistance = distance;
          closestDate = match[1];
        }
      }
    });

    return closestDate;
  };

  const handleExportToChatResponse = (text) => {
    setContent((prevContent) => {
      if (cursorPosition !== null) {
        const before = prevContent.substring(0, cursorPosition);
        const after = prevContent.substring(cursorPosition);
        return `${before}\n\n${text}\n\n${after}`;
      }
      return `${prevContent}\n\n${text}`;
    });

    showToastMessage("Chat response added to note", "info");
  };

  return (
    <>
      <Navbar userInfo={userInfo} />

      {/* Mobile Layout */}
      <div className="md:hidden flex flex-col h-[calc(100vh-64px)]">
        {/* Mobile Tabs - Always Visible */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 mx-2 mt-2 rounded-xl shadow-sm">
          <div className="flex overflow-x-auto border-b dark:border-slate-700">
            <button
              className={`flex-1 min-w-[68px] py-3 px-2 whitespace-nowrap text-center font-medium text-xs sm:text-sm ${
                activeTab === "note"
                  ? "text-primary border-b-2 border-primary"
                  : "text-slate-500 dark:text-slate-400"
              }`}
              onClick={() => setActiveTab("note")}
            >
              Note
            </button>
            <button
              className={`flex-1 min-w-[76px] py-3 px-2 whitespace-nowrap text-center font-medium text-xs sm:text-sm ${
                activeTab === "itinerary"
                  ? "text-primary border-b-2 border-primary"
                  : "text-slate-500 dark:text-slate-400"
              }`}
              onClick={() => setActiveTab("itinerary")}
            >
              Itinerary
            </button>
            <button
              className={`flex-1 min-w-[64px] py-3 px-2 whitespace-nowrap text-center font-medium text-xs sm:text-sm ${
                activeTab === "map"
                  ? "text-primary border-b-2 border-primary"
                  : "text-slate-500 dark:text-slate-400"
              }`}
              onClick={() => setActiveTab("map")}
            >
              Map
            </button>
            <button
              className={`flex-1 min-w-[76px] py-3 px-2 whitespace-nowrap text-center font-medium text-xs sm:text-sm ${
                activeTab === "calendar"
                  ? "text-primary border-b-2 border-primary"
                  : "text-slate-500 dark:text-slate-400"
              }`}
              onClick={() => setActiveTab("calendar")}
            >
              Calendar
            </button>
            <button
              className={`flex-1 min-w-[64px] py-3 px-2 whitespace-nowrap text-center font-medium text-xs sm:text-sm ${
                activeTab === "chat"
                  ? "text-primary border-b-2 border-primary"
                  : "text-slate-500 dark:text-slate-400"
              }`}
              onClick={() => setActiveTab("chat")}
            >
              Chat
            </button>
          </div>
        </div>

        {/* Tab Content - Full Screen */}
        <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 mx-2 my-2 rounded-xl shadow-sm overflow-hidden">
          <div className="p-3 sm:p-4 h-full flex flex-col">
            {/* Note Tab Content */}
            {activeTab === "note" && (
              <>
                {/* Title Section */}
                <div className="mb-2">
                  <label className="input-label block mb-1 text-xs">TITLE</label>
                  <input
                    type="text"
                    className="w-full text-lg sm:text-xl text-slate-950 dark:text-white outline-none bg-transparent border-b border-slate-200 dark:border-slate-700 pb-2"
                    placeholder="Note title..."
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>

                {/* Pin Toggle and Save Button */}
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center">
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
                  <button
                    className="flex items-center gap-1 px-2 py-1 bg-green-500 text-white text-xs rounded hover:bg-green-600 disabled:opacity-70"
                    onClick={saveNote}
                    disabled={isLoading}
                  >
                    <MdSave className="text-xs" />
                    {isLoading ? "Saving..." : isEditMode ? "Update" : "Save"}
                  </button>
                </div>

            {/* Content Section */}
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between mb-2">
                <label className="input-label text-xs">CONTENT</label>
                <div className="flex gap-1">
                  <button
                    onClick={fetchAllWeatherData}
                    disabled={isLoadingWeather}
                    className={`text-xs px-2 py-1 rounded flex items-center gap-1 ${
                      showWeather
                        ? "bg-blue-500 text-white"
                        : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {isLoadingWeather ? (
                      <>
                        <span className="inline-block animate-spin rounded-full h-3 w-3 border-t-2 border-b-2 border-blue-500"></span>
                        <span className="hidden sm:inline">Loading...</span>
                      </>
                    ) : (
                      <>
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-3 w-3 sm:h-4 sm:w-4"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                        >
                          <path d="M5.5 16a3.5 3.5 0 01-.369-6.98 4 4 0 117.753-1.977A4.5 4.5 0 1113.5 16h-8z" />
                        </svg>
                        <span className="hidden sm:inline">{showWeather ? "Hide Weather" : "Show Weather"}</span>
                      </>
                    )}
                  </button>
                  {activeTab === "map" && (
                    <button
                      onClick={fetchAllWeatherData}
                      disabled={isLoadingWeather}
                      className={`text-xs px-2 py-1 rounded flex items-center gap-1 ${
                        showWeather
                          ? "bg-blue-500 text-white"
                          : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {isLoadingWeather ? (
                        <>
                          <span className="inline-block animate-spin rounded-full h-3 w-3 border-t-2 border-b-2 border-blue-500"></span>
                          <span className="hidden sm:inline">Loading...</span>
                        </>
                      ) : (
                        <>
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-3 w-3 sm:h-4 sm:w-4"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path d="M5.5 16a3.5 3.5 0 01-.369-6.98 4 4 0 117.753-1.977A4.5 4.5 0 1113.5 16h-8z" />
                          </svg>
                          <span className="hidden sm:inline">{showWeather ? "Hide Weather" : "Show Weather"}</span>
                        </>
                      )}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setShowPreview(!showPreview);
                      if (showPreview === true && showWeather === true) {
                        setShowWeather(false);
                      }
                    }}
                    className={`text-xs px-2 py-1 rounded ${
                      showPreview
                        ? "bg-blue-500 text-white"
                        : "bg-slate-100 dark:bg-slate-600 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {showPreview ? "Edit" : "Preview"}
                  </button>
                </div>
              </div>

              {/* Text Area / Preview */}
              <div className="flex-1 min-h-0">
                {showPreview ? (
                  <div
                    key={previewKey}
                    className="w-full h-full text-sm text-slate-950 dark:text-white bg-slate-50 dark:bg-slate-700 p-3 rounded overflow-y-auto"
                  >
                    {renderHighlightedContent()}
                  </div>
                ) : (
                  <>
                    <textarea
                      ref={textareaRef}
                      className="w-full h-full text-sm text-slate-950 dark:text-white outline-none bg-slate-50 dark:bg-slate-700 p-3 rounded resize-none"
                      placeholder="Write your note content here... Use @ for locations, ! for dates, and # for times"
                      value={content}
                      onChange={handleContentChange}
                    />
                    
                    {/* Location suggestions and pickers */}
                    {showLocationSuggestions && locationSuggestions.length > 0 && (
                      <div className="fixed z-50 bg-white dark:bg-slate-700 shadow-lg rounded-md overflow-y-auto max-w-[90vw] border border-slate-200 dark:border-slate-600"
                        style={{
                          top: `${cursorCoordinates.top}px`,
                          left: `${Math.min(cursorCoordinates.left, window.innerWidth - 280)}px`,
                          maxHeight: "150px",
                          width: "250px",
                          pointerEvents: "auto",
                        }}
                      >
                        {locationSuggestions.map((suggestion, index) => (
                          <div
                            key={suggestion.place_id || suggestion.id || `suggestion-${index}`}
                            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-600 cursor-pointer border-b border-slate-100 dark:border-slate-600 last:border-0 flex items-center"
                            onClick={() => selectLocationSuggestion(suggestion)}
                            style={{ pointerEvents: "auto" }}
                          >
                            {suggestionType === "location" && <MdOutlineLocationOn className="mr-2 text-blue-500 flex-shrink-0" />}
                            {suggestionType === "date" && <MdOutlineCalendarToday className="mr-2 text-orange-500 flex-shrink-0" />}
                            {suggestionType === "time" && <MdOutlineAccessTime className="mr-2 text-green-500 flex-shrink-0" />}
                            {suggestionType === "file" && <MdAttachFile className="mr-2 text-purple-500 flex-shrink-0" />}
                            <span className="truncate text-sm">{suggestion.description || suggestion.id}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <DatePicker
                      isOpen={showDatePicker}
                      onSelect={handleDateSelect}
                      onClose={() => setShowDatePicker(false)}
                      position={cursorCoordinates}
                    />

                    <TimePicker
                      isOpen={showTimePicker}
                      onSelect={handleTimeSelect}
                      onClose={() => setShowTimePicker(false)}
                      position={cursorCoordinates}
                    />
                  </>
                )}
              </div>

              {/* Tips */}
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 space-y-1">
                <div>Tip: Type @ for locations, ! for dates, # for times, $ for files</div>
              </div>
            </div>

            {/* Tags Section - Toggleable */}
            <div className="mt-3">
              <div className="flex items-center justify-between mb-2">
                <label className="input-label text-xs">TAGS</label>
                <button
                  onClick={() => setShowTags(!showTags)}
                  className="text-xs px-2 py-1 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
                >
                  {showTags ? "Hide Tags" : "Show Tags"}
                  {tags.length > 0 && ` (${tags.length})`}
                </button>
              </div>
              {showTags && (
                <TagInput tags={tags} setTags={setTags} />
              )}
            </div>

            {/* Attachments Section - Toggleable */}
            <div className="mt-3">
              <div className="flex items-center justify-between mb-2">
                <label className="input-label text-xs">
                  ATTACHMENTS
                  {(attachments.length > 0 || pendingAttachments.length > 0) &&
                    ` (${attachments.filter(att => !pendingAttachmentDeletes.includes(att.fileId)).length + pendingAttachments.length})`}
                </label>
                <button
                  onClick={() => setShowAttachments(!showAttachments)}
                  className="text-xs px-2 py-1 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
                >
                  {showAttachments ? "Hide Attachments" : "Show Attachments"}
                </button>
              </div>
              {showAttachments && (
                <div className="space-y-2">
                  <button
                    onClick={handleAddAttachmentClick}
                    disabled={isUploading}
                    className="flex items-center gap-1 text-xs px-2 py-1.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded disabled:opacity-50 w-full justify-center"
                  >
                    {isUploading ? (
                      <>
                        <span className="inline-block animate-spin rounded-full h-3 w-3 border-t-2 border-b-2 border-blue-500"></span>
                        Uploading...
                      </>
                    ) : (
                      <>
                        <MdAttachFile className="text-sm" />
                        Add Files
                      </>
                    )
                  }
                  </button>
                  
                  <input
                    type="file"
                    ref={fileInputRef}
                    multiple
                    accept="image/*,application/pdf"
                    onChange={handleFileChange}
                    style={{ display: "none" }}
                  />
                  
                  {/* Display Attachments */}
                  {(attachments.length > 0 || pendingAttachments.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                      {attachments.map((att) => {
                        const isMarkedForDeletion = pendingAttachmentDeletes.includes(att.fileId);
                        return (
                          <div
                            key={att.fileId}
                            className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded cursor-pointer max-w-[120px] ${
                              isMarkedForDeletion 
                                ? "bg-red-100 dark:bg-red-900/30 opacity-60" 
                                : "bg-slate-100 dark:bg-slate-600"
                            }`}
                          >
                            {att.contentType?.startsWith("image/") ? (
                              <MdImage className="text-blue-500 flex-shrink-0 text-xs" />
                            ) : att.contentType === "application/pdf" ? (
                              <MdPictureAsPdf className="text-red-500 flex-shrink-0 text-xs" />
                            ) : (
                              <MdAttachFile className="flex-shrink-0 text-xs" />
                            )}
                            <span
                              className="truncate text-xs"
                              onClick={() => !isMarkedForDeletion && handleViewAttachment(att)}
                            >
                              {att.filename}
                            </span>
                            {isEditMode && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  isMarkedForDeletion
                                    ? setPendingAttachmentDeletes((prev) => prev.filter(id => id !== att.fileId))
                                    : handleDeleteAttachment(att.fileId, false);
                                }}
                                className="text-red-500 hover:text-red-700 flex-shrink-0"
                              >
                                <MdClose className="text-xs" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {pendingAttachments.map((att) => (
                        <div
                          key={att.tempId}
                          className="flex items-center gap-1.5 text-xs px-2 py-1 bg-blue-100 dark:bg-blue-900/30 rounded max-w-[120px]"
                        >
                          {att.file.type.startsWith("image/") ? (
                            <MdImage className="text-blue-500 flex-shrink-0 text-xs" />
                          ) : att.file.type === "application/pdf" ? (
                            <MdPictureAsPdf className="text-red-500 flex-shrink-0 text-xs" />
                          ) : (
                            <MdAttachFile className="flex-shrink-0 text-xs" />
                          )}
                          <span className="truncate text-xs">{att.file.name}</span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteAttachment(att.tempId, true);
                            }}
                            className="text-red-500 hover:text-red-700 flex-shrink-0"
                          >
                            <MdClose className="text-xs" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {error && <p className="text-red-500 text-sm mt-3">{error}</p>}
            </>
            )}

            {/* Map Tab Content */}
            {activeTab === "map" && (
              <div className="h-full">
                <MapView
                  ref={mapViewRef}
                  content={content}
                  onLocationClick={handleLocationClick}
                  onRouteChange={handleRouteChange}
                />
              </div>
            )}

            {/* Calendar Tab Content */}
            {activeTab === "calendar" && (
              <div className="h-full">
                <CalendarView
                  content={content}
                  weatherData={weatherData}
                  fullWeatherResults={fullWeatherResults}
                  noteId={id}
                />
              </div>
            )}

            {/* Chat Tab Content */}
            {activeTab === "chat" && (
              <div className="h-full">
                <ChatView 
                  onExportToNote={handleExportToChatResponse} 
                  noteId={id !== 'new' ? id : 'new-note'} 
                />
              </div>
            )}

            {/* Itinerary Tab Content */}
            {activeTab === "itinerary" && (
              <div className="h-full">
                <ItineraryView noteId={id} content={content} onExportToNote={handleExportToChatResponse} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Desktop Layout */}
      <div className="hidden md:flex flex-col px-2 h-[calc(100vh-64px)] pt-4">
        <div
          ref={splitPaneRef}
          className="flex flex-1 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 mx-4 mb-3 rounded-2xl shadow-sm overflow-hidden"
        >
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
                    id="pinned-desktop"
                    checked={isPinned}
                    onChange={handlePinToggle}
                    className="mr-2 cursor-pointer accent-primary"
                  />
                  <label
                    htmlFor="pinned-desktop"
                    className="text-sm cursor-pointer dark:text-white"
                  >
                    Pin this note
                  </label>
                </div>

                <div className="mt-4 flex-grow flex flex-col relative">
                  <div className="flex items-center mb-2 justify-between">
                    <label className="input-label">CONTENT</label>

                    <div className="flex gap-2">
                      {activeTab === "map" && (
                        <button
                          onClick={fetchAllWeatherData}
                          disabled={isLoadingWeather}
                          className={`text-xs px-2 py-1 rounded flex items-center gap-1 ${
                            showWeather
                              ? "bg-blue-500 text-white"
                              : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
                          }`}
                        >
                          {isLoadingWeather ? (
                            <>
                              <span className="inline-block animate-spin rounded-full h-3 w-3 border-t-2 border-b-2 border-blue-500 dark:border-blue-400 mr-1"></span>
                              Loading...
                            </>
                          ) : (
                            <>
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="h-4 w-4"
                                viewBox="0 0 20 20"
                                fill="currentColor"
                              >
                                <path d="M5.5 16a3.5 3.5 0 01-.369-6.98 4 4 0 117.753-1.977A4.5 4.5 0 1113.5 16h-8z" />
                              </svg>
                              {showWeather ? "Hide Weather" : "Show Weather"}
                            </>
                          )}
                        </button>
                      )}

                      <button
                        onClick={() => {
                          setShowPreview(!showPreview);
                          if (showPreview === true && showWeather === true) {
                            setShowWeather(false);
                          }
                        }}
                        className={`text-xs px-2 py-1 rounded flex items-center gap-1 ${
                          showPreview
                            ? "bg-blue-500 text-white"
                            : "bg-slate-100 dark:bg-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-500"
                        }`}
                      >
                        {showPreview ? "Edit Mode" : "Preview Mode"}
                      </button>
                    </div>
                  </div>

                  <div className="flex-grow relative">
                    {showPreview ? (
                      <div
                        key={previewKey}
                        className="w-full h-full text-sm text-slate-950 dark:text-white bg-slate-50 dark:bg-slate-700 p-4 rounded overflow-y-auto"
                        style={{ height: "575px", maxHeight: "650px" }}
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
                          style={{
                            minHeight: "250px",
                            maxHeight: "650px",
                            resize: "none",
                          }}
                        />

                        {showLocationSuggestions &&
                          locationSuggestions.length > 0 && (
                            <div
                              className="fixed z-50 bg-white dark:bg-slate-700 shadow-lg rounded-md overflow-y-auto border border-slate-200 dark:border-slate-600"
                              style={{
                                top: `${cursorCoordinates.top}px`,
                                left: `${cursorCoordinates.left}px`,
                                maxHeight: "200px",
                                width: "280px",
                                pointerEvents: "auto",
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
                                  style={{ pointerEvents: "auto" }}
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
                                  {suggestionType === "file" && (
                                    <MdAttachFile className="mr-2 text-purple-500" />
                                  )}
                                  <span>
                                    {suggestion.description || suggestion.id}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                        <DatePicker
                          isOpen={showDatePicker}
                          onSelect={handleDateSelect}
                          onClose={() => setShowDatePicker(false)}
                          position={cursorCoordinates}
                        />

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
                    Tip 1: Type @ for locations, ! for dates, # for times, and $
                    for files
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                    Tip 2: Weather works with nearby #time and @location tags
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div className="">
                    <label className="input-label block mb-2">TAGS</label>
                    <TagInput tags={tags} setTags={setTags} />
                  </div>
                </div>

                {/* Attachments Section */}
                <div className="mt-4">
                  <div className="flex items-center justify-between mb-2">
                    <label className="input-label">
                      ATTACHMENTS
                      {(attachments.length > 0 ||
                        pendingAttachments.length > 0) &&
                        ` (${
                          attachments.filter(
                            (att) =>
                              !pendingAttachmentDeletes.includes(att.fileId)
                          ).length + pendingAttachments.length
                        })`}
                    </label>
                    <button
                      className="flex items-center gap-1 px-4 py-2 bg-primary text-white text-sm rounded hover:bg-blue-600 disabled:opacity-70"
                      onClick={saveNote}
                      disabled={isLoading}
                    >
                      <MdSave className="text-lg" />
                      {isLoading ? "Saving..." : isEditMode ? "Update" : "Save"}
                    </button>
                  </div>
                  <button
                    onClick={handleAddAttachmentClick}
                    disabled={isUploading}
                    className="flex items-center gap-1 text-xs px-3 py-1.5 mb-2 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-50"
                  >
                    {isUploading ? (
                      <>
                        <span className="inline-block animate-spin rounded-full h-3 w-3 border-t-2 border-b-2 border-blue-500 dark:border-blue-400 mr-1"></span>
                        Uploading...
                      </>
                    ) : (
                      <>
                        <MdAttachFile className="text-sm" />
                        Add Files
                      </>
                    )}
                  </button>
                  
                  {/* Hidden file input */}
                  <input
                    type="file"
                    ref={fileInputRef}
                    multiple
                    accept="image/*,application/pdf"
                    onChange={handleFileChange}
                    style={{ display: "none" }}
                  />
                  
                  {/* Display Attachments */}
                  {attachments.length > 0 || pendingAttachments.length > 0 ? (
                    <div className="flex flex-wrap gap-2 mt-1">
                      {/* Show both active and deleted attachments */}
                      {attachments.map((att) => {
                        const isMarkedForDeletion = pendingAttachmentDeletes.includes(att.fileId);
                        return (
                          <div
                            key={att.fileId}
                            className={`flex items-center gap-2 text-xs px-2 py-1 rounded cursor-pointer
                              ${isMarkedForDeletion 
                                ? "bg-red-100 dark:bg-red-900/30 hover:bg-red-200 dark:hover:bg-red-800/40 opacity-60" 
                                : "bg-slate-100 dark:bg-slate-600 hover:bg-slate-200 dark:hover:bg-slate-500"
                              }`}
                          >
                            {att.contentType?.startsWith("image/") ? (
                              <MdImage className="text-blue-500 dark:text-blue-400" />
                            ) : att.contentType === "application/pdf" ? (
                              <MdPictureAsPdf className="text-red-500 dark:text-red-400" />
                            ) : (
                              <MdAttachFile />
                            )}
                            <span
                              className="truncate max-w-[150px]"
                              title={att.filename + (isMarkedForDeletion ? " (marked for deletion)" : "")}
                              onClick={() => !isMarkedForDeletion && handleViewAttachment(att)}
                            >
                              {att.filename}
                              {isMarkedForDeletion && (
                                <span className="text-red-600 dark:text-red-400 ml-1">(deletion pending)</span>
                              )}
                            </span>
                            {isEditMode && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  isMarkedForDeletion
                                    ? setPendingAttachmentDeletes((prev) => prev.filter(id => id !== att.fileId))
                                    : handleDeleteAttachment(att.fileId, false);
                                }}
                                className="ml-1 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                                title={isMarkedForDeletion ? "Restore Attachment" : "Delete Attachment"}
                              >
                                {isMarkedForDeletion ? (
                                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                                  </svg>
                                ) : (
                                  <MdClose size={14} />
                                )}
                              </button>
                            )}
                          </div>
                        );
                      })}

                      {/* Show pending attachments (locally stored, not yet uploaded) */}
                      {pendingAttachments.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center gap-2 text-xs bg-slate-100 dark:bg-slate-600 px-2 py-1 rounded cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-500 border border-dashed border-blue-300 dark:border-blue-700"
                        >
                          {att.contentType?.startsWith("image/") ? (
                            <MdImage className="text-blue-500 dark:text-blue-400" />
                          ) : att.contentType === "application/pdf" ? (
                            <MdPictureAsPdf className="text-red-500 dark:text-red-400" />
                          ) : (
                            <MdAttachFile />
                          )}
                          <span
                            className="truncate max-w-[150px]"
                            title={`${att.filename} (pending upload)`}
                          >
                            {att.filename}{" "}
                            <span className="text-blue-500 dark:text-blue-400">
                              (pending)
                            </span>
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteAttachment(att.id, true);
                            }}
                            className="ml-1 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                            title="Remove Pending Attachment"
                          >
                            <MdClose size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No attachments yet.
                    </p>
                  )
                  }
                </div>

                {error && <p className="text-red-500 text-sm mt-4">{error}</p>}
              </div>
            </div>
          </div>

          <div
            className="w-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-primary/30 dark:hover:bg-primary/40 cursor-col-resize flex items-center justify-center transition-colors"
            onMouseDown={() => setIsDragging(true)}
          >
            <MdDragHandle className="text-slate-400 dark:text-slate-500" />
          </div>

          <div
            className="overflow-auto"
            style={{ width: `${100 - splitPosition}%` }}
          >
            <div className="flex border-b dark:border-slate-700 sticky top-0 bg-white dark:bg-slate-800 z-10">
              <button
                className={`flex-1 py-3 text-center font-medium text-sm ${
                  activeTab === "itinerary"
                    ? "text-primary border-b-2 border-primary"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
                }`}
                onClick={() => setActiveTab("itinerary")}
              >
                Itinerary
              </button>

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
                  <CalendarView
                    content={content}
                    weatherData={weatherData}
                    fullWeatherResults={fullWeatherResults}
                    noteId={id} // Pass the current note ID
                  />
                </div>
              )}
              {activeTab === "chat" && (
                <div className="h-[calc(100vh-180px)]">
                  <ChatView 
                    onExportToNote={handleExportToChatResponse} 
                    noteId={id !== 'new' ? id : 'new-note'} 
                  />
                </div>
              )}
              {activeTab === "itinerary" && (
                <div className="h-[calc(100vh-180px)]">
                  <ItineraryView noteId={id} content={content} onExportToNote={handleExportToChatResponse} />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="fixed top-4 sm:top-8 right-2 sm:right-8 z-50 max-w-[calc(100vw-1rem)]">
        <Toast
          isShown={showToastMsg.isShown}
          message={showToastMsg.message}
          type={showToastMsg.type}
          onClose={handleCloseToast}
        />
      </div>

      <LocationModal
        isOpen={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        location={selectedLocation}
      />

      <AttachmentViewerModal
        isOpen={showAttachmentModal}
        onClose={modalCloseHandler}
        attachment={selectedAttachment}
      />
    </>
  );
};

export default NotePage;
