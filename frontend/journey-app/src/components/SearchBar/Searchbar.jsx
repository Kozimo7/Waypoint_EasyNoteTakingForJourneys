import React from "react";
import { FaMagnifyingGlass } from "react-icons/fa6";
import { IoMdClose } from "react-icons/io";

const SearchBar = ({ value, onChange, handleSearch, onClearSearch }) => {
  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      if (value.trim()) {
        handleSearch();
      } else {
        onClearSearch();
      }
    }
  };

  return (
    <div className="w-80 flex items-center px-4 bg-slate-100 dark:bg-slate-700 rounded-md">
      <input
        type="text"
        placeholder="Search Notes"
        className="w-full text-xs bg-transparent dark:text-white py-[11px] outline-none"
        value={value}
        onChange={onChange}
        onKeyDown={handleKeyDown}
      />

      {value && (
        <IoMdClose
          className="text-xl text-slate-500 dark:text-slate-300 cursor-pointer hover:text-black dark:hover:text-white mr-3"
          onClick={onClearSearch}
        />
      )}

      <FaMagnifyingGlass
        className="text-slate-400 dark:text-slate-300 cursor-pointer hover:text-black dark:hover:text-white"
        onClick={() => value.trim() ? handleSearch() : onClearSearch()}
      />
    </div>
  );
};

export default SearchBar;
