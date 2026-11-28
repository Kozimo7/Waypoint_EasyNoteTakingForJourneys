const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const env = require("../../shared/env");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function sanitizeUser(userDoc) {
  return {
    _id: userDoc._id,
    fullName: userDoc.fullName,
    email: userDoc.email,
    createdOn: userDoc.createdOn,
  };
}

function issueTokens(userDoc) {
  const safeUser = sanitizeUser(userDoc);
  const accessToken = jwt.sign({ user: safeUser }, env.accessTokenSecret, {
    expiresIn: "2h",
  });
  const refreshToken = jwt.sign({ userId: String(userDoc._id) }, env.refreshTokenSecret, {
    expiresIn: "30d",
  });
  return { accessToken, refreshToken, user: safeUser };
}

function verifyRefreshToken(token) {
  return jwt.verify(token, env.refreshTokenSecret);
}

module.exports = {
  hashPassword,
  verifyPassword,
  sanitizeUser,
  issueTokens,
  verifyRefreshToken,
};
