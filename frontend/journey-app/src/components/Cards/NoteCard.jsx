import React, { useState, useEffect, useRef } from "react";
import moment from "moment";
import { MdOutlinePushPin, MdDelete, MdTag, MdColorLens, MdAttachFile, MdOutlineEvent } from "react-icons/md";

// Color palette options
const colors = [
  {
    name: "Default",
    bg: "bg-white dark:bg-slate-900",
    border: "border-slate-200/90 dark:border-slate-800",
  },
  {
    name: "Blue",
    bg: "bg-blue-50/90 dark:bg-blue-950/30",
    border: "border-blue-200/80 dark:border-blue-800/50",
  },
  {
    name: "Green",
    bg: "bg-emerald-50/90 dark:bg-emerald-950/30",
    border: "border-emerald-200/80 dark:border-emerald-800/50",
  },
  {
    name: "Yellow",
    bg: "bg-amber-50/90 dark:bg-amber-950/30",
    border: "border-amber-200/80 dark:border-amber-800/50",
  },
  {
    name: "Red",
    bg: "bg-rose-50/90 dark:bg-rose-950/30",
    border: "border-rose-200/80 dark:border-rose-800/50",
  },
  {
    name: "Purple",
    bg: "bg-purple-50/90 dark:bg-purple-950/30",
    border: "border-purple-200/80 dark:border-purple-800/50",
  },
  {
    name: "Pink",
    bg: "bg-pink-50/90 dark:bg-pink-950/30",
    border: "border-pink-200/80 dark:border-pink-800/50",
  },
  {
    name: "Orange",
    bg: "bg-orange-50/90 dark:bg-orange-950/30",
    border: "border-orange-200/80 dark:border-orange-800/50",
  },
  {
    name: "Cyan",
    bg: "bg-cyan-50/90 dark:bg-cyan-950/30",
    border: "border-cyan-200/80 dark:border-cyan-800/50",
  },
  {
    name: "Slate",
    bg: "bg-slate-100/90 dark:bg-slate-800/80",
    border: "border-slate-300/80 dark:border-slate-700",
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
  events = [],
  noteId = 'global', 
}) => {
  const [showColorPalette, setShowColorPalette] = useState(false);
  const colorPaletteRef = useRef(null);
  const colorButtonRef = useRef(null);

  const handleColorClick = (index) => {
    onColorChange(index);
    setShowColorPalette(false);
  };

  const handleCardClick = (e) => {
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

  useEffect(() => {
    if (!events || events.length === 0) {
      try {
        const savedEvents = localStorage.getItem(`importedCalendarEvents_${noteId || 'global'}`);
        if (savedEvents) {
          const parsedEvents = JSON.parse(savedEvents);
          if (parsedEvents && parsedEvents.length > 0) {
            // If we found events, update state here 
          }
        }
      } catch (error) {
        console.error("Error checking for events:", error);
      }
    }
  }, [events, noteId]);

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
      className={`border rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-150 cursor-pointer h-[240px] sm:h-[280px] flex flex-col ${colors[colorIndex]?.bg || colors[0].bg} ${colors[colorIndex]?.border || colors[0].border} touch-manipulation`}
      onClick={handleCardClick}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between">
        <div className="overflow-hidden flex-1 mr-2">
          <h6 className="text-sm sm:text-base font-medium dark:text-white truncate">{title}</h6>
          <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Last modified: {moment(date).format("Do MMM YYYY")}
          </span>
        </div>

        <MdOutlinePushPin
          className={`text-base sm:text-lg icon-btn flex-shrink-0 touch-manipulation transition-colors ${
            isPinned
              ? "text-primary dark:text-primary"
              : "text-slate-400/75 dark:text-slate-400"
          }`}
          onClick={onPinNote}
          data-ignore-card-click="true"
        />
      </div>

      {/* Card Content  */}
      <p 
        className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2 flex-grow overflow-y-auto overflow-x-hidden max-h-[90px] sm:max-h-[120px] break-words"
        dangerouslySetInnerHTML={{ __html: getCleanContent(content) }}
      />

      {/* Card Footer */}
      <div className="flex flex-col mt-auto pt-2">
        {/* Tags section */}
        {tags && tags.length > 0 && (
          <div className="flex flex-wrap gap-1 overflow-hidden mb-2">
            {tags.slice(0, 2).map((tag, index) => (
              <span 
                key={index}
                onClick={(e) => {
                  e.stopPropagation();
                  onTagClick(tag);
                }}
                className="bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium px-2.5 py-0.5 rounded-full hover:bg-slate-300/80 dark:hover:bg-slate-700 cursor-pointer truncate max-w-[90px] sm:max-w-[110px] touch-manipulation"
                title={tag}
                data-ignore-card-click="true"
              >
                #{tag.length > 10 ? tag.substring(0, 10) + '...' : tag}
              </span>
            ))}
            {tags.length > 2 && (
              <span 
                className="bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs px-2 py-1 rounded cursor-pointer touch-manipulation"
                title={tags.slice(2).join(', ')}
                data-ignore-card-click="true"
              >
                +{tags.length - 2}
              </span>
            )}
          </div>
        )}

        {/* Icons and actions row */}
        <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-1.5 sm:gap-2 mr-2 flex-shrink-0">
          {/* Calendar events indicator */}
          {events && events.length > 0 && (
            <div className="relative" title={`${events.length} event${events.length !== 1 ? 's' : ''}`}>
              <MdOutlineEvent 
                className="text-base sm:text-lg text-green-500/85 dark:text-green-500"
              />
              {events.length > 1 && (
                <span className="absolute -top-1.5 -right-1.5 bg-primary text-white text-xs rounded-full w-3.5 h-3.5 flex items-center justify-center text-[10px]">
                  {events.length}
                </span>
              )}
            </div>
          )}
          
          {/* Attachment indicator */}
          {attachments && attachments.length > 0 && (
            <div className="relative" title={`${attachments.length} attachment${attachments.length !== 1 ? 's' : ''}`}>
              <MdAttachFile 
                className="text-base sm:text-lg text-slate-500/85 dark:text-slate-400"
              />
              {attachments.length > 1 && (
                <span className="absolute -top-1.5 -right-1.5 bg-primary text-white text-xs rounded-full w-3.5 h-3.5 flex items-center justify-center text-[10px]">
                  {attachments.length}
                </span>
              )}
            </div>
          )}
        </div>          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0" data-ignore-card-click="true">
            {/* Color picker button */}
            <div className="relative">
              <MdColorLens
                ref={colorButtonRef}
                className="text-base sm:text-lg icon-btn text-orange-500/75 hover:text-orange-600 dark:hover:text-orange-500 dark:text-orange-400/75 touch-manipulation transition-colors"
                onClick={() => setShowColorPalette(!showColorPalette)}
                data-ignore-card-click="true"
              />
              {/* Color palette dropdown */}
              {showColorPalette && (
                <div 
                  ref={colorPaletteRef}
                  className="absolute right-0 bottom-8 z-10 bg-white dark:bg-slate-800 shadow-xl rounded-lg border dark:border-slate-600 p-3 w-40 sm:w-44"
                >
                  <div className="grid grid-cols-5 gap-1.5">
                    {colors.map((color, index) => (
                      <div
                        key={index}
                        className={`h-4 w-4 sm:h-5 sm:w-5 rounded-full cursor-pointer border-2 border-slate-300 dark:border-slate-500 hover:scale-110 transition-transform ${
                          color.bg
                        } ${
                          index === colorIndex
                            ? "ring-2 ring-primary ring-offset-1 scale-110"
                            : ""
                        } touch-manipulation`}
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
              className="text-base sm:text-lg icon-btn text-red-500/75 hover:text-red-600 dark:hover:text-red-500 dark:text-red-400/75 touch-manipulation transition-colors"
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
