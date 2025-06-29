import React, { useState, useRef, useEffect } from "react";
import {
  MdChevronLeft,
  MdChevronRight,
  MdClose,
  MdCheck,
} from "react-icons/md";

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

const DatePicker = ({ isOpen, onSelect, onClose, position }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const modalRef = useRef(null);
  const [adjustedPosition, setAdjustedPosition] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (isOpen && position) {
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      
      const pickerWidth = 280;
      const pickerHeight = 420;
      
      let { top, left } = position;
      
      if (left + pickerWidth > viewportWidth - 20) {
        left = Math.max(20, viewportWidth - pickerWidth - 20);
      }
      left += 30; 
      
      if (top + pickerHeight > viewportHeight - 20) {
        top = Math.max(20, viewportHeight - pickerHeight - 20);
        top -= 80; 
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
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const month = currentDate.getMonth();
  const year = currentDate.getFullYear();

  const firstDayOfMonth = new Date(year, month, 1).getDay();

  const mondayBasedFirstDay = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;

  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const generateCalendarGrid = () => {
    const days = [];

    for (let i = 0; i < mondayBasedFirstDay; i++) {
      days.push(<div key={`empty-${i}`} className="h-8 w-8"></div>);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const isSelected =
        selectedDate.getDate() === day &&
        selectedDate.getMonth() === month &&
        selectedDate.getFullYear() === year;

      const isToday =
        new Date().getDate() === day &&
        new Date().getMonth() === month &&
        new Date().getFullYear() === year;

      days.push(
        <div
          key={day}
          className={`h-8 w-8 flex items-center justify-center rounded-full cursor-pointer text-sm
            ${
              isSelected
                ? "bg-primary text-white"
                : isToday
                ? "border border-primary text-primary"
                : "hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
            }`}
          onClick={() => setSelectedDate(new Date(year, month, day))}
        >
          {day}
        </div>
      );
    }

    return days;
  };

  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleConfirm = () => {
    const day = selectedDate.getDate().toString().padStart(2, "0");
    const month = (selectedDate.getMonth() + 1).toString().padStart(2, "0");
    const year = selectedDate.getFullYear();

    onSelect(`${day}/${month}/${year}`);
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today);
  };

  return (
    <div
      ref={modalRef}
      className="fixed z-20 bg-white dark:bg-slate-800 rounded-lg shadow-lg border dark:border-slate-700"
      style={{
        top: `${adjustedPosition.top}px`,
        left: `${adjustedPosition.left}px`,
      }}
    >
      <div className="p-3 border-b dark:border-slate-700">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-medium dark:text-white">Select Date</h3>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <MdClose size={18} />
          </button>
        </div>

        {/* Month navigation */}
        <div className="flex justify-between items-center">
          <button
            onClick={prevMonth}
            className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <MdChevronLeft
              size={20}
              className="text-slate-600 dark:text-slate-300"
            />
          </button>

          <div className="font-medium dark:text-white">
            {MONTHS[month]} {year}
          </div>

          <button
            onClick={nextMonth}
            className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <MdChevronRight
              size={20}
              className="text-slate-600 dark:text-slate-300"
            />
          </button>
        </div>
      </div>

      <div className="p-3">
        {/* Days of week header */}
        <div className="grid grid-cols-7 gap-1 mb-2">
          {DAYS.map((day) => (
            <div
              key={day}
              className="h-8 flex items-center justify-center text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-1">{generateCalendarGrid()}</div>
      </div>

      <div className="flex items-center justify-between p-3 border-t dark:border-slate-700">
        <button
          onClick={goToToday}
          className="text-xs px-2 py-1 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded hover:bg-slate-200 dark:hover:bg-slate-600"
        >
          Today
        </button>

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

export default DatePicker;