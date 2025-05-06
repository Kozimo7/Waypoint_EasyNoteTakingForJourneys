import React, { useState, useRef, useEffect } from "react";
import { sendMessage, clearChatHistory, loadConversationFromStorage } from "../../../utils/chat";
import { FaLocationArrow, FaPaperPlane, FaTrash, FaFileExport } from "react-icons/fa";

const ChatView = ({ onExportToNote }) => {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [exportFeedback, setExportFeedback] = useState(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Scroll to bottom whenever messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Focus on input field when component mounts
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Load stored conversations when component mounts
  useEffect(() => {
    try {
      const savedMessages = loadConversationFromStorage();
      if (savedMessages && savedMessages.length > 0) {
        // Transform the messages to match your UI format
        const formattedMessages = savedMessages.map(msg => ({
          text: msg.content,
          sender: msg.role === 'user' ? 'user' : 'ai'
        }));
        setMessages(formattedMessages);
      }
    } catch (error) {
      console.error("Error loading chat history:", error);
    }
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleInputChange = (e) => {
    setInput(e.target.value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    // Add user message to chat
    const userMessage = { text: input, sender: "user" };
    setMessages((prev) => [...prev, userMessage]);
    
    // Clear input
    setInput("");
    
    // Show loading state
    setIsLoading(true);
    
    try {
      // Send message to API and get response
      const response = await sendMessage(input);
      
      // Add AI response to chat
      const aiMessage = { text: response, sender: "ai" };
      setMessages((prev) => [...prev, aiMessage]);
    } catch (error) {
      console.error("Chat error details:", error);
      
      // Create a more descriptive error message
      let errorMessage = "Sorry, I couldn't process your request. Please try again.";
      
      // Extract more specific error details if available
      if (error.response && error.response.data) {
        if (error.response.data.error) {
          errorMessage = `Error: ${error.response.data.error.message || error.response.data.error}`;
        }
      } else if (error.message) {
        errorMessage = `Error: ${error.message}`;
      }
      
      // Add error message to chat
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
    clearChatHistory();
  };

  const handleExportResponse = (messageText) => {
    // Transform the text to match the note format
    const transformedText = messageText
    
    // If onExportToNote is provided as a prop, call it with the transformed text
    if (typeof onExportToNote === 'function') {
      onExportToNote(transformedText);
      
      // Show feedback message
      setExportFeedback("Exported to note!");
      setTimeout(() => setExportFeedback(null), 2000); // Hide after 2 seconds
    } else {
      // Fallback: copy to clipboard if export function not provided
      navigator.clipboard.writeText(transformedText)
        .then(() => {
          setExportFeedback("Copied to clipboard!");
          setTimeout(() => setExportFeedback(null), 2000);
        })
        .catch(err => {
          console.error("Failed to copy text: ", err);
          setExportFeedback("Failed to copy.");
          setTimeout(() => setExportFeedback(null), 2000);
        });
    }
  };

  const handleExportAllToNote = () => {
    if (messages.length === 0) return;
    
    // Collect all AI responses
    const aiResponses = messages
      .filter(msg => msg.sender === 'ai' && !msg.isError)
      .map(msg => msg.text)
      .join('\n\n');
    
    // Transform the combined text
    const transformedText = aiResponses;
    
    if (typeof onExportToNote === 'function') {
      onExportToNote(transformedText);
      
      setExportFeedback("Entire conversation exported!");
      setTimeout(() => setExportFeedback(null), 2000);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-800 rounded-lg shadow-md">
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
                  className={`inline-block max-w-3/4 p-3 rounded-lg ${
                    msg.sender === 'user' 
                      ? 'bg-primary text-white rounded-tr-none' 
                      : msg.isError 
                        ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200 rounded-tl-none' 
                        : 'bg-gray-100 text-gray-800 dark:bg-slate-700 dark:text-gray-200 rounded-tl-none'
                  }`}
                >
                  {msg.text}
                  
                  {/* Export button - only for AI messages that aren't errors */}
                  {msg.sender === 'ai' && !msg.isError && (
                    <button 
                      onClick={() => handleExportResponse(msg.text)}
                      className="absolute -bottom-3 -right-3 bg-primary text-white p-1 rounded-full hover:bg-blue-600 transition-colors shadow-md"
                      title="Export to note"
                    >
                      <FaFileExport size={12} />
                    </button>
                  )}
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
        <div className="flex">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={handleInputChange}
            placeholder="Ask about your journey..."
            className="flex-1 p-2 border rounded-l-lg focus:outline-none focus:ring-2 focus:ring-primary dark:bg-slate-700 dark:border-slate-600 dark:text-white"
            disabled={isLoading}
          />
          <button
            type="submit"
            className="bg-primary text-white p-2 rounded-r-lg hover:bg-primary-dark focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
            disabled={isLoading || !input.trim()}
          >
            {isLoading ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <FaPaperPlane />
            )}
          </button>
        </div>
      </form>

      {/* Export feedback toast */}
      {exportFeedback && (
        <div className="fixed bottom-16 left-1/2 transform -translate-x-1/2 bg-green-500 text-white px-4 py-2 rounded-full shadow-lg z-50 animate-fade-in-out">
          {exportFeedback}
        </div>
      )}

      {/* Add this CSS for the typing animation and feedback message */}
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