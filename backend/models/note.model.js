const mongoose = require("mongoose");
const { create } = require("./user.model");

const Schema = mongoose.Schema;

const noteSchema = new Schema({
  title: {
    type: String,
    required: true,
  },
  content: {
    type: String,
    required: true,
  },
  tags: {
    type: [String],
    default: [],
  },
  isPinned: {
    type: Boolean,
    default: false,
  },
  colorIndex: {
    type: Number,
    default: 0,
  },
  userId: {
    type: String,
    required: true,
  },
  attachments: [
    {
      fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
      filename: { type: String, required: true },
      contentType: { type: String, required: true },
      uploadDate: { type: Date, default: Date.now }
    }
  ],
  createdOn: {
    type: Date,
    default: Date.now,
  },
  updatedOn: {
    type: Date,
    default: Date.now,
  }
}, {
  // Disable automatic timestamp handling by mongoose
  timestamps: false
});

// Modify pre-save middleware to only update updatedOn when document is modified
noteSchema.pre('save', function(next) {
  // Only update updatedOn if specific document fields are modified
  if (this.isModified('title') || this.isModified('content') || 
      this.isModified('tags')) {
    this.updatedOn = Date.now();
  }
  next();
});

module.exports = mongoose.model("Note", noteSchema);