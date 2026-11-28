const express = require("express");
const User = require("../../models/user.model");
const { authenticateToken } = require("../../utilities");
const {
  hashPassword,
  verifyPassword,
  sanitizeUser,
  issueTokens,
  verifyRefreshToken,
} = require("./service");

function createAuthRouter() {
  const router = express.Router();

  async function handleRegister(req, res) {
    const { fullName, email, password } = req.body;

    if (!fullName) {
      return res.status(400).json({ error: true, message: "Full Name is required" });
    }
    if (!email) {
      return res.status(400).json({ error: true, message: "Email is required" });
    }
    if (!password) {
      return res.status(400).json({ error: true, message: "Password is required" });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.json({ error: true, message: "User already exists" });
    }

    const user = new User({
      fullName,
      email,
      passwordHash: hashPassword(password),
    });

    await user.save();

    const { accessToken, refreshToken, user: safeUser } = issueTokens(user);

    return res.json({
      error: false,
      user: safeUser,
      accessToken,
      refreshToken,
      message: "Account created successfully",
    });
  }

  async function handleLogin(req, res) {
    const { email, password } = req.body;

    if (!email) {
      return res.status(400).json({ error: true, message: "Email is required" });
    }
    if (!password) {
      return res.status(400).json({ error: true, message: "Password is required" });
    }

    const userInfo = await User.findOne({ email });
    if (!userInfo) {
      return res.json({ error: true, message: "User not found" });
    }

    let isValid = false;
    if (userInfo.passwordHash) {
      isValid = verifyPassword(password, userInfo.passwordHash);
    } else if (userInfo.password && userInfo.password === password) {
      // Transparently migrate legacy plaintext account to scrypt hash
      isValid = true;
      userInfo.passwordHash = hashPassword(password);
      userInfo.password = undefined;
      await userInfo.save();
    }

    if (!isValid) {
      return res.status(400).json({ error: true, message: "Invalid credentials" });
    }

    const { accessToken, refreshToken, user: safeUser } = issueTokens(userInfo);

    return res.json({
      error: false,
      message: "Login successful",
      email: safeUser.email,
      user: safeUser,
      accessToken,
      refreshToken,
    });
  }

  async function handleRefresh(req, res) {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ error: true, message: "Refresh token is required" });
    }

    try {
      const payload = verifyRefreshToken(refreshToken);
      const user = await User.findById(payload.userId);
      if (!user) {
        return res.status(401).json({ error: true, message: "User not found" });
      }
      const tokens = issueTokens(user);
      return res.json({
        error: false,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        user: tokens.user,
      });
    } catch {
      return res.status(401).json({ error: true, message: "Invalid or expired refresh token" });
    }
  }

  async function handleGetUser(req, res) {
    const { user } = req.user;
    const isUser = await User.findById(user._id);
    if (!isUser) {
      return res.sendStatus(401);
    }

    return res.json({
      user: sanitizeUser(isUser),
      message: "",
    });
  }

  // Modular /api/auth/* routes
  router.post("/api/auth/register", handleRegister);
  router.post("/api/auth/login", handleLogin);
  router.post("/api/auth/refresh", handleRefresh);
  router.get("/api/auth/me", authenticateToken, handleGetUser);

  // Backward-compatible aliases
  router.post("/create-account", handleRegister);
  router.post("/login", handleLogin);
  router.get("/get-user", authenticateToken, handleGetUser);

  return router;
}

module.exports = { createAuthRouter };
