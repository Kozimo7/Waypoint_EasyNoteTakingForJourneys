import React, { useRef, useState, useEffect } from "react";
import { MdLogout } from "react-icons/md";
import { getInitials } from "../../utils/helper";

const ProfileInfo = ({ userInfo, onLogout }) => {
  const [showProfileInfo, setShowProfileInfo] = useState(false);
  const dropdownRef = useRef(null);

  const handleClickOutside = (event) => {
    if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
      setShowProfileInfo(false);
    }
  };

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);
  
  const initials = getInitials(userInfo?.fullName || "");

  return (
    <div className="relative" ref={dropdownRef}>
      <div
        className="w-10 h-10 rounded-full bg-primary text-white dark:bg-blue-600 flex items-center justify-center cursor-pointer"
        onClick={() => setShowProfileInfo(!showProfileInfo)}
      >
        <span className="text-sm font-medium">{initials}</span>
      </div>

      {showProfileInfo && (
        <div className="absolute right-0 top-12 p-5 w-72 bg-white dark:bg-slate-800 dark:border-slate-700 border rounded-md shadow-md">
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
        </div>
      )}
    </div>
  );
};

export default ProfileInfo;