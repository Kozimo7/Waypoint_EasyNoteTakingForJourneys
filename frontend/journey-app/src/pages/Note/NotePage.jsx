import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import Toast from "../../components/ToastMessage/Toast";
import axiosInstance from "../../utils/axiosInstance";
import TagInput from "../../components/Input/TagInput";
import { MdDragHandle, MdSave } from "react-icons/md";

const NotePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [userInfo, setUserInfo] = useState(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState([]);
  const [isPinned, setIsPinned] = useState(false);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("map"); 

  // State for resizable panels
  const [splitPosition, setSplitPosition] = useState(65); 
  const [isDragging, setIsDragging] = useState(false);
  const splitPaneRef = useRef(null);

  // Toast state
  const [showToastMsg, setShowToastMsg] = useState({
    isShown: false,
    message: "",
    type: "add",
  });

  const isEditMode = id !== "new";

  useEffect(() => {
    getUserInfo();

    if (isEditMode) {
      fetchNoteDetails();
    }
  }, [id]);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isDragging || !splitPaneRef.current) return;

      const containerRect = splitPaneRef.current.getBoundingClientRect();
      const newSplitPosition =
        ((e.clientX - containerRect.left) / containerRect.width) * 100;

      // Limit the split position between 25% and 75%
      if (newSplitPosition >= 25 && newSplitPosition <= 75) {
        setSplitPosition(newSplitPosition);
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging]);

  const showToastMessage = (message, type = "add") => {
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
      type: "add",
    });
  };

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

  const fetchNoteDetails = async () => {
    setIsLoading(true);
    try {
      const response = await axiosInstance.get(`/get-all-notes`);
      if (response.data && response.data.notes) {
        const note = response.data.notes.find((note) => note._id === id);
        if (note) {
          setTitle(note.title);
          setContent(note.content);
          setTags(note.tags || []);
          setIsPinned(note.isPinned || false);
        } else {
          navigate("/dashboard");
        }
      }
    } catch (error) {
      setError("Failed to load note. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle pin toggle 
  const handlePinToggle = async (e) => {
    const pinValue = e.target.checked;
    setIsPinned(pinValue);

    if (isEditMode) {
      try {
        await axiosInstance.put(`/update-note-pinned/${id}`, {
          isPinned: pinValue,
        });
        showToastMessage(
          pinValue ? "Note pinned successfully" : "Note unpinned successfully",
          "pin"
        );
      } catch (error) {
        setError("Failed to update pin status. Please try again.");
        setIsPinned(!pinValue);
      }
    }
  };

  const saveNote = async () => {
    if (!title) {
      setError("Please enter the title");
      return;
    }

    if (!content) {
      setError("Please enter the content");
      return;
    }

    setError("");
    setIsLoading(true);

    try {
      const noteData = {
        title,
        content,
        tags,
        isPinned,
      };

      let response;

      if (isEditMode) {
        response = await axiosInstance.put(`/edit-note/${id}`, noteData);
        if (response.data && !response.data.error) {
          showToastMessage("Note updated successfully", "edit");
          setTimeout(() => navigate("/dashboard"), 1000);
        }
      } else {
        response = await axiosInstance.post("/add-note", noteData);
        if (response.data && !response.data.error) {
          showToastMessage("Note added successfully", "add");
          setTimeout(() => navigate("/dashboard"), 1000);
        }
      }
    } catch (error) {
      setError(
        error.response?.data?.message ||
          "Failed to save note. Please try again."
      );
      setIsLoading(false);
    }
  };

  return (
    <>
      <Navbar userInfo={userInfo} />

      <div className="flex flex-col px-2 h-[calc(100vh-64px)] pt-5">
        {/* Resizable split pane container */}
        <div
          ref={splitPaneRef}
          className="flex flex-1 bg-white dark:bg-slate-800 mx-4 mb-3 rounded-lg shadow overflow-hidden"
        >
          {/* Left panel - Note editing */}
          <div
            className="overflow-auto flex flex-col h-full"
            style={{ width: `${splitPosition}%` }}
          >
            <div className="p-6 flex-1 flex flex-col h-full">
              <div className="flex flex-col h-full">
                <div>
                  <label className="input-label block mb-2">TITLE</label>
                  <input
                    type="text"
                    className="w-full text-2xl text-slate-950 dark:text-white outline-none bg-transparent border-b border-slate-200 dark:border-slate-700 pb-2"
                    placeholder="Note title..."
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>

                <div className="mt-4 flex items-center">
                  <input
                    type="checkbox"
                    id="pinned"
                    checked={isPinned}
                    onChange={handlePinToggle}
                    className="mr-2 cursor-pointer accent-primary"
                  />
                  <label
                    htmlFor="pinned"
                    className="text-sm cursor-pointer dark:text-white"
                  >
                    Pin this note
                  </label>
                </div>

                <div className="mt-4 flex-grow flex flex-col">
                  <label className="input-label block mb-2">CONTENT</label>
                  <textarea
                    className="w-full flex-grow text-sm text-slate-950 dark:text-white outline-none bg-slate-50 dark:bg-slate-700 p-4 rounded"
                    placeholder="Write your note content here..."
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    style={{ minHeight: "250px", resize: "none" }}
                  />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div className="">
                    <label className="input-label block mb-2">TAGS</label>
                    <TagInput tags={tags} setTags={setTags} />
                  </div>

                  {/* Updated save button - smaller with icon */}
                  <div className="flex items-end justify-end">
                    <button
                      className="flex items-center gap-1 px-4 py-2 bg-primary text-white text-sm rounded hover:bg-blue-600 disabled:opacity-70"
                      onClick={saveNote}
                      disabled={isLoading}
                    >
                      <MdSave className="text-lg" />
                      {isLoading ? "Saving..." : isEditMode ? "Update" : "Save"}
                    </button>
                  </div>
                </div>

                {error && <p className="text-red-500 text-sm mt-4">{error}</p>}
              </div>
            </div>
          </div>

          {/* Resizer handle */}
          <div
            className="w-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 cursor-col-resize flex items-center justify-center"
            onMouseDown={() => setIsDragging(true)}
          >
            <MdDragHandle className="text-slate-400 dark:text-slate-500" />
          </div>

          {/* Right panel - Map/Chat tabs */}
          <div
            className="overflow-auto"
            style={{ width: `${100 - splitPosition}%` }}
          >
            {/* Tab buttons */}
            <div className="flex border-b dark:border-slate-700 sticky top-0 bg-white dark:bg-slate-800 z-10">
              <button
                className={`flex-1 py-3 text-center font-medium text-sm ${
                  activeTab === "map"
                    ? "text-primary border-b-2 border-primary"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
                }`}
                onClick={() => setActiveTab("map")}
              >
                Map
              </button>

              <button
                className={`flex-1 py-3 text-center font-medium text-sm ${
                  activeTab === "calendar"
                    ? "text-primary border-b-2 border-primary"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
                }`}
                onClick={() => setActiveTab("calendar")}
              >
                Calendar
              </button>

              <button
                className={`flex-1 py-3 text-center font-medium text-sm ${
                  activeTab === "chat"
                    ? "text-primary border-b-2 border-primary"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
                }`}
                onClick={() => setActiveTab("chat")}
              >
                Chat
              </button>
            </div>

            {/* Tab content */}
            <div className="p-6">
              {activeTab === "map" && (
                <div className="flex items-center justify-center h-[calc(100vh-180px)] text-slate-400 dark:text-slate-500">
                  <p>Map view will be implemented here</p>
                </div>
              )}
              {activeTab === "calendar" && (
                <div className="flex items-center justify-center h-[calc(100vh-180px)] text-slate-400 dark:text-slate-500">
                  <p>Calendar view will be implemented here</p>
                </div>
              )}
              {activeTab === "chat" && (
                <div className="flex items-center justify-center h-[calc(100vh-180px)] text-slate-400 dark:text-slate-500">
                  <p>Chat functionality will be implemented here</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Toast positioned with higher z-index */}
      <div className="fixed top-8 right-8 z-50">
        <Toast
          isShown={showToastMsg.isShown}
          message={showToastMsg.message}
          type={showToastMsg.type}
          onClose={handleCloseToast}
        />
      </div>
    </>
  );
};

export default NotePage;
