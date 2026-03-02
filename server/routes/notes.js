const express = require("express");
const router = express.Router();
const { readData, writeData } = require("../utils/fileStore");

const FILE = "notes.json";

router.get("/", (req, res) => {
  res.json(readData(FILE));
});

router.post("/", (req, res) => {
  const { content } = req.body;

  if (!content || !content.trim()) {
    return res.status(400).json({ error: "Content is required." });
  }

  const notes = readData(FILE);

  const newNote = {
    id: Date.now().toString(),
    content: content.trim(),
    createdAt: new Date().toISOString(),
  };

  notes.push(newNote);
  writeData(FILE, notes);

  res.status(201).json(newNote);
});

router.patch("/:id", (req, res) => {
  const notes = readData(FILE);
  const index = notes.findIndex((n) => n.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Note not found." });
  }

  const { content } = req.body;

  if (content && content.trim()) {
    notes[index].content = content.trim();
    notes[index].updatedAt = new Date().toISOString();
  }

  writeData(FILE, notes);
  res.json(notes[index]);
});

router.delete("/:id", (req, res) => {
  let notes = readData(FILE);

  if (!notes.some((n) => n.id === req.params.id)) {
    return res.status(404).json({ error: "Note not found." });
  }

  notes = notes.filter((n) => n.id !== req.params.id);
  writeData(FILE, notes);

  res.json({ message: "Note deleted." });
});

module.exports = router;