const fs = require("fs");
const path = require("path");

function readData(filename) {
  const filePath = path.join(__dirname, "../data", filename);
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function writeData(filename, data) {
  const filePath = path.join(__dirname, "../data", filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}

module.exports = { readData, writeData };
