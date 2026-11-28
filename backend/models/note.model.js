const mongoose = require("mongoose");

const Schema = mongoose.Schema;

const noteSchema = new Schema(
  {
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
        size: { type: Number, default: 0 },
        uploadDate: { type: Date, default: Date.now },
      },
    ],
    itineraryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Itinerary",
      default: null,
    },
    createdOn: {
      type: Date,
      default: Date.now,
    },
    updatedOn: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
  }
);

noteSchema.pre("save", function (next) {
  if (this.isModified("title") || this.isModified("content") || this.isModified("tags")) {
    this.updatedOn = Date.now();
  }
  next();
});

module.exports = mongoose.model("Note", noteSchema);
