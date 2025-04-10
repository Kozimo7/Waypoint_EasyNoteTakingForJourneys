import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import Toast from "../../components/ToastMessage/Toast";
import axiosInstance from "../../utils/axiosInstance";
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';

// Add custom styles for FullCalendar
import { useEffect as useEffectOnce } from 'react';

const CalendarPage = () => {
  // Add an effect to apply custom styles to calendar buttons
  useEffectOnce(() => {
    // Add CSS to handle the button styles
    const style = document.createElement('style');
    style.textContent = `
      /* Style calendar buttons to match primary color */
      .fc .fc-button-primary {
        background-color: #3B82F6 !important; /* Primary blue color */
        border-color: #3B82F6 !important;
      }
      
      .fc .fc-button-primary:hover {
        background-color: #2563EB !important; /* Darker blue on hover */
        border-color: #2563EB !important;
      }
      
      .fc .fc-button-primary:not(:disabled).fc-button-active,
      .fc .fc-button-primary:not(:disabled):active {
        background-color: #1D4ED8 !important; /* Even darker for active state */
        border-color: #1D4ED8 !important;
      }
      
      /* For dark mode compatibility */
      .dark .fc .fc-button-primary {
        background-color: #3B82F6 !important;
        border-color: #2563EB !important;
      }
      
      /* Improve button text readability */
      .fc .fc-button {
        font-weight: 500;
      }
      
      /* Make today's date highlight use primary color */
      .fc .fc-daygrid-day.fc-day-today {
        background-color: rgba(59, 130, 246, 0.1) !important;
      }
    `;
    document.head.appendChild(style);
    
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  const navigate = useNavigate();
  const [userInfo, setUserInfo] = useState(null);
  const [notes, setNotes] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showToastMsg, setShowToastMsg] = useState({
    isShown: false,
    message: "",
    type: "info",
  });

  useEffect(() => {
    getUserInfo();
    getAllNotes();
  }, []);

  // Process notes when they are loaded and extract dates
  useEffect(() => {
    if (notes && notes.length > 0) {
      const extractedEvents = extractEventsFromNotes(notes);
      setCalendarEvents(extractedEvents);
    }
  }, [notes]);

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

  // Handle clicking on a calendar event
  const handleEventClick = (clickInfo) => {
    // Extract note ID from event
    const noteId = clickInfo.event.extendedProps.noteId;
    if (noteId) {
      navigate(`/note/${noteId}`);
    }
  };

  // Parse a date from different formats
  const parseDate = (dateString) => {
    if (!dateString) return null;
    
    try {
      // Handle DD/MM/YYYY format
      if (dateString.match(/^\d{1,2}\/\d{1,2}\/\d{4}$/)) {
        const [day, month, year] = dateString.split('/');
        return new Date(`${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`);
      }
      
      // Handle MM/DD/YYYY format
      if (dateString.match(/^\d{1,2}\/\d{1,2}\/\d{4}$/)) {
        const [month, day, year] = dateString.split('/');
        return new Date(`${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`);
      }
      
      // Default - try to parse the date as is
      const date = new Date(dateString);
      return isNaN(date.getTime()) ? null : date;
    } catch (e) {
      console.error("Error parsing date:", e);
      return null;
    }
  };

  // Parse a time string (e.g., "9:00 AM") into a Date object
  const parseTime = (timeString, dateObj = new Date()) => {
    try {
      // Create a copy of the date object to avoid modifying the original
      const date = new Date(dateObj);
      
      // Match format like "9:00 AM", "3:30 PM"
      const match = timeString.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|AM|PM)/i);
      if (match) {
        let [_, hours, minutes, period] = match;
        hours = parseInt(hours);
        minutes = minutes ? parseInt(minutes) : 0;
        period = period.toLowerCase();
        
        // Convert to 24-hour format
        if (period === "pm" && hours < 12) {
          hours += 12;
        } else if (period === "am" && hours === 12) {
          hours = 0;
        }
        
        date.setHours(hours, minutes, 0, 0);
        return date;
      }
      
      return date; // Return the date with default time if parsing fails
    } catch (e) {
      console.error("Error parsing time:", e);
      return dateObj; // Return the original date if there's an error
    }
  };

  // Extract dates from the note content
  const extractDatesFromContent = (content) => {
    if (!content) return [];
    
    const dateRegex = /!date\{([^}]+)\}/g;
    const matches = [...content.matchAll(dateRegex)];
    
    const dates = matches.map(match => {
      const dateString = match[1];
      const date = parseDate(dateString);
      return date ? {
        value: dateString,
        date: date,
        position: match.index
      } : null;
    }).filter(Boolean);
    
    return dates;
  };

  // Extract times from the note content
  const extractTimesFromContent = (content) => {
    if (!content) return [];
    
    const timeRegex = /#time\{([^}]+)\}/g;
    const matches = [...content.matchAll(timeRegex)];
    
    return matches.map(match => ({
      value: match[1],
      position: match.index
    }));
  };

  // Extract locations from the note content
  const extractLocationsFromContent = (content) => {
    if (!content) return [];
    
    const locationRegex = /@location\{([^}]+)\}/g;
    const matches = [...content.matchAll(locationRegex)];
    
    return matches.map(match => ({
      value: match[1],
      position: match.index
    }));
  };

  // Find the closest date to a given position in the content
  const findClosestDate = (position, dates) => {
    // Find the most recent date before this position
    const previousDates = dates.filter(date => date.position < position);
    if (previousDates.length === 0) return null;
    
    // Sort by position and get the last one (closest previous date)
    return previousDates.sort((a, b) => b.position - a.position)[0];
  };

  // Creates calendar events from all notes
  const extractEventsFromNotes = (notesArray) => {
    const events = [];
    
    notesArray.forEach(note => {
      // Extract all dates, times, and locations from the note content
      const extractedDates = extractDatesFromContent(note.content);
      const extractedTimes = extractTimesFromContent(note.content);
      const extractedLocations = extractLocationsFromContent(note.content);
      
      if (extractedDates.length === 0) {
        // If no dates in note, create a simple point event for today
        events.push({
          title: note.title,
          start: new Date(),
          allDay: true,
          backgroundColor: getColorForNote(note),
          borderColor: getColorForNote(note),
          textColor: '#ffffff',
          extendedProps: {
            noteId: note._id,
            description: note.content.substring(0, 100) + (note.content.length > 100 ? '...' : '')
          }
        });
      } else if (extractedDates.length === 1) {
        // If only one date and no times, create a point event
        if (extractedTimes.length === 0) {
          events.push({
            title: note.title,
            start: extractedDates[0].date,
            allDay: true,
            backgroundColor: getColorForNote(note),
            borderColor: getColorForNote(note),
            textColor: '#ffffff',
            extendedProps: {
              noteId: note._id,
              description: note.content.substring(0, 100) + (note.content.length > 100 ? '...' : '')
            }
          });
        } else {
          // For each time entry, create a timed event
          extractedTimes.forEach(time => {
            // Find the closest location to this time
            let closestLocation = null;
            let minDistance = Infinity;
            
            extractedLocations.forEach(location => {
              const distance = Math.abs(time.position - location.position);
              if (distance < minDistance && distance < 500) { // Within reasonable distance
                minDistance = distance;
                closestLocation = location;
              }
            });
            
            // Create datetime by combining the date and time
            const eventDate = parseTime(time.value, new Date(extractedDates[0].date));
            
            // Create event with location in title if available
            const locationText = closestLocation ? ` @ ${closestLocation.value}` : '';
            const eventTitle = `${note.title}${locationText}`;
            
            events.push({
              title: eventTitle,
              start: eventDate,
              allDay: false,
              backgroundColor: getColorForNote(note),
              borderColor: getColorForNote(note),
              textColor: '#ffffff',
              extendedProps: {
                noteId: note._id,
                description: note.content.substring(0, 100) + (note.content.length > 100 ? '...' : ''),
                location: closestLocation ? closestLocation.value : null
              }
            });
          });
          
          // Also keep the all-day event for month view
          events.push({
            title: note.title,
            start: extractedDates[0].date,
            allDay: true,
            display: 'background',  // Make it a background event in week/day views
            backgroundColor: `${getColorForNote(note)}33`, // Semi-transparent
            borderColor: getColorForNote(note),
            textColor: '#ffffff',
            extendedProps: {
              noteId: note._id,
              description: note.content.substring(0, 100) + (note.content.length > 100 ? '...' : '')
            }
          });
        }
      } else {
        // Multi-day trip: Handle dates, times, and locations
        
        // First, sort dates chronologically
        extractedDates.sort((a, b) => a.date - b.date);
        
        // Create a span event from first to last date for month view
        events.push({
          title: note.title,
          start: extractedDates[0].date,
          end: new Date(extractedDates[extractedDates.length - 1].date.getTime() + 24 * 60 * 60 * 1000), // Add 1 day to include last day
          allDay: true,
          backgroundColor: getColorForNote(note),
          borderColor: getColorForNote(note),
          textColor: '#ffffff',
          extendedProps: {
            noteId: note._id,
            description: note.content.substring(0, 100) + (note.content.length > 100 ? '...' : '')
          }
        });
        
        // Also add individual date events as points with the same color
        extractedDates.forEach((dateObj, index) => {
          if (index > 0 && index < extractedDates.length - 1) {
            events.push({
              title: `${note.title} - Day ${index + 1}`,
              start: dateObj.date,
              allDay: true,
              backgroundColor: getColorForNote(note),
              borderColor: getColorForNote(note),
              textColor: '#ffffff',
              display: 'none',  // Hidden in month view
              extendedProps: {
                noteId: note._id,
                isIntermediateDate: true
              }
            });
          }
        });
        
        // For each time entry, create a timed event on the appropriate date
        extractedTimes.forEach(time => {
          // Find the closest date to this time
          const closestDate = findClosestDate(time.position, extractedDates);
          if (!closestDate) return; // Skip if we can't determine which date this belongs to
          
          // Find the closest location to this time
          let closestLocation = null;
          let minDistance = Infinity;
          
          extractedLocations.forEach(location => {
            const distance = Math.abs(time.position - location.position);
            if (distance < minDistance && distance < 500) { // Within reasonable distance
              minDistance = distance;
              closestLocation = location;
            }
          });
          
          // Create datetime by combining the date and time
          const eventDate = parseTime(time.value, new Date(closestDate.date));
          
          // Create event with location in title if available
          const locationText = closestLocation ? ` @ ${closestLocation.value}` : '';
          const eventTitle = `${note.title}${locationText}`;
          
          events.push({
            title: eventTitle,
            start: eventDate,
            allDay: false,
            backgroundColor: getColorForNote(note),
            borderColor: getColorForNote(note),
            textColor: '#ffffff',
            extendedProps: {
              noteId: note._id,
              description: note.content.substring(0, 100) + (note.content.length > 100 ? '...' : ''),
              location: closestLocation ? closestLocation.value : null
            }
          });
        });
      }
    });
    
    return events;
  };

  // Get a consistent color for each note based on its ID or content
  const getColorForNote = (note) => {
    const colors = [
      '#3B82F6', // Blue
      '#EC4899', // Pink
      '#F59E0B', // Amber
      '#10B981', // Emerald
      '#6366F1', // Indigo
      '#8B5CF6', // Violet
      '#F97316', // Orange
      '#EF4444', // Red
      '#06B6D4', // Cyan
      '#14B8A6', // Teal
      '#A855F7', // Purple
      '#F43F5E', // Rose
    ];
    
    // Use the note's colorIndex if available, otherwise calculate one
    if (typeof note.colorIndex === 'number') {
      return colors[note.colorIndex % colors.length];
    }
    
    // Calculate a simple hash from the note ID
    let hash = 0;
    const id = note._id || note.title;
    for (let i = 0; i < id.length; i++) {
      hash = (hash + id.charCodeAt(i)) % colors.length;
    }
    
    return colors[hash];
  };

  return (
    <div className="flex flex-col h-screen">
      <Navbar userInfo={userInfo} pageTitle="Travel Timeline" />

      <div className="flex-1 p-4 bg-slate-100 dark:bg-slate-900 overflow-hidden">
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-lg p-4 h-full">
          {isLoading ? (
            <div className="flex justify-center items-center h-full">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
            </div>
          ) : calendarEvents.length > 0 ? (
            <div className="h-full">
              <FullCalendar
                plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                initialView="dayGridMonth"
                headerToolbar={{
                  left: 'prev,next today',
                  center: 'title',
                  right: 'dayGridMonth,timeGridWeek,timeGridDay'
                }}
                events={calendarEvents}
                eventClick={handleEventClick}
                firstDay={1} // Start week on Monday (0 = Sunday, 1 = Monday)
                eventContent={(eventInfo) => {
                  // For intermediate dates (middle days of a trip), make element invisible
                  if (eventInfo.event.extendedProps.isIntermediateDate) {
                    return {
                      html: `<div style="display:none;"></div>`
                    };
                  }
                  
                  const isTimedEvent = !eventInfo.event.allDay;
                  const view = eventInfo.view.type;
                  const isWeekOrDayView = view === 'timeGridWeek' || view === 'timeGridDay';
                  const isMonthView = view === 'dayGridMonth';
                  const location = eventInfo.event.extendedProps.location;
                  const title = eventInfo.event.title;
                  
                  // Week/Day view: Show only location for timed events
                  if (isTimedEvent && isWeekOrDayView) {
                    if (location) {
                      return {
                        html: `
                          <div class="fc-content p-1 overflow-hidden">
                            <div class="font-medium">${location}</div>
                          </div>
                        `
                      };
                    } else {
                      return {
                        html: `
                          <div class="fc-content p-1 overflow-hidden">
                            <div class="text-xs text-slate-500">(no location)</div>
                          </div>
                        `
                      };
                    }
                  } 
                  // Month view handling
                  else if (isMonthView) {
                    // Always hide background events in month view
                    if (eventInfo.event.display === 'background') {
                      return {
                        html: '<div style="display:none;"></div>'
                      };
                    }
                    
                    // Hide timed events in month view (only show the main span event)
                    if (isTimedEvent) {
                      return {
                        html: '<div style="display:none;"></div>'
                      };
                    }
                    
                    // For month view main events, show only the note title without any location information
                    const noteTitle = title.split(' @')[0]; // Remove location part if present
                    
                    return {
                      html: `
                        <div class="fc-content p-1 overflow-hidden">
                          <b>${noteTitle}</b>
                        </div>
                      `
                    };
                  }
                  // Default rendering for any other cases
                  else {
                    return {
                      html: `
                        <div class="fc-content p-1 overflow-hidden">
                          <b>${title}</b>
                        </div>
                      `
                    };
                  }
                }}
                eventDidMount={(info) => {
                  // Add tooltips
                  if (info.event.extendedProps.description) {
                    info.el.title = info.event.extendedProps.description;
                  }
                  // Add pointer cursor on hover
                  info.el.style.cursor = 'pointer';
                }}
                height="100%"
                expandRows={true}
                stickyHeaderDates={true}
                themeSystem="standard"
                // Add custom class names to style the buttons
                className="custom-calendar"
                // Style the active button (current view)
                viewClassNames="active-view"
                // Add button styles
                buttonText={{
                  today: 'Today',
                  month: 'Month',
                  week: 'Week',
                  day: 'Day'
                }}
                // Make sure we use themed styling consistently
                bootstrapFontAwesome={false}
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full">
              <div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-8 max-w-md text-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <h3 className="font-bold text-lg mt-4 text-slate-700 dark:text-slate-200">No travel plans found</h3>
                <p className="text-slate-500 dark:text-slate-400 mt-2">
                  Create notes with date tags (!date{'{'}date{'}'}) to see your travel timeline on this calendar.
                </p>
                <button 
                  className="mt-6 bg-primary hover:bg-blue-600 text-white py-2 px-4 rounded-md"
                  onClick={() => navigate('/note/new')}
                >
                  Create New Note
                </button>
              </div>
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
    </div>
  );
};

export default CalendarPage;