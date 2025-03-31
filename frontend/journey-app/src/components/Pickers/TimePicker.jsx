import React, { useState, useRef, useEffect } from "react";
import { MdClose, MdCheck, MdOutlineAccessTime } from "react-icons/md";

const TimePicker = ({ isOpen, onSelect, onClose, position }) => {
  const [selectedHour, setSelectedHour] = useState(12);
  const [selectedMinute, setSelectedMinute] = useState(0);
  const [selectedPeriod, setSelectedPeriod] = useState("PM");
  const modalRef = useRef(null);
  const [adjustedPosition, setAdjustedPosition] = useState({ top: 0, left: 0 });

  // Update position when component mounts or position changes
  useEffect(() => {
    if (isOpen && position) {
      // Calculate adjustments to ensure the picker stays within viewport
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      // Picker dimensions
      const pickerWidth = 260;
      const pickerHeight = 340;
      
      let { top, left } = position;
      
      // Adjust if too close to right edge of viewport
      if (left + pickerWidth > viewportWidth - 20) {
        left = Math.max(20, viewportWidth - pickerWidth - 20);
      }
      left += 30; // Add some padding from the left edge
      
      // Adjust if too close to bottom edge of viewport
      if (top + pickerHeight > viewportHeight - 20) {
        top = Math.max(20, viewportHeight - pickerHeight - 20);
        top -= 80; // Add some padding from the bottom
      }
      
      setAdjustedPosition({ top, left });
    }
  }, [isOpen, position]);

  // Add click outside handler
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Generate hours 1-12
  const hours = Array.from({ length: 12 }, (_, i) => i + 1);
  
  // Generate minutes from 0 to 55 in increments of 5
  const minutes = Array.from({ length: 12 }, (_, i) => i * 5);

  const handleHourChange = (hour) => {
    setSelectedHour(hour);
  };

  const handleMinuteChange = (minute) => {
    setSelectedMinute(minute);
  };

  const handlePeriodChange = (period) => {
    setSelectedPeriod(period);
  };

  const handleConfirm = () => {
    const formattedMinute = selectedMinute.toString().padStart(2, "0");
    onSelect(`${selectedHour}:${formattedMinute} ${selectedPeriod}`);
  };

  return (
    <div
      ref={modalRef}
      className="fixed z-20 bg-white dark:bg-slate-800 rounded-lg shadow-lg border dark:border-slate-700 w-64"
      style={{
        top: `${adjustedPosition.top}px`,
        left: `${adjustedPosition.left}px`,
      }}
    >
      <div className="p-3 border-b dark:border-slate-700 flex items-center justify-between">
        <div className="flex items-center">
          <MdOutlineAccessTime className="text-primary mr-2" size={18} />
          <h3 className="font-medium dark:text-white">Select Time</h3>
        </div>
        <button
          onClick={onClose}
          className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <MdClose size={18} />
        </button>
      </div>

      <div className="p-4">
        {/* Time picker UI */}
        <div className="flex items-start justify-between space-x-2">
          {/* Hours - Single column */}
          <div className="flex-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1 text-center">
              Hour
            </label>
            <div className="h-48 overflow-y-auto border dark:border-slate-700 rounded">
              {hours.map((hour) => (
                <div
                  key={hour}
                  onClick={() => handleHourChange(hour)}
                  className={`h-8 flex items-center justify-center cursor-pointer text-sm
                    ${
                      selectedHour === hour
                        ? "bg-primary text-white"
                        : "hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    }`}
                >
                  {hour}
                </div>
              ))}
            </div>
          </div>

          <div className="text-xl font-bold dark:text-white self-center">:</div>

          {/* Minutes - 5 minute increments */}
          <div className="flex-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1 text-center">
              Minute
            </label>
            <div className="h-48 overflow-y-auto border dark:border-slate-700 rounded">
              {minutes.map((minute) => (
                <div
                  key={minute}
                  onClick={() => handleMinuteChange(minute)}
                  className={`h-8 flex items-center justify-center cursor-pointer text-sm
                    ${
                      selectedMinute === minute
                        ? "bg-primary text-white"
                        : "hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    }`}
                >
                  {minute.toString().padStart(2, "0")}
                </div>
              ))}
            </div>
          </div>

          {/* AM/PM */}
          <div className="flex flex-col justify-start space-y-2">
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1 text-center">
              &nbsp;
            </label>
            <div
              onClick={() => handlePeriodChange("AM")}
              className={`h-10 w-12 flex items-center justify-center rounded cursor-pointer
                ${
                  selectedPeriod === "AM"
                    ? "bg-primary text-white"
                    : "border dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                }`}
            >
              AM
            </div>
            <div
              onClick={() => handlePeriodChange("PM")}
              className={`h-10 w-12 flex items-center justify-center rounded cursor-pointer
                ${
                  selectedPeriod === "PM"
                    ? "bg-primary text-white"
                    : "border dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                }`}
            >
              PM
            </div>
          </div>
        </div>
      </div>

      <div className="p-3 border-t dark:border-slate-700 flex justify-end">
        <button
          onClick={handleConfirm}
          className="flex items-center text-xs px-3 py-1 bg-primary text-white rounded hover:bg-blue-600"
        >
          <MdCheck size={16} className="mr-1" /> Select
        </button>
      </div>
    </div>
  );
};

export default TimePicker;