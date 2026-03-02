const express = require("express");
const router = express.Router();
const { readData, writeData } = require("../utils/fileStore");

const FILE = "tasks.json";

function normalizeDueDate(value) {
  if (!value) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function normalizeBooleanQuery(value) {
  if (value === "true") return true;
  if (value === "false") return false;
  return null;
}

router.get("/", (req, res) => {
  let tasks = readData(FILE);

  const { dueDate, completed, search } = req.query;

  if (dueDate) {
    tasks = tasks.filter((task) => (task.dueDate || "") === dueDate);
  }

  const completedFilter = normalizeBooleanQuery(completed);
  if (completedFilter !== null) {
    tasks = tasks.filter((task) => task.completed === completedFilter);
  }

  if (search && String(search).trim()) {
    const query = String(search).trim().toLowerCase();
    tasks = tasks.filter((task) =>
      task.title.toLowerCase().includes(query)
    );
  }

  res.json(tasks);
});

router.post("/", (req, res) => {
  const { title, dueDate } = req.body;

  if (!title || !title.trim()) {
    return res.status(400).json({ error: "Title is required." });
  }

  const tasks = readData(FILE);

  const newTask = {
    id: Date.now().toString(),
    title: title.trim(),
    completed: false,
    dueDate: normalizeDueDate(dueDate),
    createdAt: new Date().toISOString(),
  };

  tasks.push(newTask);
  writeData(FILE, tasks);

  res.status(201).json(newTask);
});

router.patch("/:id", (req, res) => {
  const tasks = readData(FILE);
  const index = tasks.findIndex((t) => t.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Task not found." });
  }

  const { completed, title, dueDate } = req.body;

  if (typeof completed === "boolean") {
    tasks[index].completed = completed;
  }

  if (typeof title === "string" && title.trim()) {
    tasks[index].title = title.trim();
  }

  if (Object.prototype.hasOwnProperty.call(req.body, "dueDate")) {
    tasks[index].dueDate = normalizeDueDate(dueDate);
  }

  tasks[index].updatedAt = new Date().toISOString();

  writeData(FILE, tasks);
  res.json(tasks[index]);
});

router.delete("/:id", (req, res) => {
  let tasks = readData(FILE);

  if (!tasks.some((t) => t.id === req.params.id)) {
    return res.status(404).json({ error: "Task not found." });
  }

  tasks = tasks.filter((t) => t.id !== req.params.id);
  writeData(FILE, tasks);

  res.json({ message: "Task deleted." });
});

module.exports = router;