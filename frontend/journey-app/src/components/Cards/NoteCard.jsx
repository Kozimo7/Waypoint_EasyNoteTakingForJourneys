import React, { useState, useEffect, useRef } from "react";
import moment from "moment";
import { MdOutlinePushPin, MdDelete, MdTag, MdColorLens, MdAttachFile } from "react-icons/md";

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
  attachments = [], // Add this prop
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

  // Process content to remove special tag syntax for cleaner preview
  const getCleanContent = (text) => {
    if (!text) return '';
    
    // Remove location, date, time, and file tags with a simpler representation
    // and make them bold with <strong> tags
    let cleaned = text
      .replace(/@location\{([^}]+)\}/g, '<strong>📍 $1</strong>') 
      .replace(/!date\{([^}]+)\}/g, '<strong>📅 $1</strong>')
      .replace(/#time\{([^}]+)\}/g, '<strong>🕒 $1</strong>')
      .replace(/\$file\{([^}]+)\}/g, '<strong>📎 $1</strong>'); 
    
    // Use a longer but safe truncation that won't break HTML tags
    if (cleaned.length > 370) {
      const truncated = cleaned.substring(0, 370);
      // Check if we're in the middle of an HTML tag
      const lastOpeningTag = truncated.lastIndexOf('<');
      const lastClosingTag = truncated.lastIndexOf('>');
      
      if (lastOpeningTag > lastClosingTag) {
        // We're inside a tag, so truncate before the tag
        return truncated.substring(0, lastOpeningTag) + '...';
      }
      return truncated + '...';
    }
    
    return cleaned;
  };

  return (
    <div
      className={`border rounded p-5 hover:shadow-xl transition-all ease-in-out cursor-pointer h-[260px] flex flex-col ${colors[colorIndex].bg} ${colors[colorIndex].border}`}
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
      <div className="flex items-center justify-between mt-auto pt-2">
        <div className="flex flex-wrap gap-1 overflow-hidden" style={{maxWidth: "calc(100% - 110px)"}}>
          {/* Display tags with "show more" indicator when needed */}
          {tags && tags.length > 0 && (
            <>
              {tags.slice(0, 2).map((tag, index) => (
                <span 
                  key={index}
                  onClick={(e) => {
                    e.stopPropagation();
                    onTagClick(tag);
                  }}
                  className="bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs px-2 py-1 rounded hover:bg-slate-300 dark:hover:bg-slate-600 cursor-pointer truncate max-w-[100px]"
                  title={tag}
                >
                  #{tag.length > 15 ? tag.substring(0, 15) + '...' : tag}
                </span>
              ))}
              {tags.length > 2 && (
                <span 
                  className="bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs px-2 py-1 rounded cursor-pointer"
                  title={tags.slice(2).join(', ')}
                >
                  +{tags.length - 2}
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-3 flex-shrink-0" data-ignore-card-click="true">
          {/* Attachment indicator */}
          {attachments && attachments.length > 0 && (
            <div className="relative" title={`${attachments.length} attachment${attachments.length !== 1 ? 's' : ''}`}>
              <MdAttachFile 
                className="text-xl icon-btn text-slate-500/85 hover:text-slate-600/85 dark:hover:text-slate-300 dark:text-slate-400"
                data-ignore-card-click="true"
              />
              {attachments.length > 1 && (
                <span className="absolute -top-2 -right-2 bg-primary text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
                  {attachments.length}
                </span>
              )}
            </div>
          )}
          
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
  );
};

export default NoteCard;
