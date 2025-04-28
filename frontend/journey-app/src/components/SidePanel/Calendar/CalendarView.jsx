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
} from "react-icons/md";
import { isWithinBusinessHours } from "../../../utils/timeUtils";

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

const CalendarView = ({ content, fullWeatherResults = []}) => {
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

  // Extract date entries from content with context
  useEffect(() => {
    if (!content) return;

    console.log("Parsing content:", content);

    // Split content into sections by date
    const extractedDateInfo = parseContentByDate(content);
    console.log("Extracted date info:", extractedDateInfo);

    setDateEntries(extractedDateInfo);
  }, [content]);

  // Parse content to extract dates and associated contexts
  const parseContentByDate = (content) => {
    // Check if content is valid
    if (!content || typeof content !== "string") {
      console.error("Invalid content provided to CalendarView:", content);
      return [];
    }

    const dateRegex = /!date\{([^}]+)\}/g;
    const timeRegex = /#time\{([^}]+)\}/g;
    const locationRegex = /@location\{([^}]+)\}/g;
    const fileRegex = /\$file\{([^}]+)\}/g; // Add file regex

    const dateMatches = [...content.matchAll(dateRegex)];

    if (dateMatches.length === 0) {
      console.log("No date matches found in content");
      return [];
    }

    console.log(`Found ${dateMatches.length} date matches`);

    const result = [];

    // Process each date and find associated content until next date
    for (let i = 0; i < dateMatches.length; i++) {
      const dateMatch = dateMatches[i];
      const dateString = dateMatch[1];
      const startPos = dateMatch.index + dateMatch[0].length;

      // Find end position (next date or end of content)
      const endPos =
        i < dateMatches.length - 1 ? dateMatches[i + 1].index : content.length;

      // Extract context between dates
      const contextText = content.substring(startPos, endPos).trim();

      // Find times in this context
      const timeMatches = [...contextText.matchAll(timeRegex)];
      const times = timeMatches.map((match) => match[1]);

      // Find locations in this context
      const locationMatches = [...contextText.matchAll(locationRegex)];
      const locations = locationMatches.map((match) => match[1]);

      // Find files in this context
      const fileMatches = [...contextText.matchAll(fileRegex)];
      const files = fileMatches.map((match) => match[1]);

      // Create a clean context without tags
      let cleanContext = contextText
        .replace(timeRegex, (match, time) => time)
        .replace(locationRegex, (match, location) => location)
        .replace(fileRegex, (match, file) => file) // Add file replacement
        .trim();

      // Split into paragraphs
      const contexts = cleanContext
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0);

      try {
        // IMPROVED DATE PARSING that always assumes DD/MM/YYYY format
        let date = null;

        // Check if it's in DD/MM/YYYY format
        if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateString)) {
          const parts = dateString.split("/");
          // Always interpret as DD/MM/YYYY
          const day = parseInt(parts[0], 10);
          const month = parseInt(parts[1], 10) - 1;
          const year = parseInt(parts[2], 10);

          // Validate date parts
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
        }
        // Try standard Date constructor for other formats
        else {
          const standardDate = new Date(dateString);
          if (!isNaN(standardDate.getTime())) {
            date = standardDate;
            console.log(
              `Parsed standard date: ${dateString} -> ${date.toDateString()}`
            );
          }
        }

        // Only add if we have a valid date
        if (date && !isNaN(date.getTime())) {
          result.push({
            dateString,
            date,
            times,
            locations,
            files, // Add files to the result
            contexts,
          });
        } else {
          console.log(`Failed to parse date: ${dateString}`);
          result.push({
            dateString,
            date: null,
            times,
            locations,
            files, // Add files to the result
            contexts,
          });
        }
      } catch (err) {
        console.error(`Error parsing date ${dateString}:`, err);
        // If date parsing fails, still include it with the raw string
        result.push({
          dateString,
          date: null,
          times,
          locations,
          files, // Add files to the result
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
      // Combine all entries for this day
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

    // Get the first day of the month (0 = Sunday, 1 = Monday, etc.)
    const firstDayOfMonth = new Date(year, month, 1).getDay();

    // Convert to Monday-based index (0 = Monday, 6 = Sunday)
    const mondayBasedFirstDay = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;

    // Get the number of days in the month
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    // Get today's date for highlighting
    const today = new Date();

    const days = [];

    // Add empty cells for days before the first day of the month
    for (let i = 0; i < mondayBasedFirstDay; i++) {
      days.push(
        <div
          key={`empty-${i}`}
          className="h-24 border dark:border-slate-700 p-1 bg-slate-50 dark:bg-slate-800"
        />
      );
    }

    // Add cells for each day of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const isToday =
        today.getDate() === day &&
        today.getMonth() === month &&
        today.getFullYear() === year;

      // Find all entries for this day
      const dayEntries = dateEntries.filter((entry) => {
        if (!entry.date) return false;
        return (
          entry.date.getDate() === day &&
          entry.date.getMonth() === month &&
          entry.date.getFullYear() === year
        );
      });

      const hasEntries = dayEntries.length > 0;
      const hasLocations = dayEntries.some(
        (entry) => (entry.locations || []).length > 0
      );
      const hasTimes = dayEntries.some(
        (entry) => (entry.times || []).length > 0
      );

      days.push(
        <div
          key={day}
          onClick={() => hasEntries && handleDayClick(dayEntries)}
          className={`h-24 border dark:border-slate-700 p-1 ${
            isToday
              ? "bg-blue-50 dark:bg-blue-900/20"
              : "bg-white dark:bg-slate-700"
          } ${
            hasEntries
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

            {hasEntries && (
              <div className="flex space-x-1 mt-1 mr-1">
                {hasLocations && (
                  <div className="w-2 h-2 rounded-full bg-blue-500" />
                )}
                {hasTimes && (
                  <div className="w-2 h-2 rounded-full bg-red-500" />
                )}
              </div>
            )}
          </div>

          {/* Show preview of entries */}
          <div className="mt-1 overflow-hidden max-h-[calc(100%-24px)]">
            {dayEntries.slice(0, 2).map((entry, idx) => (
              <div
                key={idx}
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
            {dayEntries.length > 2 && (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                +{dayEntries.length - 2} more
              </div>
            )}
          </div>
        </div>
      );
    }

    return days;
  };

  if (!content || typeof content !== "string") {
    return (
      <div className="flex items-center justify-center h-full text-slate-400 dark:text-slate-500">
        <p>No content available to display on calendar</p>
      </div>
    );
  }

  return (
    <>
      <div className="bg-white dark:bg-slate-800 rounded-lg h-full flex flex-col">
        {renderCalendarHeader()}

        <div className="px-2 pb-2 flex-1 overflow-y-auto">
          {renderDaysOfWeek()}

          <div className="grid grid-cols-7 gap-1">{renderCalendarDays()}</div>
        </div>
      </div>

      {/* Date details modal */}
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
    </>
  );
};

export default CalendarView;
