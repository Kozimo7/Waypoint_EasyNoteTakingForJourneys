import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import CalendarView from "../../components/SidePanel/Calendar/CalendarView";
import Toast from "../../components/ToastMessage/Toast";
import axiosInstance from "../../utils/axiosInstance";

const CalendarPage = () => {
  const navigate = useNavigate();
  const [userInfo, setUserInfo] = useState(null);
  const [notes, setNotes] = useState([]);
  const [selectedNote, setSelectedNote] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showToastMsg, setShowToastMsg] = useState({
    isShown: false,
    message: "",
    type: "info",
  });

  const [weatherData, setWeatherData] = useState({});
  const [fullWeatherResults, setFullWeatherResults] = useState([]);

  useEffect(() => {
    getUserInfo();
    getAllNotes();
  }, []);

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

  const getAllNotes = async () => {
    try {
      setIsLoading(true);
      const response = await axiosInstance.get("/get-notes");
      if (response.data && response.data.notes) {
        setNotes(response.data.notes);
        // Select the first note by default if available
        if (response.data.notes.length > 0) {
          setSelectedNote(response.data.notes[0]);
        }
      }
    } catch (error) {
      console.error("Error fetching notes:", error);
      showToastMessage("Failed to load notes", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const showToastMessage = (message, type = "info") => {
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
      type: "info",
    });
  };

  const handleNoteSelect = (note) => {
    setSelectedNote(note);
    // Clear weather data when changing notes
    setWeatherData({});
    setFullWeatherResults([]);
  };

  return (
    <>
      <Navbar userInfo={userInfo} />

      <div className="container mx-auto px-4 py-6">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white mb-6">
          Travel Calendar
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {/* Notes sidebar */}
          <div className="md:col-span-1 bg-white dark:bg-slate-800 rounded-lg shadow-md p-4">
            <h2 className="font-semibold text-lg text-slate-700 dark:text-white mb-4">
              My Notes
            </h2>

            {isLoading ? (
              <div className="flex justify-center my-8">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
              </div>
            ) : notes.length > 0 ? (
              <ul className="space-y-2 max-h-[calc(100vh-220px)] overflow-y-auto">
                {notes.map((note) => (
                  <li
                    key={note._id}
                    onClick={() => handleNoteSelect(note)}
                    className={`p-3 rounded-md cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors ${
                      selectedNote?._id === note._id
                        ? "bg-blue-50 dark:bg-blue-900/20 border-l-4 border-primary"
                        : ""
                    }`}
                  >
                    <h3 className="font-medium text-slate-800 dark:text-white">
                      {note.title}
                    </h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                      {note.content}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-center text-slate-500 dark:text-slate-400 py-6">
                No notes available. Create a note to see it on the calendar.
              </p>
            )}
          </div>

          {/* Calendar view */}
          <div className="md:col-span-3 bg-white dark:bg-slate-800 rounded-lg shadow-md p-4">
            <div className="h-[calc(100vh-220px)]">
              {selectedNote ? (
                <CalendarView
                  content={selectedNote.content}
                  weatherData={weatherData}
                  fullWeatherResults={fullWeatherResults}
                />
              ) : (
                <div className="h-full flex items-center justify-center bg-slate-50 dark:bg-slate-700 rounded-lg">
                  <div className="text-center p-8">
                    <p className="text-slate-500 dark:text-slate-400">
                      {notes.length > 0
                        ? "Select a note to view on the calendar"
                        : "Create notes with date tags to see them on the calendar"}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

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

export default CalendarPage;
