import axiosInstance from "./axiosInstance";

const conversationHistories = {};

const getConversationHistory = (noteId = "global") => {
  if (!conversationHistories[noteId]) {
    conversationHistories[noteId] = [];
  }
  return conversationHistories[noteId];
};

const saveConversationToStorage = (noteId = "global") => {
  try {
    const storageKey = `chatConversation_${noteId}`;
    localStorage.setItem(storageKey, JSON.stringify(conversationHistories[noteId] || []));
  } catch (error) {
    console.error(`Error saving conversation to storage for note ${noteId}:`, error);
  }
};

export const sendMessage = async (message, noteId = "global") => {
  try {
    const conversationHistory = getConversationHistory(noteId);

    const response = await axiosInstance.post("/api/ai/chat", {
      message,
      history: conversationHistory.map((msg) => ({
        role: msg.role,
        content: msg.parts?.[0]?.text ?? msg.content ?? "",
      })),
    });

    const aiResponseText = response.data?.reply;
    if (!aiResponseText) {
      throw new Error(response.data?.message || "Received empty response from AI service");
    }

    conversationHistory.push({ role: "user", parts: [{ text: message }] });
    conversationHistory.push({ role: "model", parts: [{ text: aiResponseText }] });
    saveConversationToStorage(noteId);

    return aiResponseText;
  } catch (error) {
    console.error("Error communicating with AI service:", error);
    const msg = error.response?.data?.message || error.message || "Failed to communicate with AI service.";
    throw new Error(msg);
  }
};

export const loadConversationFromStorage = (noteId = "global") => {
  try {
    const storageKey = `chatConversation_${noteId}`;
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      // Handle both legacy (with 2-message seed prefix) and new format
      const trimmed =
        parsed.length >= 2 && parsed[0]?.parts?.[0]?.text?.includes("specialized journey planning assistant")
          ? parsed.slice(2)
          : parsed;
      conversationHistories[noteId] = trimmed;
      return trimmed.map((msg) => ({
        content: msg.parts?.[0]?.text ?? msg.content ?? "",
        role: msg.role,
      }));
    }
  } catch (error) {
    console.error(`Error loading conversation from storage for note ${noteId}:`, error);
  }
  return [];
};

export const clearChatHistory = (noteId = "global") => {
  conversationHistories[noteId] = [];
  localStorage.removeItem(`chatConversation_${noteId}`);
};

export const exportConversation = (noteId = "global") => {
  const history = conversationHistories[noteId] || [];
  const conversationText = history
    .map((msg) => `${msg.role === "user" ? "You" : "Assistant"}: ${msg.parts?.[0]?.text ?? msg.content ?? ""}`)
    .join("\n\n");

  const blob = new Blob([conversationText], { type: "text/plain" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `journey-chat-${noteId}-${new Date().toISOString().split("T")[0]}.txt`;
  a.click();

  URL.revokeObjectURL(url);
};
