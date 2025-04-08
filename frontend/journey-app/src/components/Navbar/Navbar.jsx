import React, { useState, useEffect, useRef } from "react";
import ProfileInfo from "../Cards/ProfileInfo";
import { useNavigate, Link, useLocation } from "react-router-dom";
import SearchBar from "../SearchBar/Searchbar";
import DarkModeToggle from "../DarkModeToggle/DarkModeToggle";
import WaypointLogo from "../../assets/images/waypoint.png";
import { MdSort, MdMap, MdCalendarMonth } from "react-icons/md";
import ReactDOM from "react-dom";

const Navbar = ({ userInfo, onSearchNotes, handleClearSearch, searchValue, onSortChange, pageTitle }) => {
  const [searchQuery, setSearchQuery] = useState(searchValue || "");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation(); // Use location to determine current page
  const sortMenuRef = useRef(null);
  const sortButtonRef = useRef(null);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, right: 0 });

  // Check if we're on the home page
  const isHomePage = location.pathname === "/" || location.pathname === "/dashboard";

  useEffect(() => {
    setSearchQuery(searchValue || "");
  }, [searchValue]);

  // Close sort menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        sortMenuRef.current && 
        !sortMenuRef.current.contains(event.target) &&
        sortButtonRef.current &&
        !sortButtonRef.current.contains(event.target)
      ) {
        setSortMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (sortMenuOpen && sortButtonRef.current) {
      const rect = sortButtonRef.current.getBoundingClientRect();
      setDropdownPosition({
        top: rect.bottom,
        right: window.innerWidth - rect.right
      });
    }
  }, [sortMenuOpen]);

  const onLogout = () => {
    localStorage.clear();
    navigate("/login");
  };

  const handleSearch = (query) => {
    if (query && query.trim()) {
      onSearchNotes(query);
    }
  };

  const onClearSearch = () => {
    setSearchQuery("");
    handleClearSearch && handleClearSearch();
  };

  const handleLogoClick = () => {
    onClearSearch(); 
    navigate("/dashboard"); 
  };

  const handleSort = (sortType) => {
    if (onSortChange) {
      onSortChange(sortType);
    }
    setSortMenuOpen(false);
  };

  const handleMapClick = () => {
    navigate('/map');
  };

  const handleCalendarClick = () => {
    navigate('/calendar');
  };

  const renderSortDropdown = () => {
    if (!sortMenuOpen) return null;
    
    return ReactDOM.createPortal(
      <div 
        ref={sortMenuRef}
        className="fixed p-1 w-48 bg-white dark:bg-slate-800 dark:border-slate-700 border rounded-md shadow-lg"
        style={{
          top: `${dropdownPosition.top + 5}px`,
          right: `${dropdownPosition.right}px`,
          zIndex: 99999
        }}
      >
        <div className="py-1">
          <button 
            onClick={() => handleSort('date-newest')} 
            className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-600 rounded-md"
          >
            Date (Newest first)
          </button>
          <button 
            onClick={() => handleSort('date-oldest')} 
            className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-600 rounded-md"
          >
            Date (Oldest first)
          </button>
          <button 
            onClick={() => handleSort('title-asc')} 
            className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-600 rounded-md"
          >
            Title (A-Z)
          </button>
          <button 
            onClick={() => handleSort('title-desc')} 
            className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-600 rounded-md"
          >
            Title (Z-A)
          </button>
        </div>
      </div>,
      document.body
    );
  };

  return (
    <div className="bg-white dark:bg-slate-800 flex items-center justify-between px-6 py-2 drop-shadow transition-colors">
      {/* Logo section - keep left-aligned */}
      <div className="flex-shrink-0">
        <Link 
          to="/dashboard" 
          className="flex items-center gap-2 hover:opacity-90 transition-opacity"
          onClick={handleLogoClick}
        >
          <img src={WaypointLogo} alt="Waypoint" className="w-10 h-10" />
          <h2 className="text-xl font-medium text-black dark:text-white">Waypoint</h2>
        </Link>
      </div>

      {/* Center section with either page title or search functionality */}
      <div className="flex items-center justify-center gap-4">
        {pageTitle ? (
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white">
            {pageTitle}
          </h1>
        ) : (
          <div className="w-full grid grid-cols-3 gap-4">
            {/* Map button (only on home page) */}
            <div className="flex justify-end">
              {isHomePage && (
                <button
                  onClick={handleMapClick}
                  className="flex items-center gap-1.5 px-3 py-2 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-800/40 text-blue-600 dark:text-blue-400 rounded-md transition-colors"
                  title="View Map"
                >
                  <MdMap className="text-lg" />
                  <span className="text-sm">Map</span>
                </button>
              )}
            </div>
            
            {/* Search bar - centered */}
            <div className="w-full">
              {onSearchNotes && (
                <SearchBar
                  value={searchQuery}
                  onChange={({ target }) => {
                    setSearchQuery(target.value);
                  }}
                  handleSearch={handleSearch}
                  onClearSearch={onClearSearch}
                />
              )}
            </div>
            
            {/* Calendar button (only on home page) */}
            <div className="flex justify-start">
              {isHomePage && (
                <button
                  onClick={handleCalendarClick}
                  className="flex items-center gap-1.5 px-3 py-2 bg-orange-50 hover:bg-orange-100 dark:bg-orange-900/30 dark:hover:bg-orange-800/40 text-orange-600 dark:text-orange-400 rounded-md transition-colors"
                  title="View Calendar"
                >
                  <MdCalendarMonth className="text-lg" />
                  <span className="text-sm">Calendar</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Controls section - keep right-aligned */}
      <div className="flex items-center gap-4 flex-shrink-0">
        {/* Sort Button */}
        {onSortChange && (
          <div className="relative">
            <button 
              ref={sortButtonRef}
              onClick={() => setSortMenuOpen(!sortMenuOpen)} 
              className="flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 p-2 rounded-md"
              title="Sort notes"
            >
              <MdSort className="text-xl" />
              <span className="hidden sm:inline text-sm">Sort</span>
            </button>
            
            {renderSortDropdown()}
          </div>
        )}
        <DarkModeToggle />
        {userInfo && <ProfileInfo userInfo={userInfo} onLogout={onLogout} />}
      </div>
    </div>
  );
};

export default Navbar;