const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const userSchema = new Schema({
  fullName: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String },
  // Kept optional for transparent migration of legacy plaintext accounts on login
  password: { type: String },
  createdOn: { type: Date, default: Date.now },
});

module.exports = mongoose.model("User", userSchema);
