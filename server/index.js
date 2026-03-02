const express = require("express");
const cors = require("cors");

const tasksRouter = require("./routes/tasks");
const notesRouter = require("./routes/notes");
const assistantRouter = require("./routes/assistant");

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use("/api/tasks", tasksRouter);
app.use("/api/notes", notesRouter);
app.use("/api/assistant", assistantRouter);

app.get("/", (req, res) => {
  res.json({ message: "Agenda Copilot API is running." });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
