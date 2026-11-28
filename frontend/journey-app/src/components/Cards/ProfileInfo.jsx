import React, { useRef, useState, useEffect } from "react";
import { MdLogout } from "react-icons/md";
import { getInitials } from "../../utils/helper";
import ReactDOM from "react-dom";

const ProfileInfo = ({ userInfo, onLogout }) => {
  const [showProfileInfo, setShowProfileInfo] = useState(false);
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, right: 0 });

  const handleClickOutside = (event) => {
    if (
      dropdownRef.current && 
      !dropdownRef.current.contains(event.target) &&
      buttonRef.current &&
      !buttonRef.current.contains(event.target)
    ) {
      setShowProfileInfo(false);
    }
  };

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (showProfileInfo && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setDropdownPosition({
        top: rect.bottom,
        right: window.innerWidth - rect.right
      });
    }
  }, [showProfileInfo]);
  
  const initials = getInitials(userInfo?.fullName || "");

  const renderDropdown = () => {
    if (!showProfileInfo) return null;
    
    return ReactDOM.createPortal(
      <div 
        ref={dropdownRef}
        className="fixed p-4 sm:p-5 w-64 sm:w-72 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 border rounded-2xl shadow-xl"
        style={{
          top: `${dropdownPosition.top + 8}px`,
          right: `${dropdownPosition.right}px`,
          zIndex: 99999
        }}
      >
        <div className="flex flex-col items-center mb-4 sm:mb-5">
          <div className="w-12 h-12 sm:w-14 sm:h-14 mb-2 rounded-full bg-primary text-white dark:bg-blue-600 flex items-center justify-center">
            <span className="text-lg sm:text-xl font-medium">{initials}</span>
          </div>

          <h6 className="text-center font-medium dark:text-white text-sm sm:text-base">
            {userInfo?.fullName}
          </h6>
          <span className="text-xs text-slate-500 dark:text-slate-400 text-center break-all">
            {userInfo?.email}
          </span>
        </div>

        <button
          className="w-full min-h-[40px] flex items-center justify-center gap-2 px-3 py-2 bg-slate-100 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 rounded-xl font-medium hover:bg-slate-200 text-sm transition touch-manipulation"
          onClick={onLogout}
        >
          <MdLogout /> Logout
        </button>
      </div>,
      document.body
    );
  };

  return (
    <div className="relative">
      <div
        ref={buttonRef}
        className="w-10 h-10 rounded-full bg-primary text-white dark:bg-blue-600 flex items-center justify-center cursor-pointer"
        onClick={() => setShowProfileInfo(!showProfileInfo)}
      >
        <span className="text-sm font-medium">{initials}</span>
      </div>

      {renderDropdown()}
    </div>
  );
};

export default ProfileInfo;