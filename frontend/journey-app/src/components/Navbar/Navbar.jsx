import React, { useState, useEffect, useRef } from "react";
import ProfileInfo from "../Cards/ProfileInfo";
import { useNavigate, Link, useLocation } from "react-router-dom";
import SearchBar from "../SearchBar/Searchbar";
import DarkModeToggle from "../DarkModeToggle/DarkModeToggle";
import WaypointLogo from "../../assets/images/waypoint.png";
import { MdSort, MdMap, MdCalendarMonth, MdArrowDownward, MdArrowUpward } from "react-icons/md";
import ReactDOM from "react-dom";

const Navbar = ({ userInfo, onSearchNotes, handleClearSearch, searchValue, onSortChange, pageTitle, currentSortType }) => {
  const [searchQuery, setSearchQuery] = useState(searchValue || "");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const sortMenuRef = useRef(null);
  const sortButtonRef = useRef(null);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, right: 0 });

  const isHomePage = location.pathname === "/" || location.pathname === "/dashboard";

  useEffect(() => {
    setSearchQuery(searchValue || "");
  }, [searchValue]);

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
    const allKeys = Object.keys(localStorage);
    
    const keysToPreserve = allKeys.filter(key => key.startsWith('importedCalendarEvents_'));
    
    const preservedData = {};
    keysToPreserve.forEach(key => {
      preservedData[key] = localStorage.getItem(key);
    });
    
    localStorage.clear();
    
    Object.keys(preservedData).forEach(key => {
      localStorage.setItem(key, preservedData[key]);
    });
    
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
      localStorage.setItem('noteSortPreference', sortType);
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

  const getSortDisplayText = (sortType) => {
    switch (sortType) {
      case 'date-newest': return 'Newest';
      case 'date-oldest': return 'Oldest';
      case 'title-asc': return 'A-Z';
      case 'title-desc': return 'Z-A';
      default: return 'Sort';
    }
  };

  // Get icon for current sort option
  const getSortIcon = (sortType) => {
    if (sortType === 'date-newest' || sortType === 'title-desc') {
      return <MdArrowDownward className="text-sm" />;
    } else if (sortType === 'date-oldest' || sortType === 'title-asc') {
      return <MdArrowUpward className="text-sm" />;
    }
    return <MdSort className="text-xl" />;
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
            className={`w-full text-left px-4 py-2 text-sm ${currentSortType === 'date-newest' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-medium' : 'text-gray-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-600'} rounded-md`}
          >
            Date (Newest first)
          </button>
          <button 
            onClick={() => handleSort('date-oldest')} 
            className={`w-full text-left px-4 py-2 text-sm ${currentSortType === 'date-oldest' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-medium' : 'text-gray-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-600'} rounded-md`}
          >
            Date (Oldest first)
          </button>
          <button 
            onClick={() => handleSort('title-asc')} 
            className={`w-full text-left px-4 py-2 text-sm ${currentSortType === 'title-asc' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-medium' : 'text-gray-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-600'} rounded-md`}
          >
            Title (A-Z)
          </button>
          <button 
            onClick={() => handleSort('title-desc')} 
            className={`w-full text-left px-4 py-2 text-sm ${currentSortType === 'title-desc' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-medium' : 'text-gray-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-600'} rounded-md`}
          >
            Title (Z-A)
          </button>
        </div>
      </div>,
      document.body
    );
  };

  return (
    <div className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 transition-colors">
      {/* Desktop Layout */}
      <div className="hidden md:flex items-center justify-between px-6 py-2.5">
        {/* Logo section */}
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

        {/* Center section */}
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
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-800/40 text-blue-600 dark:text-blue-400 rounded-xl font-medium transition-colors"
                    title="View Map"
                  >
                    <MdMap className="text-lg" />
                    <span className="text-sm">Map</span>
                  </button>
                )}
              </div>
              
              {/* Search bar */}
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
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-orange-50 hover:bg-orange-100 dark:bg-orange-900/30 dark:hover:bg-orange-800/40 text-orange-600 dark:text-orange-400 rounded-xl font-medium transition-colors"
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

        {/* Controls section */}
        <div className="flex items-center gap-4 flex-shrink-0">
          {/* Sort Button */}
          {onSortChange && (
            <div className="relative">
              <button 
                ref={sortButtonRef}
                onClick={() => setSortMenuOpen(!sortMenuOpen)} 
                className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 p-2 rounded-md"
                title={`Currently sorted by: ${getSortDisplayText(currentSortType)}`}
              >
                {getSortIcon(currentSortType)}
                <span className="text-sm">{getSortDisplayText(currentSortType)}</span>
              </button>
              
              {renderSortDropdown()}
            </div>
          )}
          <DarkModeToggle />
          {userInfo && <ProfileInfo userInfo={userInfo} onLogout={onLogout} />}
        </div>
      </div>

      {/* Mobile Layout */}
      <div className="md:hidden drop-shadow">
        {/* Top row - Logo and controls */}
        <div className="flex items-center justify-between px-4 py-2">
          <Link 
            to="/dashboard" 
            className="flex items-center gap-2 hover:opacity-90 transition-opacity"
            onClick={handleLogoClick}
          >
            <img src={WaypointLogo} alt="Waypoint" className="w-8 h-8" />
            <h2 className="text-lg font-medium text-black dark:text-white">Waypoint</h2>
          </Link>

          <div className="flex items-center gap-2">
            {/* Sort Button */}
            {onSortChange && (
              <div className="relative">
                <button 
                  ref={sortButtonRef}
                  onClick={() => setSortMenuOpen(!sortMenuOpen)} 
                  className="flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 p-2 rounded-md"
                  title={`Currently sorted by: ${getSortDisplayText(currentSortType)}`}
                >
                  {getSortIcon(currentSortType)}
                  <span className="text-xs hidden sm:inline">{getSortDisplayText(currentSortType)}</span>
                </button>
                
                {renderSortDropdown()}
              </div>
            )}
            <DarkModeToggle />
            {userInfo && <ProfileInfo userInfo={userInfo} onLogout={onLogout} />}
          </div>
        </div>

        {/* Second row - Search and navigation buttons */}
        {!pageTitle && (
          <div className="px-4 pb-3 space-y-3">
            {/* Search bar */}
            {onSearchNotes && (
              <div className="w-full">
                <SearchBar
                  value={searchQuery}
                  onChange={({ target }) => {
                    setSearchQuery(target.value);
                  }}
                  handleSearch={handleSearch}
                  onClearSearch={onClearSearch}
                />
              </div>
            )}
            
            {/* Navigation buttons */}
            {isHomePage && (
              <div className="flex gap-2 justify-center">
                <button
                  onClick={handleMapClick}
                  className="flex items-center gap-1.5 px-4 py-2 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-800/40 text-blue-600 dark:text-blue-400 rounded-md transition-colors flex-1 justify-center"
                  title="View Map"
                >
                  <MdMap className="text-lg" />
                  <span className="text-sm">Map</span>
                </button>
                
                <button
                  onClick={handleCalendarClick}
                  className="flex items-center gap-1.5 px-4 py-2 bg-orange-50 hover:bg-orange-100 dark:bg-orange-900/30 dark:hover:bg-orange-800/40 text-orange-600 dark:text-orange-400 rounded-md transition-colors flex-1 justify-center"
                  title="View Calendar"
                >
                  <MdCalendarMonth className="text-lg" />
                  <span className="text-sm">Calendar</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Page title for mobile */}
        {pageTitle && (
          <div className="px-4 pb-3">
            <h1 className="text-xl font-bold text-slate-800 dark:text-white text-center">
              {pageTitle}
            </h1>
          </div>
        )}
      </div>
    </div>
  );
};

export default Navbar;