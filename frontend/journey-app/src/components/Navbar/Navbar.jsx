import React, { useState, useEffect } from "react";
import ProfileInfo from "../Cards/ProfileInfo";
import { useNavigate, Link } from "react-router-dom";
import SearchBar from "../SearchBar/Searchbar";
import DarkModeToggle from "../DarkModeToggle/DarkModeToggle";
import WaypointLogo from "../../assets/images/waypoint.png";

const Navbar = ({ userInfo, onSearchNotes, handleClearSearch, searchValue }) => {
  const [searchQuery, setSearchQuery] = useState(searchValue || "");
  const navigate = useNavigate();

  useEffect(() => {
    setSearchQuery(searchValue || "");
  }, [searchValue]);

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

  return (
    <div className="bg-white dark:bg-slate-800 flex items-center justify-between px-6 py-2 drop-shadow transition-colors">
      <Link 
        to="/dashboard" 
        className="flex items-center gap-2 hover:opacity-90 transition-opacity"
        onClick={handleLogoClick}
      >
        <img src={WaypointLogo} alt="Waypoint" className="w-10 h-10" />
        <h2 className="text-xl font-medium text-black dark:text-white">Waypoint</h2>
      </Link>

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

      <div className="flex items-center gap-4">
        <DarkModeToggle />
        {userInfo && <ProfileInfo userInfo={userInfo} onLogout={onLogout} />}
      </div>
    </div>
  );
};

export default Navbar;