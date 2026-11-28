const buffer = require("buffer");
if (!buffer.SlowBuffer) {
  buffer.SlowBuffer = buffer.Buffer;
}

const jwt = require("jsonwebtoken");
const env = require("./shared/env");

function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (token == null) return res.sendStatus(401);

  jwt.verify(token, env.accessTokenSecret, (err, payload) => {
    if (err) return res.sendStatus(401);
    req.user = payload;
    next();
  });
}

module.exports = {
  authenticateToken,
  authentificateToken: authenticateToken,
};
