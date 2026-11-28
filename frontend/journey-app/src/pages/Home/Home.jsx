import React, { useEffect, useState } from "react";
import Navbar from "../../components/Navbar/Navbar";
import NoteCard from "../../components/Cards/NoteCard";
import Toast from "../../components/ToastMessage/Toast";
import EmptyCard from "../../components/EmptyCard/EmptyCard";
import ConfirmationModal from "../../components/Modals/ConfirmationModal";
import { MdAdd } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import axiosInstance from "../../utils/axiosInstance";
import AddNotesImg from "../../assets/images/add-notes.svg";
import noDataImg from "../../assets/images/no-notes.svg";

const Home = () => {
  const [showToastMsg, setShowToastMsg] = useState({
    isShown: false,
    message: "",
    type: "add",
  });

  const [allNotes, setAllNotes] = useState([]);
  const [userInfo, setUserInfo] = useState(null);
  const [isSearch, setIsSearch] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortType, setSortType] = useState(() => {
    return localStorage.getItem('noteSortPreference') || 'date-newest';
  });
  const navigate = useNavigate();
  
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState(null);

  const handleEdit = (noteDetails) => {
    navigate(`/note/${noteDetails._id}`);
  };

  const showToastMessage = (message, type) => {
    setShowToastMsg({
      isShown: true,
      message,
      type,
    });
  };

  const handleCloseToast = () => {
    setShowToastMsg({
      isShown: false,
      message: "",
    });
  };

  // Get User Info
  const getUserInfo = async () => {
    try {
      const response = await axiosInstance.get("/get-user");
      if (response.data && response.data.user) {
        setUserInfo(response.data.user);
      }
    } catch (error) {
      if (error.response?.status === 401) {
        localStorage.clear();
        navigate("/login");
      }
    }
  };

  // Get all Notes
  const getAllNotes = async () => {
    try {
      const response = await axiosInstance.get("/get-all-notes");

      if (response.data && response.data.notes) {
        const notesWithColors = response.data.notes.map(note => ({
          ...note,
          colorIndex: note.colorIndex || 0 
        }));
        
        const sortedNotes = sortNotes(notesWithColors, sortType);
        setAllNotes(sortedNotes);
      }
    } catch (error) {
      if (error.response?.status === 401) {
      console.log("An unexpected error occurred. Please try again.");
      }
    }
  };

  // Handle Delete button click
  const handleDeleteClick = (noteData) => {
    setNoteToDelete(noteData);
    setShowDeleteModal(true);
  };

  // Delete Note
  const deleteNote = async () => {
    if (!noteToDelete) return;
    
    const noteId = noteToDelete._id;
    try {
      const response = await axiosInstance.delete("/delete-note/" + noteId);

      if (response.data && !response.data.error) {
        showToastMessage("Note deleted successfully", "delete");
        getAllNotes();
      }
    } catch (error) {
      if (
        error.response &&
        error.response.data &&
        error.response.data.message
      ) {
        console.log("An unexpected error occurred. Please try again.");
      }
    } finally {
      setNoteToDelete(null);
    }
  };

  // Update note color
  const updateNoteColor = async (noteData, colorIndex) => {
    const noteId = noteData._id;
    try {
      const updatedNotes = allNotes.map(note => {
        if (note._id === noteId) {
          return { ...note, colorIndex };
        }
        return note;
      });
      setAllNotes(updatedNotes);
      
      await axiosInstance.put(`/edit-note/${noteId}`, {
        colorIndex,
        title: noteData.title,
        content: noteData.content,
        tags: noteData.tags,
        isPinned: noteData.isPinned
      });
    } catch (error) {
      console.log("Failed to update note color:", error);
      getAllNotes();
    }
  };

  const onSearchNotes = async (query) => {
    try {
      if (!query || query.trim().length < 1) {
        handleClearSearch();
        return;
      }
      
      setSearchTerm(query);
      
      const searchQuery = query.trim();
      
      const response = await axiosInstance.get("/search-notes", {
        params: {
          query: searchQuery,
        },
      });

      if (response.data && response.data.notes) {
        setIsSearch(true);
        const notesWithColors = response.data.notes.map(note => ({
          ...note,
          colorIndex: note.colorIndex || 0
        }));
        
        const sortedNotes = sortNotes(notesWithColors, sortType);
        setAllNotes(sortedNotes);
      }
    } catch (error) {
      console.log(error);
    }
  };

  // Pin Note
  const updateIsPinned = async (noteData) => {
    const noteId = noteData._id;
    const newPinnedValue = !noteData.isPinned;

    try {
      const response = await axiosInstance.put(
        "/update-note-pinned/" + noteId,
        {
          isPinned: newPinnedValue,
        }
      );

      if (response.data && response.data.note) {
        showToastMessage(
          newPinnedValue
            ? "Note pinned successfully"
            : "Note unpinned successfully",
          "pin"
        );
        getAllNotes();
      }
    } catch (error) {
      console.log(error);
    }
  };

  const handleClearSearch = () => {
    setIsSearch(false);
    setSearchTerm(""); 
    getAllNotes();
  };

  const handleTagClick = (tag) => {
    setSearchTerm(tag);
    onSearchNotes(tag);
  };

const sortNotes = (notes, type) => {
  if (!notes) return [];
  
  const sortedNotes = [...notes];
  
  let sortedByType;
  switch (type) {
    case 'date-newest':
      sortedByType = sortedNotes.sort((a, b) => {
        const dateA = new Date(a.updatedOn || a.createdOn);
        const dateB = new Date(b.updatedOn || b.createdOn);
        return dateB - dateA;
      });
      break;
    case 'date-oldest':
      sortedByType = sortedNotes.sort((a, b) => {
        const dateA = new Date(a.updatedOn || a.createdOn);
        const dateB = new Date(b.updatedOn || b.createdOn);
        return dateA - dateB;
      });
      break;
    case 'title-asc':
      sortedByType = sortedNotes.sort((a, b) => a.title.localeCompare(b.title));
      break;
    case 'title-desc':
      sortedByType = sortedNotes.sort((a, b) => b.title.localeCompare(a.title));
      break;
    default:
      sortedByType = sortedNotes;
  }
  
  const pinnedNotes = sortedByType.filter(note => note.isPinned);
  const unpinnedNotes = sortedByType.filter(note => !note.isPinned);
  
  return [...pinnedNotes, ...unpinnedNotes];
};

  const handleSortChange = (newSortType) => {
    setSortType(newSortType);
    
    const sorted = sortNotes(allNotes, newSortType);
    setAllNotes(sorted);
    
    showToastMessage(`Notes sorted by ${getSortDescription(newSortType)}`, "sort");
  };

  const getSortDescription = (sortType) => {
    switch (sortType) {
      case 'date-newest': return 'date (newest first)';
      case 'date-oldest': return 'date (oldest first)';
      case 'title-asc': return 'title (A-Z)';
      case 'title-desc': return 'title (Z-A)';
      default: return 'date';
    }
  };

  useEffect(() => {
    getAllNotes();
    getUserInfo();
  }, []);

  const getEventsForNote = (noteId) => {
    try {
      const savedEvents = localStorage.getItem(`importedCalendarEvents_${noteId}`);
      if (savedEvents) {
        return JSON.parse(savedEvents) || [];
      }
    } catch (error) {
      console.error("Error loading events for note:", error);
    }
    return [];
  };

  return (
    <>
      <Navbar
        userInfo={userInfo}
        onSearchNotes={onSearchNotes}
        handleClearSearch={handleClearSearch}
        searchValue={searchTerm} 
        onSortChange={handleSortChange}
        currentSortType={sortType}
      />

      <div className="container mx-auto px-3 sm:px-4 lg:px-6">
        {allNotes.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 mt-4 sm:mt-6 lg:mt-8 pb-20 sm:pb-8">
            {allNotes.map((item) => (
              <NoteCard
                key={item._id}
                noteId={item._id}
                title={item.title}
                date={item.updatedOn || item.createdOn}
                content={item.content}
                tags={item.tags || []}
                isPinned={item.isPinned}
                colorIndex={item.colorIndex || 0}
                attachments={item.attachments || []} 
                events={getEventsForNote(item._id)}
                onEdit={() => handleEdit(item)}
                onDelete={() => handleDeleteClick(item)}
                onPinNote={() => updateIsPinned(item)}
                onTagClick={handleTagClick}
                onColorChange={(colorIndex) => updateNoteColor(item, colorIndex)}
            />
            ))}
          </div>
        ) : (
          <div className="pb-20 sm:pb-8">
            <EmptyCard
              imgSrc={isSearch ? noDataImg : AddNotesImg}
              message={
                isSearch
                  ? `No notes found matching your search query.`
                  : `You don't have any notes yet. Click on the '+' button to add a new note.`
              }
            />
          </div>
        )}
      </div>

      <button
        className="w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center rounded-2xl bg-primary hover:bg-blue-600 fixed right-4 sm:right-6 lg:right-10 bottom-4 sm:bottom-6 lg:bottom-10 shadow-lg hover:shadow-xl hover:scale-[1.03] active:scale-[0.98] transition-all z-40"
        onClick={() => navigate("/note/new")}
      >
        <MdAdd className="text-white text-[28px] sm:text-[32px]" />
      </button>

      {/* Toast notification */}
      <div className="fixed top-16 sm:top-14 right-2 sm:right-4 z-50 max-w-[calc(100vw-1rem)] sm:max-w-none">
        <Toast
          isShown={showToastMsg.isShown}
          message={showToastMsg.message}
          type={showToastMsg.type}
          onClose={handleCloseToast}
        />
      </div>
      
      {/* Delete confirmation modal */}
      <ConfirmationModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={deleteNote}
        title="Delete Note"
        message="Are you sure you want to delete this note? This action cannot be undone."
      />
    </>
  );
};

export default Home;