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
        className="fixed p-5 w-72 bg-white dark:bg-slate-800 dark:border-slate-700 border rounded-md shadow-lg"
        style={{
          top: `${dropdownPosition.top + 5}px`,
          right: `${dropdownPosition.right}px`,
          zIndex: 99999
        }}
      >
        <div className="flex flex-col items-center mb-5">
          <div className="w-14 h-14 mb-2 rounded-full bg-primary text-white dark:bg-blue-600 flex items-center justify-center">
            <span className="text-xl font-medium">{initials}</span>
          </div>

          <h6 className="text-center font-medium dark:text-white">
            {userInfo?.fullName}
          </h6>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {userInfo?.email}
          </span>
        </div>

        <button
          className="w-full flex items-center gap-2 px-3 py-2 bg-slate-100 dark:bg-slate-700 dark:text-white dark:hover:bg-slate-600 rounded hover:bg-slate-200"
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