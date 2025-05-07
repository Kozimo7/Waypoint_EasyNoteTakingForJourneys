import axios from "axios";

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent";

const conversationHistories = {};

// Get the conversation history for a specific note
const getConversationHistory = (noteId = 'global') => {
  // If no history exists for this note, initialize it
  if (!conversationHistories[noteId]) {
    conversationHistories[noteId] = initializeConversation();
  }
  return conversationHistories[noteId];
};

// Initialize with system message to set context for the AI
const initializeConversation = () => {
  return [
    {
      role: "user",
      parts: [{
        text: `You are a specialized journey planning assistant. 
        Provide practical travel advice about destinations, including:
        - Must-see attractions and hidden gems
        - Local transportation options
        - Weather and best times to visit
        - Cultural customs and etiquette
        - Recommended food and dining experiences
        - Estimated costs and budgeting tips
        - Safety information

        Please format your responses in a clear and organized manner.

        !date{xx/yy/zzzz} where xx is the day, yy is the month, and zzzz is the year.
        #time{xx:yy AM/PM} where xx is the hour, yy is the minutes, and AM/PM is the time of day.
        @location{xxxxxxxxxx} where xxxxxxxxxx is the name of the location.

        Do this for every date, time, and location mentioned in the conversation.
        Locations names are cities and locations too, such as "Eiffel Tower" etc.
        
        Keep responses concise, specific, and actionable. When suggesting itineraries, 
        organize them by day or time segments. Include essential details that travelers 
        would need to know. Be conversational but focus on providing valuable information.`
      }]
    },
    {
      role: "model",
      parts: [{
        text: "I understand. I'll act as a specialized journey planning assistant, providing practical and concise travel advice as requested."
      }]
    }
  ];
};

// Initialize the global conversation
conversationHistories['global'] = initializeConversation();

// Validate API key configuration
if (!API_KEY) {
  console.error("Gemini API key is not configured. Please set VITE_GEMINI_API_KEY in your .env file.");
}

// Send message to the Gemini API
export const sendMessage = async (message, noteId = 'global') => {
  try {
    // Check if API key is configured
    if (!API_KEY) {
      throw new Error("Gemini API key is not configured. Please set up your API key in the .env file.");
    }

    // Get the conversation history for this note
    const conversationHistory = getConversationHistory(noteId);
    
    // Add user message to history
    const userMessage = { 
      role: "user", 
      parts: [{ text: message }]
    };
    conversationHistory.push(userMessage);
    
    // Create a copy of conversation history for the API request
    const recentConversation = [...conversationHistory];
    
    // Create the request payload according to Gemini API docs
    const requestPayload = {
      contents: recentConversation,
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 2048,
      },
      safetySettings: [
        {
          category: "HARM_CATEGORY_HARASSMENT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        },
        {
          category: "HARM_CATEGORY_HATE_SPEECH",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        },
        {
          category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        },
        {
          category: "HARM_CATEGORY_DANGEROUS_CONTENT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        }
      ]
    };
    
    console.log("Gemini API Request:", JSON.stringify(requestPayload, null, 2));
    
    // Make the API request
    const response = await axios.post(
      `${GEMINI_API_URL}?key=${API_KEY}`,
      requestPayload
    );
    
    console.log("Gemini API Response:", response.data);
    
    // Check if we have a valid response
    if (!response.data || !response.data.candidates || response.data.candidates.length === 0) {
      console.error("Empty or invalid response from Gemini API:", response.data);
      throw new Error("Received empty response from the AI service");
    }
    
    // Get the AI's response text
    const aiResponseText = response.data.candidates[0].content.parts[0].text;
    
    // Add AI response to history
    const assistantMessage = { 
      role: "model", 
      parts: [{ text: aiResponseText }]
    };
    conversationHistory.push(assistantMessage);
    
    // Save conversation to localStorage for persistence
    saveConversationToStorage(noteId);
    
    return aiResponseText;
  } catch (error) {
    console.error("Error communicating with Gemini API:", error);
    
    // Log detailed error information
    if (error.response) {
      console.error("Error response data:", error.response.data);
      console.error("Error response status:", error.response.status);
      
      // Extract the error message for better user feedback
      let errorMessage = "Failed to communicate with AI service.";
      if (error.response.data && error.response.data.error) {
        errorMessage = error.response.data.error.message || errorMessage;
      }
      throw new Error(errorMessage);
    } else if (error.request) {
      console.error("No response received:", error.request);
      throw new Error("No response received from AI service. Please check your internet connection.");
    } else {
      console.error("Error message:", error.message);
      throw error;
    }
  }
};

// Load conversation from localStorage
export const loadConversationFromStorage = (noteId = 'global') => {
  try {
    const storageKey = `chatConversation_${noteId}`;
    const savedConversation = localStorage.getItem(storageKey);
    if (savedConversation) {
      conversationHistories[noteId] = JSON.parse(savedConversation);
      return conversationHistories[noteId]
        .slice(2) // Skip the initial system prompt and response
        .map(msg => ({
          content: msg.parts[0].text,
          role: msg.role
        }));
    }
  } catch (error) {
    console.error(`Error loading conversation from storage for note ${noteId}:`, error);
  }
  return [];
};

// Save conversation to localStorage
const saveConversationToStorage = (noteId = 'global') => {
  try {
    const storageKey = `chatConversation_${noteId}`;
    localStorage.setItem(storageKey, JSON.stringify(conversationHistories[noteId]));
  } catch (error) {
    console.error(`Error saving conversation to storage for note ${noteId}:`, error);
  }
};

// Clear chat history
export const clearChatHistory = (noteId = 'global') => {
  conversationHistories[noteId] = initializeConversation();
  const storageKey = `chatConversation_${noteId}`;
  localStorage.removeItem(storageKey);
};

// Export conversation
export const exportConversation = (noteId = 'global') => {
  const history = conversationHistories[noteId] || [];
  const conversationText = history
    .slice(2) // Skip the initial system prompt and response
    .map(msg => `${msg.role === 'user' ? 'You' : 'Assistant'}: ${msg.parts[0].text}`)
    .join('\n\n');
  
  const blob = new Blob([conversationText], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = `journey-chat-${noteId}-${new Date().toISOString().split('T')[0]}.txt`;
  a.click();
  
  URL.revokeObjectURL(url);
};