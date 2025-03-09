import React, { useState } from "react";
import ProfileInfo from "../Cards/ProfileInfo";
import { useNavigate } from "react-router-dom";
import SearchBar from "../SearchBar/Searchbar";
import DarkModeToggle from "../DarkModeToggle/DarkModeToggle";

const Navbar = ({ userInfo, onSearchNotes, handleClearSearch }) => {
  const [searchQuery, setSearchQuery] = useState("");

  const navigate = useNavigate();

  const onLogout = () => {
    localStorage.clear();
    navigate("/login");
  };

  const handleSearch = () => {
    if (searchQuery) {
      onSearchNotes(searchQuery);
    }
  };

  const onClearSearch = () => {
    setSearchQuery("");
    handleClearSearch && handleClearSearch();
  };

  return (
    <div className="bg-white dark:bg-slate-800 flex items-center justify-between px-6 py-2 drop-shadow transition-colors">
      <h2 className="text-xl font-medium text-black dark:text-white py-2">Waypoint</h2>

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