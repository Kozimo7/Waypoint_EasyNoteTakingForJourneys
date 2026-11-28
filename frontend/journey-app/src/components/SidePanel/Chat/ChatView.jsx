import React, { useState, useRef, useEffect } from "react";
import { sendMessage, clearChatHistory, loadConversationFromStorage } from "../../../utils/chat";
import { FaLocationArrow, FaPaperPlane, FaTrash, FaFileExport } from "react-icons/fa";

const ChatView = ({ onExportToNote, noteId = 'global' }) => {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    try {
      const savedMessages = loadConversationFromStorage(noteId);
      if (savedMessages && savedMessages.length > 0) {
        const formattedMessages = savedMessages.map(msg => ({
          text: msg.content,
          sender: msg.role === 'user' ? 'user' : 'ai'
        }));
        setMessages(formattedMessages);
      } else {
        setMessages([]);
      }
    } catch (error) {
      console.error("Error loading chat history:", error);
    }
  }, [noteId]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleInputChange = (e) => {
    setInput(e.target.value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = { text: input, sender: "user" };
    setMessages((prev) => [...prev, userMessage]);
    
    setInput("");
    
    setIsLoading(true);
    
    try {
      const response = await sendMessage(input, noteId);
      
      const aiMessage = { text: response, sender: "ai" };
      setMessages((prev) => [...prev, aiMessage]);
    } catch (error) {
      console.error("Chat error details:", error);
      
      let errorMessage = "Sorry, I couldn't process your request. Please try again.";
      
      if (error.response && error.response.data) {
        if (error.response.data.error) {
          errorMessage = `Error: ${error.response.data.error.message || error.response.data.error}`;
        }
      } else if (error.message) {
        errorMessage = `Error: ${error.message}`;
      }
      
      setMessages((prev) => [...prev, { 
        text: errorMessage, 
        sender: "ai", 
        isError: true 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearChat = () => {
    setMessages([]);
    clearChatHistory(noteId);
  };

  const handleExportResponse = (messageText) => {
    const transformedText = messageText
    
    if (typeof onExportToNote === 'function') {
      onExportToNote(transformedText);
    } else {
      navigator.clipboard.writeText(transformedText)
        .then(() => {})
        .catch(err => {
          console.error("Failed to copy text: ", err);
        });
    }
  };

  const handleExportAllToNote = () => {
    if (messages.length === 0) return;
    
    const aiResponses = messages
      .filter(msg => msg.sender === 'ai' && !msg.isError)
      .map(msg => msg.text)
      .join('\n\n');
    
    if (typeof onExportToNote === 'function') {
      onExportToNote(aiResponses);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
      {/* Chat Header */}
      <div className="flex justify-between items-center p-3 border-b dark:border-slate-700">
        <div className="flex items-center">
          <FaLocationArrow className="mr-2 text-primary" />
          <h3 className="font-medium dark:text-white">Journey Assistant</h3>
        </div>
        <div className="flex items-center">
          {messages.length > 0 && (
            <button 
              onClick={handleExportAllToNote}
              className="text-gray-500 hover:text-primary dark:text-gray-400 mr-3"
              title="Export all AI responses"
            >
              <FaFileExport size={14} />
            </button>
          )}
          <button 
            onClick={handleClearChat}
            className="text-gray-500 hover:text-red-500 dark:text-gray-400"
            title="Clear chat history"
          >
            <FaTrash size={14} />
          </button>
        </div>
      </div>
      
      {/* Messages Container */}
      <div className="flex-1 p-4 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-500 dark:text-gray-400 text-center">
            <div>
              <p>Hi! I'm your Journey planning assistant.</p>
              <p className="text-sm mt-2">Ask me about places to visit, travel tips, or help with planning your trip.</p>
            </div>
          </div>
        ) : (
          messages.map((msg, index) => (
            <div 
              key={index} 
              className={`mb-4 ${msg.sender === 'user' ? 'text-right' : 'text-left'}`}
            >
              <div className="relative">
                <div 
                  className={`inline-block max-w-[85%] p-3.5 rounded-2xl text-sm ${
                    msg.sender === 'user' 
                      ? 'bg-primary text-white rounded-tr-sm' 
                      : msg.isError 
                        ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200 rounded-tl-sm' 
                        : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100 rounded-tl-sm'
                  }`}
                >
                  <div className="whitespace-pre-wrap relative pb-6">
                    {msg.text}
                    
                    {/* Export button */}
                    {msg.sender === 'ai' && !msg.isError && (
                      <button 
                        onClick={() => handleExportResponse(msg.text)}
                        className="absolute bottom-0 right-0 text-primary hover:text-blue-600 transition-colors flex items-center text-xs"
                        title="Export to note"
                      >
                        <FaFileExport size={12} className="mr-1" />
                        <span>Export</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
        {isLoading && (
          <div className="text-left mb-4">
            <div className="inline-block p-3 rounded-lg bg-gray-100 dark:bg-slate-700 text-gray-800 dark:text-gray-200 rounded-tl-none">
              <div className="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      
      {/* Input Form */}
      <form onSubmit={handleSubmit} className="p-3 border-t dark:border-slate-700">
        <div className="flex items-end gap-2">
          <div className="relative flex-grow focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-0 rounded-md">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => {
                handleInputChange(e);
                e.target.style.height = "40px"; 
                e.target.style.height = `${Math.min(e.target.scrollHeight, 150)}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder="Ask about your journey..."
              className="w-full p-3 border rounded-md focus:outline-none dark:bg-slate-700 dark:border-slate-600 dark:text-white min-h-[40px] max-h-[150px] resize-none overflow-y-auto"
              disabled={isLoading}
              rows={1}
            />
          </div>
          
          <button
            type="submit"
            className="bg-primary text-white p-2 rounded-full hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 w-10 h-10 flex items-center justify-center flex-shrink-0"
            disabled={isLoading || !input.trim()}
          >
            {isLoading ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <FaPaperPlane size={14} />
            )}
          </button>
        </div>
      </form>

      <style jsx>{`
        .typing-indicator {
          display: flex;
          align-items: center;
        }
        
        .typing-indicator span {
          height: 8px;
          width: 8px;
          background: #666;
          border-radius: 50%;
          display: inline-block;
          margin-right: 5px;
          opacity: 0.4;
          animation: typing 1s infinite;
        }
        
        .typing-indicator span:nth-child(1) {
          animation-delay: 0s;
        }
        
        .typing-indicator span:nth-child(2) {
          animation-delay: 0.2s;
        }
        
        .typing-indicator span:nth-child(3) {
          animation-delay: 0.4s;
          margin-right: 0;
        }
        
        @keyframes typing {
          0% { opacity: 0.4; transform: translateY(0); }
          50% { opacity: 1; transform: translateY(-5px); }
          100% { opacity: 0.4; transform: translateY(0); }
        }
        
        @keyframes fadeInOut {
          0% { opacity: 0; }
          10% { opacity: 1; }
          90% { opacity: 1; }
          100% { opacity: 0; }
        }
        
        .animate-fade-in-out {
          animation: fadeInOut 2s ease-in-out;
        }
      `}</style>
    </div>
  );
};

export default ChatView;