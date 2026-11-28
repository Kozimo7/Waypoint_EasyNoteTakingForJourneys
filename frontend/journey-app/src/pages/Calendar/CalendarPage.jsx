import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import Toast from "../../components/ToastMessage/Toast";
import axiosInstance from "../../utils/axiosInstance";
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { useTheme } from "../../context/ThemeContext"; 
import { useEffect as useEffectOnce } from 'react';

const CalendarPage = () => {
  const { darkMode } = useTheme(); 

  useEffectOnce(() => {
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
      
      /* Dark mode styles */
      .dark .fc-theme-standard .fc-scrollgrid,
      .dark .fc-theme-standard td,
      .dark .fc-theme-standard th {
        border-color: #4B5563 !important;
      }
      
      .dark .fc-col-header-cell {
        background-color: #374151 !important;
        color: #F3F4F6 !important;
      }
      
      .dark .fc-daygrid-day-number,
      .dark .fc-col-header-cell-cushion {
        color: #F3F4F6 !important;
      }
      
      .dark .fc-daygrid-day.fc-day-today {
        background-color: rgba(59, 130, 246, 0.2) !important;
      }
      
      .dark .fc-timegrid-slot,
      .dark .fc-timegrid-axis {
        background-color: #1F2937 !important;
        color: #D1D5DB !important;
        border-color: #4B5563 !important;
      }
      
      .dark .fc-timegrid-body,
      .dark .fc-timegrid-slot-minor {
        background-color: #1F2937 !important;
      }
      
      .dark .fc-timegrid-divider {
        background-color: #374151 !important;
        border-color: #4B5563 !important;
      }
      
      .dark .fc-list-day-cushion {
        background-color: #374151 !important;
      }
      
      .dark .fc-list-event:hover td {
        background-color: #4B5563 !important;
      }
      
      .dark .fc-timegrid-event-harness-inset .fc-timegrid-event,
      .dark .fc-timegrid-event.fc-event-mirror {
        box-shadow: 0 0 0 1px #1F2937;
      }
      
      .dark .fc-highlight {
        background-color: rgba(59, 130, 246, 0.3) !important;
      }
      
      .dark .fc .fc-day-other .fc-daygrid-day-number {
        color: #9CA3AF !important;
      }
      
      .dark .fc-day-disabled {
        background-color: #374151 !important;
      }
      
      /* Fix for header date text in dark mode */
      .dark .fc .fc-toolbar-title {
        color: #F3F4F6 !important;
      }
      
      /* Fix for calendar event text in dark mode */
      .dark .fc-event-title,
      .dark .fc-event-time {
        color: #F3F4F6 !important;
      }
      
      /* Improve background contrast for day/week view in dark mode */
      .dark .fc-day-today .fc-timegrid-col-frame {
        background-color: rgba(59, 130, 246, 0.15) !important;
      }
      
      /* Fix for week numbers in dark mode */
      .dark .fc-daygrid-week-number {
        color: #9CA3AF !important;
        background-color: rgba(55, 65, 81, 0.5) !important;
      }
    `;
    document.head.appendChild(style);
    
    return () => {
      document.head.removeChild(style);
    };
  }, []);
  
  useEffect(() => {
    const calendarEl = document.querySelector('.fc');
    if (calendarEl) {
      if (darkMode) {
        calendarEl.classList.add('fc-dark');
      } else {
        calendarEl.classList.remove('fc-dark');
      }
    }
  }, [darkMode]);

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

  const handleEventClick = (clickInfo) => {
    const noteId = clickInfo.event.extendedProps.noteId;
    if (noteId) {
      navigate(`/note/${noteId}`);
    }
  };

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

  // Parse a time string into a Date object
  const parseTime = (timeString, dateObj = new Date()) => {
    try {
      const date = new Date(dateObj);
      
      // Match format like "9:00 AM", "3:30 PM", "9:00 am", "3:30 pm"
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
      
      return date; 
    } catch (e) {
      console.error("Error parsing time:", e);
      return dateObj;
    }
  };

  const formatTimeDisplay = (date) => {
    if (!date) return '';
    
    let hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    
    hours = hours % 12;
    hours = hours ? hours : 12;
    
    const minutesStr = minutes < 10 ? '0' + minutes : minutes;
    
    return `${hours}:${minutesStr} ${ampm}`;
  };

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

  const extractTimesFromContent = (content) => {
    if (!content) return [];
    
    const timeRegex = /#time\{([^}]+)\}/g;
    const matches = [...content.matchAll(timeRegex)];
    
    return matches.map(match => ({
      value: match[1],
      position: match.index
    }));
  };

  const extractLocationsFromContent = (content) => {
    if (!content) return [];
    
    const locationRegex = /@location\{([^}]+)\}/g;
    const matches = [...content.matchAll(locationRegex)];
    
    return matches.map(match => ({
      value: match[1],
      position: match.index
    }));
  };

  const findClosestDate = (position, dates) => {
    const previousDates = dates.filter(date => date.position < position);
    if (previousDates.length === 0) return null;
    
    return previousDates.sort((a, b) => b.position - a.position)[0];
  };

  const extractEventsFromNotes = (notesArray) => {
    const events = [];
    
    notesArray.forEach(note => {
      const extractedDates = extractDatesFromContent(note.content);
      const extractedTimes = extractTimesFromContent(note.content);
      const extractedLocations = extractLocationsFromContent(note.content);
      
      if (extractedDates.length === 0) {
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
          const timedEventsForDate = [];
          
          extractedTimes.forEach(time => {
            let closestLocation = null;
            let minDistance = Infinity;
            
            extractedLocations.forEach(location => {
              const distance = Math.abs(time.position - location.position);
              if (distance < minDistance && distance < 500) { 
                minDistance = distance;
                closestLocation = location;
              }
            });
            
            const eventDate = parseTime(time.value, new Date(extractedDates[0].date));
            
            timedEventsForDate.push({
              time: time.value,
              date: eventDate,
              location: closestLocation ? closestLocation.value : null,
              position: time.position,
              rawTime: time
            });
          });
          
          timedEventsForDate.sort((a, b) => a.date - b.date);
          
          timedEventsForDate.forEach((event, index) => {
            let endTime;
            
            if (index < timedEventsForDate.length - 1) {
              endTime = new Date(timedEventsForDate[index + 1].date);
            } else {
              endTime = new Date(event.date);
              
              endTime.setHours(endTime.getHours() + 2);
              endTime.setMinutes(endTime.getMinutes() + 30);
              
              const latestTime = new Date(event.date);
              latestTime.setHours(23, 55, 0, 0);
              
              if (endTime > latestTime) {
                endTime = latestTime;
              }
            }
            
            const locationText = event.location ? ` @ ${event.location}` : '';
            const eventTitle = `${note.title}${locationText}`;
            
            const formattedStartTime = formatTimeDisplay(event.date);
            const formattedEndTime = formatTimeDisplay(endTime);
            
            events.push({
              title: eventTitle,
              start: event.date,
              end: endTime,
              allDay: false,
              backgroundColor: getColorForNote(note),
              borderColor: getColorForNote(note),
              textColor: '#ffffff',
              extendedProps: {
                noteId: note._id,
                description: note.content.substring(0, 100) + (note.content.length > 100 ? '...' : ''),
                location: event.location,
                timeLabel: event.time,
                formattedStartTime: formattedStartTime,
                formattedEndTime: formattedEndTime
              }
            });
          });
          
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
        }
      } else {

        extractedDates.sort((a, b) => a.date - b.date);
        
        events.push({
          title: note.title,
          start: extractedDates[0].date,
          end: new Date(extractedDates[extractedDates.length - 1].date.getTime() + 24 * 60 * 60 * 1000),
          allDay: true,
          backgroundColor: getColorForNote(note),
          borderColor: getColorForNote(note),
          textColor: '#ffffff',
          extendedProps: {
            noteId: note._id,
            description: note.content.substring(0, 100) + (note.content.length > 100 ? '...' : '')
          }
        });
        
        extractedDates.forEach((dateObj, index) => {
          if (index > 0 && index < extractedDates.length - 1) {
            events.push({
              title: `${note.title} - Day ${index + 1}`,
              start: dateObj.date,
              allDay: true,
              backgroundColor: getColorForNote(note),
              borderColor: getColorForNote(note),
              textColor: '#ffffff',
              display: 'none',
              extendedProps: {
                noteId: note._id,
                isIntermediateDate: true
              }
            });
          }
        });
        
        extractedDates.forEach(dateObj => {
          const timedEventsForDate = [];
          
          extractedTimes.forEach(time => {
            const closestDate = findClosestDate(time.position, extractedDates);
            if (!closestDate || closestDate.value !== dateObj.value) return;
            
            let closestLocation = null;
            let minDistance = Infinity;
            
            extractedLocations.forEach(location => {
              const distance = Math.abs(time.position - location.position);
              if (distance < minDistance && distance < 500) {
                minDistance = distance;
                closestLocation = location;
              }
            });
            
            const eventDate = parseTime(time.value, new Date(dateObj.date));
            
            timedEventsForDate.push({
              time: time.value,
              date: eventDate,
              location: closestLocation ? closestLocation.value : null,
              position: time.position,
              rawTime: time
            });
          });
          
          timedEventsForDate.sort((a, b) => a.date - b.date);
          
          timedEventsForDate.forEach((event, index) => {
            let endTime;
            
            if (index < timedEventsForDate.length - 1) {
              endTime = new Date(timedEventsForDate[index + 1].date);
            } else {
              endTime = new Date(event.date);
              
              endTime.setHours(endTime.getHours() + 2);
              endTime.setMinutes(endTime.getMinutes() + 30);
              
              const latestTime = new Date(event.date);
              latestTime.setHours(23, 55, 0, 0);
              
              if (endTime > latestTime) {
                endTime = latestTime;
              }
            }
            
            const locationText = event.location ? ` @ ${event.location}` : '';
            const eventTitle = `${note.title}${locationText}`;
            
            const formattedStartTime = formatTimeDisplay(event.date);
            const formattedEndTime = formatTimeDisplay(endTime);
            
            events.push({
              title: eventTitle,
              start: event.date,
              end: endTime,
              allDay: false,
              backgroundColor: getColorForNote(note),
              borderColor: getColorForNote(note),
              textColor: '#ffffff',
              extendedProps: {
                noteId: note._id,
                description: note.content.substring(0, 100) + (note.content.length > 100 ? '...' : ''),
                location: event.location,
                timeLabel: event.time, 
                formattedStartTime: formattedStartTime,
                formattedEndTime: formattedEndTime
              }
            });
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
    
    if (typeof note.colorIndex === 'number') {
      return colors[note.colorIndex % colors.length];
    }
    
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

      <div className="flex-1 p-3 sm:p-5 overflow-hidden">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm p-3 sm:p-5 h-full">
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
                firstDay={1} // Start week on Monday 
                allDayText="AllDay" 
                nowIndicator={true} 
                weekNumbers={true} 
                navLinks={true}
                weekNumberCalculation="ISO" 
                weekNumberFormat={{ week: 'narrow' }} 
                eventContent={(eventInfo) => {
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
                  const formattedStartTime = eventInfo.event.extendedProps.formattedStartTime;
                  const formattedEndTime = eventInfo.event.extendedProps.formattedEndTime;
                  
                  // Week/Day view: Show time and location for timed events
                  if (isTimedEvent && isWeekOrDayView) {
                    return {
                      html: `
                        <div class="fc-content p-1 overflow-hidden">
                          <div class="text-s font-medium text-slate-100">${formattedStartTime} ---> ${formattedEndTime}</div>
                          <div class="font-bold">${location || 'No location'}</div>
                        </div>
                      `
                    };
                  } 
                  // Month view handling
                  else if (isMonthView) {
                    // Hide timed events in month view (only show the main span event)
                    if (isTimedEvent) {
                      return {
                        html: '<div style="display:none;"></div>'
                      };
                    }
                    
                    // For month view main events, show only the note title without any location information
                    const noteTitle = title.split(' @')[0]; 
                    
                    return {
                      html: `
                        <div class="fc-content p-1 overflow-hidden">
                          <b>${noteTitle}</b>
                        </div>
                      `
                    };
                  }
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
                  if (info.event.extendedProps.description) {
                    info.el.title = info.event.extendedProps.description;
                  }
                  info.el.style.cursor = 'pointer';
                  
                  if (darkMode) {
                    info.el.classList.add('dark-mode-event');
                  }
                }}
                height="100%"
                expandRows={true}
                stickyHeaderDates={true}
                themeSystem="standard"
                className={`custom-calendar ${darkMode ? 'dark-calendar' : ''}`}
                viewClassNames="active-view"
                buttonText={{
                  today: 'Today',
                  month: 'Month',
                  week: 'Week',
                  day: 'Day'
                }}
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
                  className="mt-6 min-h-[44px] bg-primary hover:bg-blue-600 text-white font-medium py-2.5 px-5 rounded-xl transition"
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