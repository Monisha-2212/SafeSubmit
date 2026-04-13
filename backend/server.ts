import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import Database from "better-sqlite3";
import multer from "multer";
import fs from "fs";
import bcrypt from "bcryptjs";
import nodemailer from "nodemailer";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("safesubmit.db");
const JWT_SECRET = process.env.JWT_SECRET || "super-secret-key";

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    googleId TEXT UNIQUE,
    name TEXT,
    email TEXT UNIQUE,
    password TEXT,
    role TEXT CHECK(role IN ('student', 'faculty', 'admin')),
    department TEXT,
    registerNumber TEXT,
    year TEXT,
    subjectsHandled TEXT,
    profileImage TEXT,
    googleAccount BOOLEAN DEFAULT 0,
    isVerified BOOLEAN DEFAULT 0,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS otps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT,
    otp TEXT,
    expiresAt DATETIME
  );

  CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    facultyId INTEGER,
    FOREIGN KEY(facultyId) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    description TEXT,
    deadline DATETIME,
    courseId INTEGER,
    facultyId INTEGER,
    FOREIGN KEY(courseId) REFERENCES courses(id),
    FOREIGN KEY(facultyId) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    studentId INTEGER,
    assignmentId INTEGER,
    fileUrl TEXT,
    fileName TEXT,
    submittedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    marks INTEGER,
    feedback TEXT,
    status TEXT DEFAULT 'Submitted' CHECK(status IN ('Assigned', 'Submitted', 'Under Review', 'Graded')),
    FOREIGN KEY(studentId) REFERENCES users(id),
    FOREIGN KEY(assignmentId) REFERENCES assignments(id)
  );
`);

// Migration: Add missing columns to existing tables if they don't exist
const tables = {
  users: ['registerNumber', 'year', 'subjectsHandled', 'createdAt', 'password', 'googleAccount', 'isVerified'],
  assignments: ['facultyId'],
  submissions: ['status']
};

Object.entries(tables).forEach(([table, columns]) => {
  const tableInfo = db.prepare(`PRAGMA table_info(${table})`).all() as any[];
  const existingColumns = tableInfo.map(c => c.name);
  
  columns.forEach(col => {
    if (!existingColumns.includes(col)) {
      try {
        if (col === 'status') {
          db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} TEXT DEFAULT 'Submitted'`);
        } else if (col === 'createdAt') {
          db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} DATETIME DEFAULT CURRENT_TIMESTAMP`);
        } else if (col === 'googleAccount' || col === 'isVerified') {
          db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} BOOLEAN DEFAULT 0`);
        } else {
          db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} TEXT`);
        }
        console.log(`Added missing column ${col} to ${table}`);
      } catch (err) {
        console.error(`Error adding column ${col} to ${table}:`, err);
      }
    }
  });
});

// Seed some data if empty
const userCount = db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number };
if (userCount.count === 0) {
  // No initial users seeded as per request
}

// Seed courses if empty to prevent foreign key errors
const courseCount = db.prepare("SELECT COUNT(*) as count FROM courses").get() as { count: number };
if (courseCount.count === 0) {
  db.prepare("INSERT INTO courses (id, name) VALUES (1, 'Computer Science 101')").run();
  db.prepare("INSERT INTO courses (id, name) VALUES (2, 'Advanced Web Dev')").run();
}

const app = express();
app.use(express.json());
app.use(cookieParser());

// File Upload Setup
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
});
const upload = multer({ storage });

// Middleware: Auth
const authenticate = (req: any, res: any, next: any) => {
  const token = req.cookies.token;
  if (!token) return res.status(401).json({ error: "Unauthorized" });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: "Invalid token" });
  }
};

// Nodemailer Setup
let transporter: nodemailer.Transporter;

async function setupEmail() {
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  } else {
    // Create a test account for development if no credentials provided
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    console.log("Email service initialized with Ethereal test account.");
    console.log(`Test User: ${testAccount.user}`);
    console.log(`Test Pass: ${testAccount.pass}`);
  }
}

setupEmail().catch(console.error);

// API Routes
app.post("/api/auth/google-login", (req, res) => {
  const { email, name, role } = req.body;
  let user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;
  
  if (!user) {
    const result = db.prepare("INSERT INTO users (name, email, role, googleAccount, isVerified) VALUES (?, ?, ?, 1, 1)").run(name, email, role || 'student');
    user = { id: result.lastInsertRowid, name, email, role: role || 'student', googleAccount: 1, isVerified: 1, isNew: true };
  } else {
    // Update to mark as google account if not already
    db.prepare("UPDATE users SET googleAccount = 1, isVerified = 1 WHERE id = ?").run(user.id);
    user.isNew = !user.department; // If department is missing, consider it "new" for profile setup
  }

  const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: "24h" });
  res.cookie("token", token, { httpOnly: true, secure: true, sameSite: 'none' });
  res.json({ user, token, isNew: user.isNew });
});

app.post("/api/auth/signup", async (req, res) => {
  const { name, email, password, role } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = db.prepare("INSERT INTO users (name, email, password, role, isVerified) VALUES (?, ?, ?, ?, 1)")
      .run(name, email, hashedPassword, role || 'student');
    
    const user = { id: result.lastInsertRowid, name, email, role: role || 'student' };
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: "24h" });
    res.cookie("token", token, { httpOnly: true, secure: true, sameSite: 'none' });
    res.json({ user, token });
  } catch (err: any) {
    if (err.message.includes("UNIQUE constraint failed")) {
      return res.status(400).json({ error: "Email already registered" });
    }
    res.status(500).json({ error: "Signup failed" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password, role } = req.body;
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;

  if (!user || !user.password) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  if (role && user.role !== role) {
    return res.status(401).json({ error: `This account is registered as a ${user.role}.` });
  }

  const validPassword = await bcrypt.compare(password, user.password);
  if (!validPassword) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: "24h" });
  res.cookie("token", token, { httpOnly: true, secure: true, sameSite: 'none' });
  res.json({ user, token });
});

app.get("/api/auth/profile", authenticate, (req: any, res) => {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  res.json(user);
});

// Student Profile APIs
app.get("/api/student/profile", authenticate, (req: any, res) => {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  res.json(user);
});

app.put("/api/student/update-profile", authenticate, (req: any, res) => {
  const { name, department, registerNumber, year } = req.body;
  db.prepare("UPDATE users SET name = ?, department = ?, registerNumber = ?, year = ? WHERE id = ?")
    .run(name, department, registerNumber, year, req.user.id);
  const updatedUser = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  res.json(updatedUser);
});

app.post("/api/auth/logout", (req, res) => {
  res.clearCookie("token");
  res.json({ success: true });
});

// Assignments
app.get("/api/assignments", authenticate, (req: any, res) => {
  const assignments = db.prepare(`
    SELECT a.*, c.name as courseName 
    FROM assignments a 
    LEFT JOIN courses c ON a.courseId = c.id
  `).all();
  res.json(assignments);
});

app.post("/api/assignments/create", authenticate, (req: any, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'admin') return res.status(403).json({ error: "Forbidden" });
  const { title, description, deadline, courseId } = req.body;
  try {
    const result = db.prepare("INSERT INTO assignments (title, description, deadline, courseId, facultyId) VALUES (?, ?, ?, ?, ?)")
      .run(title, description, deadline, courseId, req.user.id);
    res.json({ id: result.lastInsertRowid });
  } catch (err) {
    console.error("Error creating assignment:", err);
    res.status(500).json({ error: "Failed to create assignment", details: err.message });
  }
});

// Submissions
app.post("/api/submissions/upload", authenticate, upload.single("file"), (req: any, res) => {
  const { assignmentId } = req.body;
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  
  const fileUrl = `/uploads/${req.file.filename}`;
  try {
    const result = db.prepare("INSERT INTO submissions (studentId, assignmentId, fileUrl, fileName, status) VALUES (?, ?, ?, ?, 'Submitted')")
      .run(req.user.id, assignmentId, fileUrl, req.file.originalname);
    res.json({ id: result.lastInsertRowid, fileUrl });
  } catch (err) {
    console.error("Error uploading submission:", err);
    res.status(500).json({ error: "Failed to upload submission", details: err.message });
  }
});

app.get("/api/submissions/student", authenticate, (req: any, res) => {
  const submissions = db.prepare(`
    SELECT s.*, a.title as assignmentTitle 
    FROM submissions s 
    JOIN assignments a ON s.assignmentId = a.id 
    WHERE s.studentId = ?
  `).all(req.user.id);
  res.json(submissions);
});

app.get("/api/submissions/faculty", authenticate, (req: any, res) => {
  const submissions = db.prepare(`
    SELECT s.*, a.title as assignmentTitle, u.name as studentName 
    FROM submissions s 
    JOIN assignments a ON s.assignmentId = a.id 
    JOIN users u ON s.studentId = u.id
  `).all();
  res.json(submissions);
});

app.put("/api/submissions/:id/grade", authenticate, (req: any, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'admin') return res.status(403).json({ error: "Forbidden" });
  const { id } = req.params;
  const { marks, feedback } = req.body;
  db.prepare("UPDATE submissions SET marks = ?, feedback = ?, status = 'Graded' WHERE id = ?")
    .run(marks, feedback, id);
  res.json({ success: true });
});

// Admin APIs
app.get("/api/admin/students", authenticate, (req: any, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: "Forbidden" });
  const students = db.prepare("SELECT * FROM users WHERE role = 'student'").all();
  res.json(students);
});

app.get("/api/admin/faculty", authenticate, (req: any, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: "Forbidden" });
  const faculty = db.prepare("SELECT * FROM users WHERE role = 'faculty'").all();
  res.json(faculty);
});

app.get("/api/admin/assignments", authenticate, (req: any, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: "Forbidden" });
  const assignments = db.prepare(`
    SELECT 
      a.id as assignmentId,
      a.title as assignmentTitle,
      c.name as courseName,
      f.name as facultyName,
      a.deadline,
      u.name as studentName,
      u.registerNumber,
      s.status,
      s.marks,
      s.submittedAt as submissionDate
    FROM assignments a
    LEFT JOIN submissions s ON a.id = s.assignmentId
    LEFT JOIN users u ON s.studentId = u.id
    LEFT JOIN courses c ON a.courseId = c.id
    LEFT JOIN users f ON a.facultyId = f.id
    ORDER BY a.deadline DESC, s.submittedAt DESC
  `).all();
  res.json(assignments);
});

app.get("/api/admin/student-progress", authenticate, (req: any, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: "Forbidden" });
  const progress = db.prepare(`
    SELECT 
      u.name,
      u.registerNumber,
      (SELECT COUNT(*) FROM assignments) as totalAssigned,
      (SELECT COUNT(*) FROM submissions WHERE studentId = u.id AND status = 'Graded') as completed,
      ((SELECT COUNT(*) FROM assignments) - (SELECT COUNT(*) FROM submissions WHERE studentId = u.id)) as pending,
      (SELECT AVG(marks) FROM submissions WHERE studentId = u.id AND status = 'Graded') as averageMarks
    FROM users u
    WHERE u.role = 'student'
  `).all();
  res.json(progress);
});

app.get("/api/admin/users", authenticate, (req: any, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: "Forbidden" });
  const users = db.prepare("SELECT * FROM users").all();
  res.json(users);
});

app.get("/api/admin/stats", authenticate, (req: any, res) => {
  const studentCount = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'student'").get() as any;
  const facultyCount = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'faculty'").get() as any;
  const assignmentCount = db.prepare("SELECT COUNT(*) as count FROM assignments").get() as any;
  const submissionCount = db.prepare("SELECT COUNT(*) as count FROM submissions").get() as any;
  res.json({
    students: studentCount.count,
    faculty: facultyCount.count,
    assignments: assignmentCount.count,
    submissions: submissionCount.count
  });
});

// Serve uploads
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

async function startServer() {
  const PORT = 3000;
  
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
