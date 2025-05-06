import React, { useState, useEffect, useRef } from "react";
import moment from "moment";
import { MdOutlinePushPin, MdDelete, MdTag, MdColorLens, MdAttachFile, MdOutlineEvent } from "react-icons/md";

// Color palette options
const colors = [
  {
    name: "Default",
    bg: "bg-white dark:bg-slate-800",
    border: "border-slate-200 dark:border-slate-700",
  },
  {
    name: "Blue",
    bg: "bg-blue-200 dark:bg-blue-900/30",
    border: "border-blue-200 dark:border-blue-800/50",
  },
  {
    name: "Green",
    bg: "bg-green-200 dark:bg-green-900/30",
    border: "border-green-200 dark:border-green-800/50",
  },
  {
    name: "Yellow",
    bg: "bg-yellow-200 dark:bg-yellow-900/20",
    border: "border-yellow-200 dark:border-yellow-800/40",
  },
  {
    name: "Red",
    bg: "bg-red-200 dark:bg-red-900/20",
    border: "border-red-200 dark:border-red-800/40",
  },
  {
    name: "Purple",
    bg: "bg-purple-200 dark:bg-purple-900/20",
    border: "border-purple-200 dark:border-purple-800/40",
  },
  {
    name: "Pink",
    bg: "bg-pink-200 dark:bg-pink-900/20",
    border: "border-pink-200 dark:border-pink-800/40",
  },
  {
    name: "Orange",
    bg: "bg-orange-200 dark:bg-orange-900/20",
    border: "border-orange-200 dark:border-orange-800/40",
  },
  {
    name: "Cyan",
    bg: "bg-cyan-200 dark:bg-cyan-900/20",
    border: "border-cyan-200 dark:border-cyan-800/40",
  },
  {
    name: "Slate",
    bg: "bg-slate-200 dark:bg-slate-700",
    border: "border-slate-300 dark:border-slate-600",
  },
];

const NoteCard = ({
  title,
  date,
  content,
  tags,
  isPinned,
  onEdit,
  onDelete,
  onPinNote,
  onTagClick,
  onColorChange,
  colorIndex = 0,
  attachments = [],
  events = [], // New prop for calendar events
  noteId = 'global', // Add the noteId prop with a default value
}) => {
  const [showColorPalette, setShowColorPalette] = useState(false);
  const colorPaletteRef = useRef(null);
  const colorButtonRef = useRef(null);

  const handleColorClick = (index) => {
    onColorChange(index);
    setShowColorPalette(false);
  };

  const handleCardClick = (e) => {
    // Don't trigger edit when clicking on other interactive elements
    if (
      e.target.closest("[data-ignore-card-click]") ||
      e.target.tagName === "BUTTON" ||
      e.target.tagName === "svg" ||
      e.target.tagName === "path"
    ) {
      return;
    }
    onEdit();
  };

  // Close color palette when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        showColorPalette &&
        colorPaletteRef.current && 
        colorButtonRef.current &&
        !colorPaletteRef.current.contains(event.target) && 
        !colorButtonRef.current.contains(event.target)
      ) {
        setShowColorPalette(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showColorPalette]);

  // Load events from localStorage if they aren't passed as props
  useEffect(() => {
    if (!events || events.length === 0) {
      try {
        // Try to load events from localStorage using the note-specific key
        const savedEvents = localStorage.getItem(`importedCalendarEvents_${noteId || 'global'}`);
        if (savedEvents) {
          const parsedEvents = JSON.parse(savedEvents);
          if (parsedEvents && parsedEvents.length > 0) {
            // If we found events, you could update some local state here
            // But we don't have a direct way to update the prop
          }
        }
      } catch (error) {
        console.error("Error checking for events:", error);
      }
    }
  }, [events, noteId]);

  // Process content to remove special tag syntax for cleaner preview
  const getCleanContent = (text) => {
    if (!text) return '';
    let cleaned = text
      .replace(/@location\{([^}]+)\}/g, 
        '<strong class="inline-flex items-center"><svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>$1</strong>'
      )
      .replace(/!date\{([^}]+)\}/g, 
        '<strong class="inline-flex items-center"><svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>$1</strong>'
      )
      .replace(/#time\{([^}]+)\}/g, 
        '<strong class="inline-flex items-center"><svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>$1</strong>'
      )
      .replace(/\$file\{([^}]+)\}/g, 
        '<strong class="inline-flex items-center"><svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" /></svg>$1</strong>'
      );
    
    if (cleaned.length > 8000) {
      const truncated = cleaned.substring(0, 8000);
      const lastOpeningTag = truncated.lastIndexOf('<');
      const lastClosingTag = truncated.lastIndexOf('>');
      
      if (lastOpeningTag > lastClosingTag) {
        return truncated.substring(0, lastOpeningTag) + '...';
      }
      return truncated + '...';
    }
    
    return cleaned;
  };

  return (
    <div
      className={`border rounded p-5 hover:shadow-xl transition-all ease-in-out cursor-pointer h-[280px] flex flex-col ${colors[colorIndex].bg} ${colors[colorIndex].border}`}
      onClick={handleCardClick}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between">
        <div className="overflow-hidden">
          <h6 className="text-base font-medium dark:text-white truncate">{title}</h6>
          <span className="text-sm text-slate-500 dark:text-slate-400">
            Last modified: {moment(date).format("Do MMM YYYY")}
          </span>
        </div>

        <MdOutlinePushPin
          className={`text-xl icon-btn flex-shrink-0 ${
            isPinned
              ? "text-primary dark:text-primary"
              : "text-slate-400/75 dark:text-slate-400"
          }`}
          onClick={onPinNote}
          data-ignore-card-click="true"
        />
      </div>

      {/* Card Content - Adjust to prevent horizontal scrolling */}
      <p 
        className="text-sm text-slate-600 dark:text-slate-300 mt-2 flex-grow overflow-y-auto overflow-x-hidden max-h-[120px] break-words"
        dangerouslySetInnerHTML={{ __html: getCleanContent(content) }}
      />

      {/* Card Footer */}
      <div className="flex flex-col mt-auto pt-2">
        {/* Tags section - moved to the top */}
        {tags && tags.length > 0 && (
          <div className="flex flex-wrap gap-1 overflow-hidden mb-2">
            {tags.slice(0, 3).map((tag, index) => (
              <span 
                key={index}
                onClick={(e) => {
                  e.stopPropagation();
                  onTagClick(tag);
                }}
                className="bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs px-2 py-1 rounded hover:bg-slate-300 dark:hover:bg-slate-600 cursor-pointer truncate max-w-[100px]"
                title={tag}
                data-ignore-card-click="true"
              >
                #{tag.length > 15 ? tag.substring(0, 15) + '...' : tag}
              </span>
            ))}
            {tags.length > 3 && (
              <span 
                className="bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs px-2 py-1 rounded cursor-pointer"
                title={tags.slice(3).join(', ')}
                data-ignore-card-click="true"
              >
                +{tags.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Icons and actions row */}
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2 mr-2 flex-shrink-0">
            {/* Calendar events indicator */}
            {events && events.length > 0 && (
              <div className="relative" title={`${events.length} event${events.length !== 1 ? 's' : ''}`}>
                <MdOutlineEvent 
                  className="text-xl text-green-500/85 dark:text-green-500"
                />
                {events.length > 1 && (
                  <span className="absolute -top-2 -right-2 bg-primary text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
                    {events.length}
                  </span>
                )}
              </div>
            )}
            
            {/* Attachment indicator */}
            {attachments && attachments.length > 0 && (
              <div className="relative" title={`${attachments.length} attachment${attachments.length !== 1 ? 's' : ''}`}>
                <MdAttachFile 
                  className="text-xl text-slate-500/85 dark:text-slate-400"
                />
                {attachments.length > 1 && (
                  <span className="absolute -top-2 -right-2 bg-primary text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
                    {attachments.length}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 flex-shrink-0" data-ignore-card-click="true">
            {/* Color picker button */}
            <div className="relative">
              <MdColorLens
                ref={colorButtonRef}
                className="text-xl icon-btn text-orange-500/85 hover:text-orange-600/85 dark:hover:text-orange-600 dark:text-orange-400"
                onClick={() => setShowColorPalette(!showColorPalette)}
                data-ignore-card-click="true"
              />
              {/* Color palette dropdown */}
              {showColorPalette && (
                <div 
                  ref={colorPaletteRef}
                  className="absolute right-0 bottom-8 z-10 bg-white dark:bg-slate-800 shadow-lg rounded-md border dark:border-slate-600 p-2 w-48"
                >
                  <div className="grid grid-cols-5 gap-2">
                    {colors.map((color, index) => (
                      <div
                        key={index}
                        className={`h-6 w-6 rounded-full cursor-pointer border border-slate-300 dark:border-slate-500 ${
                          color.bg
                        } ${
                          index === colorIndex
                            ? "ring-2 ring-primary ring-offset-1"
                            : ""
                        }`}
                        onClick={() => handleColorClick(index)}
                        title={color.name}
                      ></div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Delete button */}
            <MdDelete
              className="text-xl icon-btn text-red-500/85 hover:text-red-700/85 dark:hover:text-red-600 dark:text-red-400"
              onClick={onDelete}
              data-ignore-card-click="true"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default NoteCard;
