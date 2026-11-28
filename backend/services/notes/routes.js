const express = require("express");
const mongoose = require("mongoose");
const Note = require("../../models/note.model");
const { authenticateToken } = require("../../utilities");

function createNotesRouter({ getGridfsBucket }) {
  const router = express.Router();

  async function handleAddNote(req, res) {
    const { title, content, tags, isPinned, colorIndex } = req.body;
    const { user } = req.user;

    if (!title) {
      return res.status(400).json({ error: true, message: "Title is required" });
    }
    if (!content) {
      return res.status(400).json({ error: true, message: "Content is required" });
    }

    try {
      const note = new Note({
        title,
        content,
        tags: tags || [],
        isPinned: isPinned || false,
        colorIndex: colorIndex || 0,
        userId: user._id,
      });

      await note.save();
      return res.json({ error: false, note, message: "Note added successfully" });
    } catch {
      return res.status(400).json({ error: true, message: "Internal Server Error" });
    }
  }

  async function handleEditNote(req, res) {
    const noteId = req.params.noteId;
    const { title, content, tags, isPinned, colorIndex } = req.body;
    const { user } = req.user;

    if (!title && !content && !tags && isPinned === undefined && colorIndex === undefined) {
      return res.status(400).json({ error: true, message: "No changes provided" });
    }

    try {
      const note = await Note.findById(noteId);
      if (!note || note.userId !== String(user._id)) {
        return res.status(400).json({ error: true, message: "Note not found" });
      }

      const contentChanged =
        (title !== undefined && title !== note.title) ||
        (content !== undefined && content !== note.content) ||
        (tags !== undefined && JSON.stringify(tags) !== JSON.stringify(note.tags));

      if (title !== undefined) note.title = title;
      if (content !== undefined) note.content = content;
      if (tags !== undefined) note.tags = tags;
      if (isPinned !== undefined) note.isPinned = isPinned;
      if (colorIndex !== undefined) note.colorIndex = colorIndex;
      if (contentChanged) note.updatedOn = new Date();

      await note.save();
      return res.json({ error: false, note, message: "Note updated successfully" });
    } catch (error) {
      console.error("Edit note error:", error);
      return res.status(500).json({ error: true, message: "Internal Server Error" });
    }
  }

  async function handleGetAllNotes(req, res) {
    const { user } = req.user;
    try {
      const notes = await Note.find({ userId: user._id }).sort({ isPinned: -1 });
      return res.json({ error: false, notes, message: "Notes fetched successfully" });
    } catch {
      return res.status(500).json({ error: true, message: "Internal Server Error" });
    }
  }

  async function handleGetNote(req, res) {
    const noteId = req.params.noteId;
    const { user } = req.user;
    try {
      const note = await Note.findOne({ _id: noteId, userId: user._id });
      if (!note) {
        return res.status(404).json({ error: true, message: "Note not found." });
      }
      return res.json({ error: false, note, message: "Note fetched successfully" });
    } catch (error) {
      console.error("Get note error:", error);
      return res.status(500).json({ error: true, message: "Internal Server Error" });
    }
  }

  async function handleDeleteNote(req, res) {
    const noteId = req.params.noteId;
    const { user } = req.user;

    try {
      const note = await Note.findOne({ _id: noteId, userId: user._id });
      if (!note) {
        return res.status(400).json({ error: true, message: "Note not found" });
      }

      const bucket = getGridfsBucket();
      if (bucket) {
        for (const att of note.attachments) {
          try {
            const objectId = new mongoose.Types.ObjectId(att.fileId);
            const file = await bucket.find({ _id: objectId }).toArray();
            if (file.length > 0) {
              await bucket.delete(objectId);
            }
          } catch (err) {
            console.error(`Error deleting file ${att.fileId}: ${err.message}`);
          }
        }
      }

      await note.deleteOne({ _id: noteId, userId: user._id });
      return res.json({ error: false, message: "Note deleted successfully" });
    } catch {
      return res.status(500).json({ error: true, message: "Internal Server Error" });
    }
  }

  async function handleUpdatePinned(req, res) {
    const noteId = req.params.noteId;
    const { isPinned } = req.body;
    const { user } = req.user;

    try {
      const note = await Note.findById(noteId);
      if (!note || note.userId !== String(user._id)) {
        return res.status(400).json({ error: true, message: "Note not found" });
      }
      note.isPinned = isPinned;
      await note.save();
      return res.json({
        error: false,
        note,
        message: "Note pinned status updated successfully",
      });
    } catch (error) {
      console.error("Update pin error:", error);
      return res.status(500).json({ error: true, message: "Internal Server Error" });
    }
  }

  async function handleSearchNotes(req, res) {
    const { user } = req.user;
    const { query } = req.query;

    if (!query) {
      return res.status(400).json({ error: true, message: "Search query is required" });
    }

    try {
      const matchingNotes = await Note.find({
        userId: user._id,
        $or: [
          { title: { $regex: new RegExp(query, "i") } },
          { content: { $regex: new RegExp(query, "i") } },
          { tags: { $in: [new RegExp(query, "i")] } },
        ],
      });

      return res.json({
        error: false,
        notes: matchingNotes,
        message: "Notes matching the search query fetched successfully",
      });
    } catch {
      return res.status(500).json({ error: true, message: "Internal Server Error" });
    }
  }

  // Modular /api/notes/* routes
  router.get("/api/notes", authenticateToken, handleGetAllNotes);
  router.get("/api/notes/search", authenticateToken, handleSearchNotes);
  router.get("/api/notes/:noteId", authenticateToken, handleGetNote);
  router.post("/api/notes", authenticateToken, handleAddNote);
  router.put("/api/notes/:noteId", authenticateToken, handleEditNote);
  router.put("/api/notes/:noteId/pin", authenticateToken, handleUpdatePinned);
  router.delete("/api/notes/:noteId", authenticateToken, handleDeleteNote);

  // Backward-compatible aliases
  router.get("/get-all-notes", authenticateToken, handleGetAllNotes);
  router.get("/search-notes", authenticateToken, handleSearchNotes);
  router.get("/get-note/:noteId", authenticateToken, handleGetNote);
  router.post("/add-note", authenticateToken, handleAddNote);
  router.put("/edit-note/:noteId", authenticateToken, handleEditNote);
  router.put("/update-note-pinned/:noteId", authenticateToken, handleUpdatePinned);
  router.delete("/delete-note/:noteId", authenticateToken, handleDeleteNote);

  return router;
}

module.exports = { createNotesRouter };
