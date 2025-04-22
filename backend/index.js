require("dotenv").config();
const config = require("./config.json");
const mongoose = require("mongoose");
const multer = require('multer');
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const { Readable } = require('stream');
const { authentificateToken } = require("./utilities");
const User = require("./models/user.model");
const Note = require("./models/note.model");

mongoose.connect(config.connectionString)
  .then(() => console.log("MongoDB connected successfully."))
  .catch(err => console.error("MongoDB connection error:", err));

// --- GridFS Setup ---
let gridfsBucket;
const conn = mongoose.connection;

// Wait for the connection to open before setting up the app and GridFS
conn.once('open', () => {
  console.log("MongoDB connection open.");
  gridfsBucket = new mongoose.mongo.GridFSBucket(conn.db, {
    bucketName: 'uploads' // Collection name for files
  });
  console.log("GridFS Bucket Initialized.");

  // --- Multer Storage Engine ---
  const upload = multer({
    storage: multer.memoryStorage(),
    fileFilter: function (req, file, cb) {
      if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
        cb(null, true);
      } else {
        cb(new Error('Invalid file type. Only images and PDFs are allowed.'), false);
      }
    }
  });
  // --- End GridFS Setup ---

  // --- Express App Setup ---
  const app = express();

  app.use(express.json());
  app.use(
    cors({
      origin: "*",
    })
  );

  app.get("/", (req, res) => {
    res.json({ data: "Hello World" });
  });

  // Create Account
  app.post("/create-account", async (req, res) => {
    const { fullName, email, password } = req.body;

    if (!fullName) {
      return res
        .status(400)
        .json({ error: true, message: "Full Name is required" });
    }

    if (!email) {
      return res.status(400).json({ error: true, message: "Email is required" });
    }

    if (!password) {
      return res
        .status(400)
        .json({ error: true, message: "Password is required" });
    }

    const isUser = await User.findOne({ email: email });

    if (isUser) {
      return res.json({ error: true, message: "User already exists" });
    }

    const user = new User({
      fullName,
      email,
      password,
    });

    await user.save();

    const accessToken = jwt.sign({ user }, process.env.ACCESS_TOKEN_SECRET, {
      expiresIn: "36000m",
    });

    return res.json({
      error: false,
      user,
      accessToken,
      message: "Account created successfully",
    });
  });

  // Login
  app.post("/login", async (req, res) => {
    const { email, password } = req.body;

    if (!email) {
      return res.status(400).json({ error: true, message: "Email is required" });
    }

    if (!password) {
      return res
        .status(400)
        .json({ error: true, message: "Password is required" });
    }

    const userInfo = await User.findOne({ email: email });

    if (!userInfo) {
      return res.json({ error: true, message: "User not found" });
    }

    if (userInfo.email === email && userInfo.password === password) {
      const user = { user: userInfo };
      const accessToken = jwt.sign(user, process.env.ACCESS_TOKEN_SECRET, {
        expiresIn: "36000m",
      });

      return res.json({
        error: false,
        message: "Login successful",
        email,
        accessToken,
      });
    } else {
      return res
        .status(400)
        .json({ error: true, message: "Invalid credentials" });
    }
  });

  // Get User
  app.get("/get-user", authentificateToken, async (req, res) => {
    const { user } = req.user;

    const isUser = await User.findOne({
      _id: user._id,
    });

    if (!isUser) {
      return res.sendStatus(401);
    }

    return res.json({
      user: {
        fullName: isUser.fullName,
        email: isUser.email,
        _id: isUser._id,
        createdOn: isUser.createdOn,
      },
      message: "",
    });
  });

  // Add Note
  app.post("/add-note", authentificateToken, async (req, res) => {
    const { title, content, tags, isPinned, colorIndex } = req.body;
    const { user } = req.user;

    if (!title) {
      return res.status(400).json({ error: true, message: "Title is required" });
    }

    if (!content) {
      return res
        .status(400)
        .json({ error: true, message: "Content is required" });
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
    } catch (error) {
      return res
        .status(400)
        .json({ error: true, message: "Internal Server Error" });
    }
  });

  // Edit Note
  app.put("/edit-note/:noteId", authentificateToken, async (req, res) => {
    const noteId = req.params.noteId;
    const { title, content, tags, isPinned, colorIndex } = req.body;
    const { user } = req.user;

    if (!title && !content && !tags && isPinned === undefined && colorIndex === undefined) {
      return res
        .status(400)
        .json({ error: true, message: "No changes provided" });
    }

    try {
      const note = await Note.findById(noteId);

      if (!note || note.userId !== user._id) {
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

      if (contentChanged) {
        note.updatedOn = new Date();
      }
      
      await note.save();

      return res.json({
        error: false,
        note,
        message: "Note updated successfully",
      });
    } catch (error) {
      console.error("Edit note error:", error);
      return res
        .status(500)
        .json({ error: true, message: "Internal Server Error" });
    }
  });

  // Get all notes
  app.get("/get-all-notes", authentificateToken, async (req, res) => {
    const { user } = req.user;

    try {
      const notes = await Note.find({ userId: user._id }).sort({ isPinned: -1 });

      return res.json({
        error: false,
        notes,
        message: "Notes fetched successfully",
      });
    } catch (error) {
      return res
        .status(500)
        .json({ error: true, message: "Internal Server Error" });
    }
  });

  // Get Note
  app.get("/get-note/:noteId", authentificateToken, async (req, res) => {
    const noteId = req.params.noteId;
    const { user } = req.user;

    try {
      const note = await Note.findOne({ _id: noteId, userId: user._id });

      if (!note) {
        return res.status(404).json({ error: true, message: "Note not found." });
      }

      return res.json({
        error: false,
        note,
        message: "Note fetched successfully",
      });
    } catch (error) {
      console.error("Get note error:", error);
      return res.status(500).json({ error: true, message: "Internal Server Error" });
    }
  });

  // Delete Note
  app.delete("/delete-note/:noteId", authentificateToken, async (req, res) => {
    const noteId = req.params.noteId;
    const { user } = req.user;

    try {
      const note = await Note.findOne({ _id: noteId, userId: user._id });

      if (!note) {
        return res.status(400).json({ error: true, message: "Note not found" });
      }

      // Delete attachment files from GridFS
      for (const fileId of note.attachments) {
        try {
          // Convert fileId string to ObjectId
          const objectId = new mongoose.Types.ObjectId(fileId.fileId);
          
          // Check if file exists before deletion
          const file = await gridfsBucket.find({ _id: objectId }).toArray();
          if (file.length === 0) {
            console.log(`Warning: File ${fileId.fileId} not found in GridFS, skipping deletion`);
            continue;
          }
          
          // Delete the file
          await gridfsBucket.delete(objectId);
          console.log(`Successfully deleted file ${fileId.fileId}`);
        } catch (error) {
          // Log error but continue with other files
          console.error(`Error deleting file ${fileId.fileId}: ${error.message}`);
          // Don't throw the error - we want to continue with other files
        }
      }

      await note.deleteOne({ _id: noteId, userId: user._id });

      return res.json({
        error: false,
        message: "Note deleted successfully",
      });
    } catch (error) {
      return res
        .status(500)
        .json({ error: true, message: "Internal Server Error" });
    }
  });

  // Update isPinned value
  app.put("/update-note-pinned/:noteId", authentificateToken, async (req, res) => {
    const noteId = req.params.noteId;
    const { isPinned } = req.body;
    const { user } = req.user;

    try {
      const note = await Note.findById(noteId);

      if (!note || note.userId !== user._id) {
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
      return res
        .status(500)
        .json({ error: true, message: "Internal Server Error" });
    }
  });

  // Search Notes
  app.get("/search-notes", authentificateToken, async (req, res) => {
    const { user } = req.user;
    const { query } = req.query;

    if (!query) {
      return res
        .status(400)
        .json({ error: true, message: "Search query is required" });
    }

    try {
      const matchingNotes = await Note.find({
        userId: user._id,
        $or: [
          { title: { $regex: new RegExp(query, "i") } },
          { content: { $regex: new RegExp(query, "i") } },
          { tags: { $in: [new RegExp(query, "i")] } } 
        ],
      });

      return res.json({
        error: false,
        notes: matchingNotes,
        message: "Notes matching the search query fetched successfully",
      });
    } catch (error) {
      return res
        .status(500)
        .json({ error: true, message: "Internal Server Error" });
    }
  });

  // --- Attachment Routes ---

  // Upload Attachment(s) to a Note
  app.post("/notes/:noteId/attachments", authentificateToken, upload.array('attachments'), async (req, res) => {
    const noteId = req.params.noteId;
    const { user } = req.user;

    if (!gridfsBucket) {
      console.error("Upload error: GridFSBucket not available.");
      return res.status(500).json({ error: true, message: "Server setup error: GridFS not ready." });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: true, message: "No files uploaded." });
    }

    try {
      const note = await Note.findOne({ _id: noteId, userId: user._id });
      if (!note) {
        return res.status(404).json({ error: true, message: "Note not found" });
      }

      // Process each file and store in GridFS
      const uploadPromises = req.files.map(async (file) => {
        // Create a unique filename
        const filename = Date.now() + '-' + file.originalname;
        
        // Create a upload stream to GridFS
        const uploadStream = gridfsBucket.openUploadStream(filename, {
          contentType: file.mimetype
        });
        
        // Convert the file buffer to a readable stream and pipe it
        const readableFileStream = new Readable();
        readableFileStream.push(file.buffer);
        readableFileStream.push(null); // Signal the end of the stream
        
        // Return a promise that resolves when the upload is complete
        return new Promise((resolve, reject) => {
          readableFileStream.pipe(uploadStream)
            .on('error', reject)
            .on('finish', function() {
              resolve({
                fileId: this.id,
                filename: file.originalname,
                contentType: file.mimetype
              });
            });
        });
      });

      // Wait for all uploads to complete
      const newAttachments = await Promise.all(uploadPromises);
      
      note.attachments.push(...newAttachments);
      note.updatedOn = new Date();
      await note.save();

      res.json({
        error: false,
        message: "Files uploaded successfully",
        attachments: newAttachments
      });

    } catch (error) {
      console.error("Upload error:", error);
      res.status(500).json({ error: true, message: "Internal Server Error during upload" });
    }
  });

  // Get a specific file by ID
  app.get('/files/:fileId', async (req, res) => {
    if (!gridfsBucket) {
      console.error("Get file error: GridFSBucket not available.");
      return res.status(500).json({ error: true, message: "Server setup error: GridFS not ready." });
    }
    try {
      const fileId = new mongoose.Types.ObjectId(req.params.fileId);
      const files = await gridfsBucket.find({ _id: fileId }).toArray();

      if (!files || files.length === 0) {
        return res.status(404).json({ error: true, message: 'File not found' });
      }

      const file = files[0];

      if (!file || !file.contentType) {
        return res.status(404).json({ error: true, message: 'File metadata incomplete' });
      }

      res.set('Content-Type', file.contentType);

      const readStream = gridfsBucket.openDownloadStream(file._id);
      readStream.on('error', (err) => {
        console.error("GridFS stream error:", err);
        res.status(500).json({ error: true, message: 'Error streaming file' });
      });
      readStream.pipe(res);

    } catch (error) {
      console.error("Get file error:", error);
      if (error instanceof mongoose.Error.CastError) {
        return res.status(400).json({ error: true, message: 'Invalid file ID format' });
      }
      res.status(500).json({ error: true, message: 'Internal Server Error' });
    }
  });

  // Delete an attachment
  app.delete('/notes/:noteId/attachments/:fileId', authentificateToken, async (req, res) => {
    if (!gridfsBucket) {
      console.error("Delete attachment error: GridFSBucket not available.");
      return res.status(500).json({ error: true, message: "Server setup error: GridFS not ready." });
    }
    const { noteId, fileId } = req.params;
    const { user } = req.user;

    try {
      const fileObjectId = new mongoose.Types.ObjectId(fileId);
      
      // Use findOneAndUpdate to atomically update the document
      // This avoids the version conflict by doing the update in a single operation
      const result = await Note.findOneAndUpdate(
        { 
          _id: noteId, 
          userId: user._id,
          "attachments.fileId": fileObjectId  // Make sure the attachment exists
        },
        { 
          $pull: { attachments: { fileId: fileObjectId } },  // Remove the matching attachment
          $set: { updatedOn: new Date() }  // Update the timestamp
        },
        { new: true }  // Return the updated document
      );

      if (!result) {
        return res.status(404).json({ error: true, message: "Note or attachment not found" });
      }

      // Only try to delete the file from GridFS after successfully updating the document
      try {
        await gridfsBucket.delete(fileObjectId);
      } catch (gridFsError) {
        console.warn(`GridFS delete warning: File ${fileId} might have already been deleted or not found.`);
        // Continue execution even if GridFS deletion fails
      }

      res.json({ error: false, message: "Attachment deleted successfully" });

    } catch (error) {
      console.error("Delete attachment error:", error);
      if (error instanceof mongoose.Error.CastError) {
        return res.status(400).json({ error: true, message: 'Invalid file or note ID format' });
      }
      res.status(500).json({ error: true, message: "Internal Server Error" });
    }
  });

  // --- End Attachment Routes ---

  app.listen(8000, () => {
    console.log("Server listening on port 8000");
  });

}); // End of conn.once('open') callback

conn.on('error', (err) => {
  console.error("MongoDB connection error event:", err);
});
