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
    <div className="w-96 flex items-center px-4 bg-slate-100 dark:bg-slate-700 rounded-md">
      <FaMagnifyingGlass
        className="text-slate-400 dark:text-slate-300 mr-2"
      />
      <input
        type="text"
        placeholder="Search notes by title, content, or #tags"
        className="w-full text-sm bg-transparent dark:text-white py-3 outline-none"
        value={value}
        onChange={handleInputChange}
      />

      {value && (
        <IoMdClose
          className="text-xl text-slate-500 dark:text-slate-300 cursor-pointer hover:text-black dark:hover:text-white"
          onClick={onClearSearch}
        />
      )}
    </div>
  );
};

export default SearchBar;
