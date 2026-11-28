import React from "react";
import { FaMagnifyingGlass } from "react-icons/fa6";
import { IoMdClose } from "react-icons/io";

const SearchBar = ({ value, onChange, handleSearch, onClearSearch }) => {
  const handleInputChange = (e) => {
    const newValue = e.target.value;
    onChange(e);
    
    if (newValue.trim()) {
      handleSearch(newValue);
    } else {
      onClearSearch();
    }
  };

  return (
    <div className="w-full flex items-center px-3.5 sm:px-4 bg-slate-100/90 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-xl focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition">
      <FaMagnifyingGlass
        className="text-slate-400 dark:text-slate-300 mr-2 flex-shrink-0"
      />
      <input
        type="text"
        placeholder="Search notes"
        className="w-full text-sm bg-transparent dark:text-white py-2.5 sm:py-3 outline-none"
        value={value}
        onChange={handleInputChange}
      />

      {value && (
        <IoMdClose
          className="text-lg sm:text-xl text-slate-500 dark:text-slate-300 cursor-pointer hover:text-black dark:hover:text-white flex-shrink-0 ml-2"
          onClick={onClearSearch}
        />
      )}
    </div>
  );
};

export default SearchBar;
