import React, { useState, useEffect, useRef } from "react";
import {
  MdChevronLeft,
  MdChevronRight,
  MdLocationOn,
  MdAccessTime,
  MdClose,
  MdAttachFile,
  MdImage,
  MdPictureAsPdf,
  MdOutlineEventNote, // Added for event icon
  MdOutlineAdd, // Added for add button
} from "react-icons/md";
import { isWithinBusinessHours } from "../../../utils/timeUtils";
import { parseICSFile, formatEventDate, formatEventTime, parseEventDescription } from "../../../utils/calendarInvite";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const CalendarModal = ({ isOpen, onClose, dateInfo, fullWeatherResults = []}) => {
  const [weatherData, setWeatherData] = useState({});
  const [isLoadingWeather, setIsLoadingWeather] = useState(false);
  
  const modalRef = useRef(null);

  // Fetch weather data when the modal opens
  useEffect(() => {
    if (isOpen && dateInfo && dateInfo.times && dateInfo.times.length > 0 && 
        dateInfo.locations && dateInfo.locations.length > 0) {
      
      // Use existing data from fullWeatherResults first before fetching
      fetchModalWeatherData();
    }
  }, [isOpen, dateInfo, fullWeatherResults]);

  // Function to fetch or reuse weather data
  const fetchModalWeatherData = async () => {
    setIsLoadingWeather(true);
    
    const times = dateInfo.times || [];
    const locations = dateInfo.locations || [];

    console.log("Using weather data for times:", times, "and locations:", locations);
    
    if (times.length === 0 || locations.length === 0) {
      setIsLoadingWeather(false);
      return;
    }
    
    // Create result object to store weather data
    const weatherResults = {};
    
    // First check if we can find matches in fullWeatherResults
    if (fullWeatherResults && fullWeatherResults.length > 0) {
      times.forEach((time) => {
        // Try to find this time in fullWeatherResults
        for (const result of fullWeatherResults) {
          // Check if this result is for the current time
          if (result.time === time) {
            // Check if the location is one we're interested in
            if (locations.includes(result.location.name)) {
              weatherResults[time] = {
                weather: result.weather,
                location: result.location.name
              };
              break; // Found a match, no need to continue searching
            }
          }
        }
      });
    }
    
    setWeatherData(weatherResults);
    setIsLoadingWeather(false);
  };

  // Handle outside click
  const handleOutsideClick = (e) => {
    if (modalRef.current && !modalRef.current.contains(e.target)) {
      onClose();
    }
  };
  
  // Add/remove event listener
  useEffect(() => {
    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isOpen, onClose]);
  
  if (!isOpen) return null;
  
  const formatDate = (dateStr) => {
    try {
      // Handle common date formats
      let date;

      // First check if it's in DD/MM/YYYY format
      if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateStr)) {
        const parts = dateStr.split("/");
        // Always interpret as DD/MM/YYYY
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const year = parseInt(parts[2], 10);

        date = new Date(year, month, day);
      } else {
        // For other formats, try standard parsing
        date = new Date(dateStr);
      }

      // If we have a valid date, format it
      if (!isNaN(date.getTime())) {
        return date.toLocaleDateString(undefined, {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        });
      }

      // If all parsing attempts fail, return the original string
      return dateStr;
    } catch (err) {
      console.error("Error formatting date:", err);
      return dateStr;
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div
        ref={modalRef}
        className="bg-white dark:bg-slate-800 rounded-lg shadow-lg w-full max-w-md"
      >
        <div className="flex items-center justify-between border-b dark:border-slate-700 p-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {formatDate(dateInfo.dateString)}
          </h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-500 dark:hover:text-slate-300"
          >
            <MdClose size={24} />
          </button>
        </div>

        <div className="p-4">
          {dateInfo.times && dateInfo.times.length > 0 && (
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-red-600 dark:text-red-400 mb-2 flex items-center">
                <MdAccessTime className="mr-1" /> Times
              </h3>
              <ul className="space-y-3 pl-2">
                {dateInfo.times.map((time, idx) => {
                  // Check if time is within business hours
                  const isOpen = isWithinBusinessHours(time);
                  
                  return (
                    <li
                      key={idx}
                      className="text-sm"
                    >
                      <div className="flex items-center flex-wrap">
                        <div className="flex items-center">
                          <span className="h-2 w-2 rounded-full bg-red-500 mr-2"></span>
                          <span className="text-slate-600 dark:text-slate-400">{time}</span>
                        </div>
                        
                        {/* Add warning if outside business hours */}
                        {!isOpen && (
                          <span className="ml-2 bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-500 text-xs px-2 py-0.5 rounded-full flex items-center">
                            <svg 
                              xmlns="http://www.w3.org/2000/svg" 
                              className="h-3 w-3 mr-0.5" 
                              viewBox="0 0 20 20" 
                              fill="currentColor"
                            >
                              <path 
                                fillRule="evenodd" 
                                d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" 
                                clipRule="evenodd" 
                              />
                            </svg>
                            The location is closed at this hour
                          </span>
                        )}
                      </div>
                      
                      {/* Weather data for this time */}
                      {weatherData[time] && (
                        <div className="ml-4 mt-1">
                          <span className="inline-flex items-center bg-zinc-200 text-zinc-700 dark:bg-zinc-900/20 dark:text-zinc-400 font-medium px-2 py-1 rounded my-0.5 text-xs">
                            {weatherData[time].weather.error ? (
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
                                {weatherData[time].weather.message || "Weather unavailable"}
                              </span>
                            ) : (
                              <>
                                <img
                                  src={`https://openweathermap.org/img/wn/${weatherData[time].weather.icon}.png`}
                                  alt={weatherData[time].weather.description}
                                  className="w-5 h-5 mr-1"
                                />
                                {weatherData[time].weather.temp !== null ? `${weatherData[time].weather.temp}°C ` : ""}
                                <span className="capitalize text-xs">
                                  {"-" + weatherData[time].weather.description}
                                </span>
                                <span className="ml-1.5 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 text-xs px-1.5 py-0.5 rounded-full flex items-center">
                                  <svg 
                                    xmlns="http://www.w3.org/2000/svg" 
                                    className="h-3 w-3 mr-0.5"
                                    viewBox="0 0 20 20"
                                    fill="currentColor"
                                  >
                                    <path 
                                      d="M7 7V3H5v4H3l4 4 4-4H9V3H7v4z"
                                    />
                                  </svg>
                                  {weatherData[time].weather.precipitation !== undefined && weatherData[time].weather.precipitation !== null ? 
                                    `${weatherData[time].weather.precipitation}%` : 
                                    "0%"
                                  }
                                </span>
                                {weatherData[time].weather.note && (
                                  <span
                                    className="text-xs text-zinc-500 ml-1 cursor-help"
                                    title={weatherData[time].weather.note}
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
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 ml-2">
                            {weatherData[time].location}
                          </span>
                        </div>
                      )}
                      {isLoadingWeather && !weatherData[time] && (
                        <div className="ml-4 mt-1 flex items-center text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-block animate-spin rounded-full h-3 w-3 border-t-2 border-b-2 border-blue-500 dark:border-blue-400 mr-2"></span>
                          Loading weather...
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {dateInfo.locations && dateInfo.locations.length > 0 && (
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-blue-600 dark:text-blue-400 mb-2 flex items-center">
                <MdLocationOn className="mr-1" /> Locations
              </h3>
              <ul className="space-y-1 pl-6">
                {dateInfo.locations.map((location, idx) => (
                  <li
                    key={idx}
                    className="text-sm text-slate-600 dark:text-slate-400 flex items-center"
                  >
                    <span className="h-2 w-2 rounded-full bg-blue-500 mr-2"></span>
                    {location}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {dateInfo.files && dateInfo.files.length > 0 && (
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-purple-600 dark:text-purple-400 mb-2 flex items-center">
                <MdAttachFile className="mr-1" /> Files
              </h3>
              <ul className="space-y-1 pl-6">
                {dateInfo.files.map((file, idx) => {
                  // Determine file type icon
                  let FileIcon = MdAttachFile;
                  if (file.toLowerCase().endsWith('.jpg') || 
                      file.toLowerCase().endsWith('.jpeg') || 
                      file.toLowerCase().endsWith('.png') || 
                      file.toLowerCase().endsWith('.gif')) {
                    FileIcon = MdImage;
                  } else if (file.toLowerCase().endsWith('.pdf')) {
                    FileIcon = MdPictureAsPdf;
                  }
                  
                  return (
                    <li
                      key={idx}
                      className="text-sm text-slate-600 dark:text-slate-400 flex items-center"
                    >
                      <span className="h-2 w-2 rounded-full bg-purple-500 mr-2"></span>
                      <span className="flex items-center gap-1">
                        <FileIcon className="text-purple-500 dark:text-purple-400" size={14} />
                        {file}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {dateInfo.contexts && dateInfo.contexts.length > 0 && (
            <div className="mt-4 border-t dark:border-slate-700 pt-4">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Context
              </h3>
              <div className="max-h-60 overflow-y-auto pr-2">
                {dateInfo.contexts.map((context, idx) => {
                  // Process context to colorize location, time, and file mentions
                  let processedContext = context;
                  
                  // Highlight locations in blue
                  dateInfo.locations && dateInfo.locations.forEach(location => {
                    if (processedContext.includes(location)) {
                      processedContext = processedContext.replace(
                        location,
                        `<span class="text-blue-600 dark:text-blue-400 font-medium">${location}</span>`
                      );
                    }
                  });
                  
                  // Highlight times in red
                  dateInfo.times && dateInfo.times.forEach(time => {
                    if (processedContext.includes(time)) {
                      processedContext = processedContext.replace(
                        time,
                        `<span class="text-red-600 dark:text-red-400 font-medium">${time}</span>`
                      );
                    }
                  });
                  
                  // Highlight files in purple
                  dateInfo.files && dateInfo.files.forEach(file => {
                    if (processedContext.includes(file)) {
                      processedContext = processedContext.replace(
                        file,
                        `<span class="text-purple-600 dark:text-purple-400 font-medium">${file}</span>`
                      );
                    }
                  });
                  
                  return (
                    <p
                      key={idx}
                      className="text-sm text-slate-600 dark:text-slate-400 mb-2"
                      dangerouslySetInnerHTML={{ __html: processedContext }}
                    />
                  );
                })}
              </div>
            </div>
          )}
          
          {(!dateInfo.times || dateInfo.times.length === 0) &&
            (!dateInfo.locations || dateInfo.locations.length === 0) &&
            (!dateInfo.files || dateInfo.files.length === 0) &&
            (!dateInfo.contexts || dateInfo.contexts.length === 0) && (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No detailed information found for this date.
              </p>
            )}
        </div>

        <div className="border-t dark:border-slate-700 p-4 flex justify-end">
          <button
            onClick={onClose}
            className="bg-primary text-white px-4 py-2 text-sm rounded hover:bg-blue-600"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

const CalendarView = ({ content, fullWeatherResults = [], noteId }) => {
  // Add a dependency on noteId for the localStorage key
  const eventsStorageKey = `importedCalendarEvents_${noteId || 'global'}`;
  
  // You can log it to verify it's working
  useEffect(() => {
    if (fullWeatherResults.length > 0) {
      console.log("Full weather results received in CalendarView:", fullWeatherResults);
    }
  }, [fullWeatherResults]);
  
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [dateEntries, setDateEntries] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDateInfo, setSelectedDateInfo] = useState(null);
  const [importedEvents, setImportedEvents] = useState([]);
  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const fileInputRef = useRef(null);

  // Load events from localStorage with the note-specific key
  useEffect(() => {
    const savedEvents = localStorage.getItem(eventsStorageKey);
    if (savedEvents) {
      try {
        // Parse the saved events
        const parsedEvents = JSON.parse(savedEvents);
        
        // Convert date strings back to Date objects
        const eventsWithDates = parsedEvents.map(event => ({
          ...event,
          // Convert string dates back to Date objects
          start: event.start ? new Date(event.start) : null,
          end: event.end ? new Date(event.end) : null
        }));
        
        setImportedEvents(eventsWithDates);
        console.log("Loaded events with fixed dates:", eventsWithDates);
      } catch (error) {
        console.error("Error loading saved events:", error);
      }
    }
  }, [eventsStorageKey]);

  // Save events to localStorage with the note-specific key
  useEffect(() => {
    if (importedEvents.length > 0) {
      localStorage.setItem(eventsStorageKey, JSON.stringify(importedEvents));
    } else {
      // Clean up empty lists
      localStorage.removeItem(eventsStorageKey);
    }
  }, [importedEvents, eventsStorageKey]);

  useEffect(() => {
    if (!content) return;

    console.log("Parsing content:", content);

    const extractedDateInfo = parseContentByDate(content);
    console.log("Extracted date info:", extractedDateInfo);

    setDateEntries(extractedDateInfo);
  }, [content]);

  // Handle file upload and parsing
  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".ics")) {
      alert("Please upload a valid .ics calendar file");
      return;
    }

    try {
      const content = await file.text();

      const eventData = parseICSFile(content);

      if (!eventData || !eventData.start || !eventData.end) {
        alert("Could not parse calendar event from the file");
        return;
      }

      const newEvent = {
        ...eventData,
        // Ensure these are Date objects
        start: eventData.start instanceof Date ? eventData.start : new Date(eventData.start),
        end: eventData.end instanceof Date ? eventData.end : new Date(eventData.end),
        id: `imported-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        importedAt: new Date().toISOString(),
        sourceFileName: file.name,
      };

      setImportedEvents((prev) => [...prev, newEvent]);

      setSelectedEvent(newEvent);
      setShowImportModal(true);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error("Error reading calendar file:", error);
      alert("Error reading calendar file. Please try again.");
    }
  };

  // Enhanced delete event handler
  const handleDeleteEvent = (eventId) => {
    console.log("Deleting event:", eventId);
    setImportedEvents((prev) => prev.filter((event) => event.id !== eventId));
    setShowImportModal(false);
  };

  // Handle modal closing with potential event deletion
  const handleModalClose = (eventIdToDelete) => {
    if (eventIdToDelete) {
      handleDeleteEvent(eventIdToDelete);
    } else {
      setShowImportModal(false);
    }
  };

  const parseContentByDate = (content) => {
    if (!content || typeof content !== "string") {
      console.error("Invalid content provided to CalendarView:", content);
      return [];
    }

    const dateRegex = /!date\{([^}]+)\}/g;
    const timeRegex = /#time\{([^}]+)\}/g;
    const locationRegex = /@location\{([^}]+)\}/g;
    const fileRegex = /\$file\{([^}]+)\}/g;

    const dateMatches = [...content.matchAll(dateRegex)];

    if (dateMatches.length === 0) {
      console.log("No date matches found in content");
      return [];
    }

    console.log(`Found ${dateMatches.length} date matches`);

    const result = [];

    for (let i = 0; i < dateMatches.length; i++) {
      const dateMatch = dateMatches[i];
      const dateString = dateMatch[1];
      const startPos = dateMatch.index + dateMatch[0].length;

      const endPos =
        i < dateMatches.length - 1 ? dateMatches[i + 1].index : content.length;

      const contextText = content.substring(startPos, endPos).trim();

      const timeMatches = [...contextText.matchAll(timeRegex)];
      const times = timeMatches.map((match) => match[1]);

      const locationMatches = [...contextText.matchAll(locationRegex)];
      const locations = locationMatches.map((match) => match[1]);

      const fileMatches = [...contextText.matchAll(fileRegex)];
      const files = fileMatches.map((match) => match[1]);

      let cleanContext = contextText
        .replace(timeRegex, (match, time) => time)
        .replace(locationRegex, (match, location) => location)
        .replace(fileRegex, (match, file) => file)
        .trim();

      const contexts = cleanContext
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0);

      try {
        let date = null;

        if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateString)) {
          const parts = dateString.split("/");
          const day = parseInt(parts[0], 10);
          const month = parseInt(parts[1], 10) - 1;
          const year = parseInt(parts[2], 10);

          if (
            day >= 1 &&
            day <= 31 &&
            month >= 0 &&
            month <= 11 &&
            year > 1900
          ) {
            date = new Date(year, month, day);
            console.log(
              `Parsed DD/MM/YYYY date: ${dateString} -> ${date.toDateString()}`
            );
          }
        } else {
          const standardDate = new Date(dateString);
          if (!isNaN(standardDate.getTime())) {
            date = standardDate;
            console.log(
              `Parsed standard date: ${dateString} -> ${date.toDateString()}`
            );
          }
        }

        if (date && !isNaN(date.getTime())) {
          result.push({
            dateString,
            date,
            times,
            locations,
            files,
            contexts,
          });
        } else {
          console.log(`Failed to parse date: ${dateString}`);
          result.push({
            dateString,
            date: null,
            times,
            locations,
            files,
            contexts,
          });
        }
      } catch (err) {
        console.error(`Error parsing date ${dateString}:`, err);
        result.push({
          dateString,
          date: null,
          times,
          locations,
          files,
          contexts,
        });
      }
    }

    return result;
  };

  const prevMonth = () => {
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)
    );
  };

  const nextMonth = () => {
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)
    );
  };

  const handleDayClick = (dayEntries) => {
    if (dayEntries && dayEntries.length > 0) {
      const combinedInfo = {
        dateString: dayEntries[0].dateString,
        times: dayEntries.flatMap((entry) => entry.times || []),
        locations: dayEntries.flatMap((entry) => entry.locations || []),
        files: dayEntries.flatMap((entry) => entry.files || []),
        contexts: dayEntries.flatMap((entry) => entry.contexts || []),
      };

      setSelectedDateInfo(combinedInfo);
      setModalOpen(true);
    }
  };

  const handleAddEventClick = () => {
    fileInputRef.current?.click();
  };

  const getEventsForDay = (day, month, year) => {
  return importedEvents.filter(event => {
    if (!event.start) return false;
    
    // Create date objects in the local timezone, ignoring time component
    const startDate = new Date(event.start);
    const endDate = new Date(event.end);
    const currentDate = new Date(year, month, day);
    
    // Normalize all dates to start of day in local timezone to avoid time shifts
    const normalizeDate = (date) => {
      return new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
      ).setHours(0, 0, 0, 0);
    };
    
    const normalizedStart = normalizeDate(startDate);
    const normalizedEnd = normalizeDate(endDate);
    const normalizedCurrent = normalizeDate(currentDate);
    
    // Check if the normalized current date falls within the normalized event range
    return normalizedCurrent >= normalizedStart && normalizedCurrent <= normalizedEnd;
  });
};

  const renderCalendarHeader = () => {
    return (
      <div className="flex items-center justify-between mb-4 px-4">
        <button
          onClick={prevMonth}
          className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700"
        >
          <MdChevronLeft
            size={24}
            className="text-slate-600 dark:text-slate-300"
          />
        </button>

        <div className="text-xl font-semibold dark:text-white">
          {MONTHS[currentMonth.getMonth()]} {currentMonth.getFullYear()}
        </div>

        <button
          onClick={nextMonth}
          className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700"
        >
          <MdChevronRight
            size={24}
            className="text-slate-600 dark:text-slate-300"
          />
        </button>
      </div>
    );
  };

  const renderDaysOfWeek = () => {
    return (
      <div className="grid grid-cols-7 gap-1 mb-2">
        {DAYS.map((day) => (
          <div
            key={day}
            className="h-10 flex items-center justify-center text-sm font-medium text-slate-500 dark:text-slate-400"
          >
            {day}
          </div>
        ))}
      </div>
    );
  };

  const renderCalendarDays = () => {
    const month = currentMonth.getMonth();
    const year = currentMonth.getFullYear();

    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const mondayBasedFirstDay = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();

    const days = [];

    for (let i = 0; i < mondayBasedFirstDay; i++) {
      days.push(
        <div
          key={`empty-${i}`}
          className="h-24 border dark:border-slate-700 p-1 bg-slate-50 dark:bg-slate-800"
        />
      );
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const isToday =
        today.getDate() === day &&
        today.getMonth() === month &&
        today.getFullYear() === year;

      const dayEntries = dateEntries.filter((entry) => {
        if (!entry.date) return false;
        return (
          entry.date.getDate() === day &&
          entry.date.getMonth() === month &&
          entry.date.getFullYear() === year
        );
      });
      
      const dayEvents = getEventsForDay(day, month, year);
      
      const hasEntries = dayEntries.length > 0;
      const hasEvents = dayEvents.length > 0;
      const hasLocations = dayEntries.some(
        (entry) => (entry.locations || []).length > 0
      );
      const hasTimes = dayEntries.some(
        (entry) => (entry.times || []).length > 0
      );

      days.push(
        <div
          key={day}
          onClick={() => {
            if (hasEntries) handleDayClick(dayEntries);
            else if (hasEvents) handleEventClick(dayEvents[0]);
          }}
          className={`h-24 border dark:border-slate-700 p-1 ${
            isToday
              ? "bg-blue-50 dark:bg-blue-900/20"
              : "bg-white dark:bg-slate-700"
          } ${
            hasEntries || hasEvents
              ? "cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-600"
              : ""
          }`}
        >
          <div className="flex justify-between items-start">
            <span
              className={`text-sm font-medium p-1 rounded-full w-6 h-6 flex items-center justify-center ${
                isToday
                  ? "bg-primary text-white"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              {day}
            </span>

            {(hasEntries || hasEvents) && (
              <div className="flex space-x-1 mt-1 mr-1">
                {hasLocations && (
                  <div className="w-2 h-2 rounded-full bg-blue-500" />
                )}
                {hasTimes && (
                  <div className="w-2 h-2 rounded-full bg-red-500" />
                )}
                {hasEvents && (
                  <div className="w-2 h-2 rounded-full bg-green-500" />
                )}
              </div>
            )}
          </div>

          <div className="mt-1 overflow-hidden max-h-[calc(100%-24px)]">
            {dayEvents.slice(0, 1).map((event) => (
              <div
                key={event.id}
                className="text-xs px-1 py-0.5 mb-1 truncate bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400 rounded flex items-center"
                onClick={(e) => {
                  e.stopPropagation();
                  handleEventClick(event);
                }}
              >
                <MdOutlineEventNote className="mr-1 flex-shrink-0" size={12} />
                <span className="truncate">{event.summary}</span>
              </div>
            ))}
            
            {dayEntries.slice(0, dayEvents.length > 0 ? 1 : 2).map((entry, idx) => (
              <div
                key={`entry-${idx}`}
                className="text-xs px-1 py-0.5 mb-1 truncate bg-orange-100 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400 rounded"
              >
                {entry.times && entry.times[0]
                  ? `${entry.times[0]}${
                      entry.locations && entry.locations[0]
                        ? " · " + entry.locations[0]
                        : ""
                    }`
                  : entry.locations && entry.locations[0]
                  ? entry.locations[0]
                  : entry.dateString}
              </div>
            ))}
            
            {(dayEntries.length + dayEvents.length) > 
             ((dayEvents.length > 0) ? 2 : 2) && (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                +{(dayEntries.length + dayEvents.length) - 
                  ((dayEvents.length > 0) ? 2 : 2)} more
              </div>
            )}
          </div>
        </div>
      );
    }

    return days;
  };

  const handleEventClick = (event) => {
    setSelectedEvent(event);
    setShowImportModal(true);
  };

  const EventDetailsModal = ({ isOpen, onClose, event }) => {
    const modalRef = useRef(null);
    
    // Initialize state with empty object to avoid null reference errors
    const [parsedDetails, setParsedDetails] = useState({});
    
    // Parse event details when event changes
    useEffect(() => {
      if (event && event.description) {
        const details = parseEventDescription(event.description);
        setParsedDetails(details);
      }
    }, [event]);

    const handleOutsideClick = (e) => {
      if (modalRef.current && !modalRef.current.contains(e.target)) {
        onClose();
      }
    };

    useEffect(() => {
      console.log("Modal open state changed:", isOpen);
      if (event) console.log("Selected event:", event);
      
      if (isOpen) {
        document.addEventListener("mousedown", handleOutsideClick);
      }
      return () => {
        document.removeEventListener("mousedown", handleOutsideClick);
      };
    }, [isOpen, event]);

    // Return null after the hook declarations
    if (!isOpen || !event) return null;

    // Format dates safely
    const formatSafeDate = (dateObj) => {
      if (!dateObj || typeof dateObj.getDate !== 'function') {
        return 'N/A';
      }
      return formatEventDate(dateObj);
    };

    // Format times safely
    const formatSafeTime = (dateObj) => {
      if (!dateObj || typeof dateObj.getHours !== 'function') {
        return 'N/A';
      }
      return formatEventTime(dateObj);
    };

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div
          ref={modalRef}
          className="bg-white dark:bg-slate-800 rounded-lg shadow-lg w-full max-w-md"
        >
          {/* Modal header */}
          <div className="flex items-center justify-between border-b dark:border-slate-700 p-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white truncate">
              {event.summary}
            </h2>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-500 dark:hover:text-slate-300"
            >
              <MdClose size={24} />
            </button>
          </div>

          <div className="p-4 max-h-[70vh] overflow-y-auto">
            {/* Date & Time section */}
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-orange-600 dark:text-orange-400 mb-2 flex items-center">
                <MdAccessTime className="mr-1" /> Date & Time
              </h3>
              <div className="bg-orange-50 dark:bg-orange-900/10 rounded-lg p-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Check-in</p>
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      {parsedDetails.checkIn ? 
                        `${parsedDetails.checkIn.date} at ${parsedDetails.checkIn.time}` :
                        `${formatSafeDate(event.start)} at ${formatSafeTime(event.start)}`
                      }
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Check-out</p>
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      {parsedDetails.checkOut ? 
                        `${parsedDetails.checkOut.date} by ${parsedDetails.checkOut.time}` :
                        `${formatSafeDate(event.end)} at ${formatSafeTime(event.end)}`
                      }
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Location section */}
            {event.location && (
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-blue-600 dark:text-blue-400 mb-2 flex items-center">
                  <MdLocationOn className="mr-1" /> Location
                </h3>
                <div className="bg-blue-50 dark:bg-blue-900/10 rounded-lg p-3">
                  <p className="text-sm text-slate-700 dark:text-slate-300">{event.location}</p>
                </div>
              </div>
            )}

            {/* Important Details section */}
            {(parsedDetails.apartmentNumber ||
              parsedDetails.accessCode ||
              (parsedDetails.wifi && parsedDetails.wifi.network) ||
              parsedDetails.parkingSpace) && (
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-green-600 dark:text-green-400 mb-2">
                  Important Details
                </h3>
                <div className="bg-green-50 dark:bg-green-900/10 rounded-lg p-3">
                  <ul className="space-y-2 text-sm">
                    {parsedDetails.apartmentNumber && (
                      <li className="flex items-start">
                        <span className="h-2 w-2 rounded-full bg-green-500 mr-2 mt-1.5"></span>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">
                            Apartment Number:
                          </span>
                          <span className="ml-1 text-slate-700 dark:text-slate-300 font-medium">
                            {parsedDetails.apartmentNumber}
                          </span>
                        </div>
                      </li>
                    )}
                    
                    {parsedDetails.accessCode && (
                      <li className="flex items-start">
                        <span className="h-2 w-2 rounded-full bg-green-500 mr-2 mt-1.5"></span>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">
                            Access Code:
                          </span>
                          <span className="ml-1 text-slate-700 dark:text-slate-300 font-medium">
                            {parsedDetails.accessCode}
                          </span>
                        </div>
                      </li>
                    )}
                    
                    {parsedDetails.wifi && parsedDetails.wifi.network && (
                      <li className="flex items-start">
                        <span className="h-2 w-2 rounded-full bg-green-500 mr-2 mt-1.5"></span>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">
                            WiFi:
                          </span>
                          <span className="ml-1 text-slate-700 dark:text-slate-300 font-medium">
                            {parsedDetails.wifi.network}
                            {parsedDetails.wifi.password && ` (Password: ${parsedDetails.wifi.password})`}
                          </span>
                        </div>
                      </li>
                    )}
                    
                    {parsedDetails.parkingSpace && (
                      <li className="flex items-start">
                        <span className="h-2 w-2 rounded-full bg-green-500 mr-2 mt-1.5"></span>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">
                            Parking Space:
                          </span>
                          <span className="ml-1 text-slate-700 dark:text-slate-300 font-medium">
                            {parsedDetails.parkingSpace}
                          </span>
                        </div>
                      </li>
                    )}
                    
                  </ul>
                </div>
              </div>
            )}

            {/* Contact Information section */}
            {parsedDetails.contactPerson && (
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-purple-600 dark:text-purple-400 mb-2">
                  Contact
                </h3>
                <div className="bg-purple-50 dark:bg-purple-900/10 rounded-lg p-3">
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    {parsedDetails.contactPerson.name}:{" "}
                    <span className="font-medium">{parsedDetails.contactPerson.phone}</span>
                  </p>
                </div>
              </div>
            )}

            {/* Additional Properties section */}
            {event.additionalProperties &&
              Object.keys(event.additionalProperties).length > 0 && (
                <div className="mb-4">
                  <h3 className="text-sm font-semibold text-slate-600 dark:text-slate-400 mb-2">
                    Additional Information
                  </h3>
                  <div className="bg-slate-50 dark:bg-slate-700/30 rounded-lg p-3">
                    <ul className="space-y-2 text-sm">
                      {Object.entries(event.additionalProperties).map(([key, value]) => (
                        <li key={key} className="flex items-start">
                          <span className="h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-500 mr-2 mt-1.5"></span>
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 capitalize">
                              {key.replace(/PROPERTY-/i, "").replace(/-/g, " ")}:
                            </span>
                            <span className="ml-1 text-slate-700 dark:text-slate-300 font-medium">
                              {value}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

            {/* Description section */}
            {event.description && event.description.length > 0 && (
              <div className="mt-4 pt-4 border-t dark:border-slate-700">
                <button
                  className="text-blue-600 dark:text-blue-400 text-sm hover:underline"
                  onClick={() => {
                    document
                      .getElementById(`description-${event.id}`)
                      .classList.toggle("hidden");
                  }}
                >
                  Show Full Description
                </button>
                <div
                  id={`description-${event.id}`}
                  className="hidden mt-3 bg-slate-50 dark:bg-slate-700/20 p-3 rounded-lg"
                >
                  <pre className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {event.description}
                  </pre>
                </div>
              </div>
            )}
          </div>

          {/* Button row */}
          <div className="border-t dark:border-slate-700 p-4 flex justify-between">
            <button
              onClick={() => onClose(event.id)}
              className="bg-red-500 text-white px-3 py-1.5 text-sm rounded hover:bg-red-600"
            >
              Delete Event
            </button>
            <button
              onClick={() => onClose()}
              className="bg-primary text-white px-4 py-1.5 text-sm rounded hover:bg-blue-600"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="bg-white dark:bg-slate-800 rounded-lg h-full flex flex-col relative">
        {renderCalendarHeader()}

        <div className="px-2 pb-2 flex-1 overflow-y-auto">
          {renderDaysOfWeek()}

          <div className="grid grid-cols-7 gap-1">{renderCalendarDays()}</div>
        </div>
        
        {/* Add Event floating action button */}
        <button
          onClick={handleAddEventClick}
          className="absolute bottom-4 right-4 p-3 rounded-full bg-primary text-white hover:bg-blue-600 shadow-lg flex items-center justify-center"
          title="Import Calendar Event"
        >
          <MdOutlineAdd size={24} />
        </button>
      </div>

      <input
        type="file"
        ref={fileInputRef}
        accept=".ics"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      <CalendarModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        dateInfo={
          selectedDateInfo || {
            dateString: "",
            times: [],
            locations: [],
            files: [],
            contexts: [],
          }
        }
        fullWeatherResults={fullWeatherResults}
      />
      
      <EventDetailsModal
        isOpen={showImportModal}
        onClose={handleModalClose}
        event={selectedEvent}
      />
    </>
  );
};

// Add a default prop for noteId
CalendarView.defaultProps = {
  content: "",
  fullWeatherResults: [],
  noteId: "global" // Default to global if no note ID is provided
};

export default CalendarView;
