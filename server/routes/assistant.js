const express = require("express");
const router = express.Router();
const { readData, writeData } = require("../utils/fileStore");

function getRelativeDate(offset = 0) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

function formatDateLabel(value) {
  if (!value) return "No date";
  const date = new Date(`${value}T00:00:00`);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function extractDateFromMessage(message) {
  const lower = message.toLowerCase();

  if (lower.includes("tomorrow")) return getRelativeDate(1);
  if (lower.includes("today")) return getRelativeDate(0);

  const isoMatch = message.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];

  return null;
}

function extractTaskPayload(rawMessage) {
  let title = rawMessage.replace(/^add task/i, "").trim();
  let dueDate = extractDateFromMessage(rawMessage);

  title = title
    .replace(/\b(?:for|on)?\s*today\b/i, "")
    .replace(/\b(?:for|on)?\s*tomorrow\b/i, "")
    .replace(/\b(?:for|on)?\s*(20\d{2}-\d{2}-\d{2})\b/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  return { title, dueDate };
}

function summarizeTasks(tasks) {
  return tasks
    .map((t) => {
      const marker = t.completed ? "✓" : "○";
      const datePart = t.dueDate ? ` · ${formatDateLabel(t.dueDate)}` : "";
      return `${marker} ${t.title}${datePart}`;
    })
    .join("\n");
}

router.post("/", (req, res) => {
  const { message } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({ error: "Message is required." });
  }

  const input = message.trim().toLowerCase();

  if (input.startsWith("add task")) {
    const { title, dueDate } = extractTaskPayload(message);

    if (!title) {
      return res.json({
        reply:
          'Please provide a task title. Example: "add task Buy groceries for today"',
      });
    }

    const tasks = readData("tasks.json");
    const newTask = {
      id: Date.now().toString(),
      title,
      completed: false,
      dueDate: dueDate || null,
      createdAt: new Date().toISOString(),
    };

    tasks.push(newTask);
    writeData("tasks.json", tasks);

    return res.json({
      reply: dueDate
        ? `✓ Task added: "${title}" for ${formatDateLabel(dueDate)}`
        : `✓ Task added: "${title}"`,
      task: newTask,
    });
  }

  if (input.startsWith("add note")) {
    const content = message.slice("add note".length).trim();

    if (!content) {
      return res.json({
        reply:
          'Please provide note content. Example: "add note Call dentist"',
      });
    }

    const notes = readData("notes.json");
    const newNote = {
      id: Date.now().toString(),
      content,
      createdAt: new Date().toISOString(),
    };

    notes.push(newNote);
    writeData("notes.json", notes);

    return res.json({
      reply: `✓ Note saved: "${content}"`,
      note: newNote,
    });
  }

  if (
    input.includes("show tasks for") ||
    input.includes("list tasks for") ||
    input.includes("show agenda for") ||
    input.includes("show tasks today") ||
    input.includes("show tasks tomorrow")
  ) {
    const tasks = readData("tasks.json");
    const targetDate = extractDateFromMessage(message);

    if (!targetDate) {
      return res.json({
        reply:
          'Please provide a date. Example: "show tasks for today" or "show tasks for 2026-03-05".',
      });
    }

    const filtered = tasks.filter((task) => task.dueDate === targetDate);

    if (filtered.length === 0) {
      return res.json({
        reply: `You have no tasks planned for ${formatDateLabel(targetDate)}.`,
      });
    }

    return res.json({
      reply: `Tasks for ${formatDateLabel(targetDate)}:\n\n${summarizeTasks(filtered)}`,
      tasks: filtered,
    });
  }

  if (
    input.includes("list tasks") ||
    input.includes("show tasks") ||
    input.includes("show agenda")
  ) {
    const tasks = readData("tasks.json");

    if (tasks.length === 0) {
      return res.json({ reply: "You have no tasks yet." });
    }

    return res.json({
      reply: `Your tasks:\n\n${summarizeTasks(tasks)}`,
      tasks,
    });
  }

  if (input.includes("list notes") || input.includes("show notes")) {
    const notes = readData("notes.json");

    if (notes.length === 0) {
      return res.json({ reply: "You have no notes yet." });
    }

    const summary = notes.map((n) => `• ${n.content}`).join("\n");

    return res.json({
      reply: `Your notes:\n\n${summary}`,
      notes,
    });
  }

  return res.json({
    reply:
      "I didn't understand that. Try:\n• add task Buy groceries for today\n• add task Submit report for 2026-03-05\n• show tasks for today\n• add note Meeting at 3pm\n• list notes",
  });
});

module.exports = router;