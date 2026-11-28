function extractUnique(content, regex) {
  const results = [];
  for (const match of content.matchAll(regex)) {
    const val = match[1].trim();
    if (val && !results.includes(val)) results.push(val);
  }
  return results;
}

function parseNoteSyntax(content = "") {
  return {
    dates: extractUnique(content, /!date\{([^}]+)\}/g),
    times: extractUnique(content, /#time\{([^}]+)\}/g),
    locations: extractUnique(content, /@location\{([^}]+)\}/g),
    files: extractUnique(content, /\$file\{([^}]+)\}/g),
  };
}

module.exports = { parseNoteSyntax };
