
require("dotenv").config();

const express = require("express");
const path = require("path");
const mysql = require("mysql2");
const bcrypt = require("bcrypt");
const session = require("express-session");
const { promisify } = require("util");
const nodemailer = require("nodemailer");

const app = express();
const PORT = process.env.PORT || 3000;

// ==========================================
// EMAIL CONFIGURATION - GMAIL SMTP
// ==========================================

const transporter =
    process.env.EMAIL_USER && process.env.EMAIL_APP_PASSWORD
        ? nodemailer.createTransport({
            host: "smtp.gmail.com",
            port: 465,
            secure: true,
            auth: {
                user: process.env.EMAIL_USER.trim(),
                pass: process.env.EMAIL_APP_PASSWORD.replace(/\s/g, "")
            },
            connectionTimeout: 15000,
            greetingTimeout: 15000,
            socketTimeout: 20000
        })
        : null;

// Verify email connection
if (transporter) {
    transporter.verify()
        .then(() => {
            console.log("Email service connected successfully!");
        })
        .catch((error) => {
            console.error("Email connection failed:", error.message);
        });
} else {
    console.warn("Email not configured. Check your .env file.");
}

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Session configuration
app.use(session({
    name: "businesspro.sid",
    secret: process.env.SESSION_SECRET || "change-this-secret-before-deployment",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 1000 * 60 * 60 * 2
    }
}));

// Serve frontend files
app.use(express.static(path.join(__dirname, "public")));

// ==========================================
// MYSQL CONNECTION
// ==========================================

const db = mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: false,
    allowPublicKeyRetrieval: true
});

const query = promisify(db.query).bind(db);

// Connect to MySQL
db.connect((err) => {
    if (err) {
        console.error("MySQL connection failed:", err.message);
        return;
    }

    console.log("MySQL connected successfully!");
});

db.on("error", (err) => {
    console.error("Database error:", err.message);
});

// ==========================================
// ADMIN AUTHENTICATION MIDDLEWARE
// ==========================================

function requireAdmin(req, res, next) {
    if (!req.session || !req.session.adminId) {
        return res.status(401).json({
            success: false,
            message: "Please login first."
        });
    }

    next();
}

// ==========================================
// HOME PAGE
// ==========================================

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Admin login page
app.get("/admin-login.html", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "admin-login.html"));
});

// ==========================================
// DATABASE TEST
// ==========================================

app.get("/test-db", (req, res) => {
    db.query("SELECT 1 AS connected", (err) => {
        if (err) {
            console.error("Database test failed:", err.message);

            return res.status(500).send(
                "Database connection failed"
            );
        }

        res.send("BusinessPro database connected successfully!");
    });
});

// ==========================================
// CONTACT FORM API WITH EMAIL INTEGRATION
// ==========================================

app.post("/contact", async (req, res) => {
    const { name, phone, email, message } = req.body;

    if (
        typeof name !== "string" ||
        typeof phone !== "string" ||
        typeof message !== "string"
    ) {
        return res.status(400).json({
            success: false,
            message: "Please enter valid form details."
        });
    }

    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanEmail =
        typeof email === "string" ? email.trim() : "";

    const cleanMessage = message.trim();

    // Name validation
    if (cleanName.length < 2 || cleanName.length > 100) {
        return res.status(400).json({
            success: false,
            message: "Name must be between 2 and 100 characters."
        });
    }

    // Phone validation
    if (!/^[0-9+\-\s()]{10,20}$/.test(cleanPhone)) {
        return res.status(400).json({
            success: false,
            message: "Please enter a valid phone number."
        });
    }

    // Email validation
    if (
        cleanEmail.length > 150 ||
        (cleanEmail &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail))
    ) {
        return res.status(400).json({
            success: false,
            message: "Please enter a valid email address."
        });
    }

    // Message validation
    if (!cleanMessage || cleanMessage.length > 5000) {
        return res.status(400).json({
            success: false,
            message: "Message is required and must be under 5000 characters."
        });
    }

    try {
        // STEP 1: Save customer enquiry in MySQL
        await query(
            `INSERT INTO contacts (name, phone, email, message)
             VALUES (?, ?, ?, ?)`,
            [
                cleanName,
                cleanPhone,
                cleanEmail || null,
                cleanMessage
            ]
        );

        let emailSent = false;

        // STEP 2: Send email notification
        if (transporter) {
            try {
                const emailInfo = await transporter.sendMail({
                    from: `"BusinessPro Website" <${process.env.EMAIL_USER}>`,

                    to: process.env.BUSINESS_EMAIL ||
                        process.env.EMAIL_USER,

                    replyTo: cleanEmail || undefined,

                    subject: "New Customer Enquiry - BusinessPro",

                    text: `
New customer enquiry received from BusinessPro website.

--------------------------------
CUSTOMER DETAILS
--------------------------------

Customer Name: ${cleanName}

Phone Number: ${cleanPhone}

Customer Email: ${cleanEmail || "Not provided"}

--------------------------------
CUSTOMER MESSAGE
--------------------------------

${cleanMessage}

--------------------------------
BusinessPro Customer Notification
                    `
                });

                emailSent = true;

                console.log(
                    "Customer notification email sent:",
                    emailInfo.messageId
                );

            } catch (emailError) {
                console.error(
                    "Email sending failed:",
                    emailError.message
                );
            }
        }

        // STEP 3: Send response to customer
        return res.status(201).json({
            success: true,
            emailSent: emailSent,
            message: "Your message has been submitted successfully!"
        });

    } catch (error) {
        console.error(
            "Contact submission failed:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Unable to save your message."
        });
    }
});

// ==========================================
// ADMIN LOGIN API
// ==========================================

app.post("/admin/login", async (req, res) => {
    try {
        const { username, password } = req.body;

        if (
            typeof username !== "string" ||
            typeof password !== "string" ||
            !username.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Username and password are required."
            });
        }

        const admins = await query(
            `SELECT id, username, password
             FROM admins
             WHERE username = ?
             LIMIT 1`,
            [username.trim()]
        );

        if (!admins || admins.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid username or password."
            });
        }

        const admin = admins[0];

        const passwordMatches = await bcrypt.compare(
            password,
            admin.password
        );

        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: "Invalid username or password."
            });
        }

        // Regenerate session after successful login
        req.session.regenerate((err) => {
            if (err) {
                console.error("Session error:", err.message);

                return res.status(500).json({
                    success: false,
                    message: "Unable to create login session."
                });
            }

            req.session.adminId = admin.id;
            req.session.adminUsername = admin.username;

            req.session.save((saveError) => {
                if (saveError) {
                    console.error(
                        "Session save error:",
                        saveError.message
                    );

                    return res.status(500).json({
                        success: false,
                        message: "Unable to save login session."
                    });
                }

                return res.json({
                    success: true,
                    message: "Login successful."
                });
            });
        });

    } catch (error) {
        console.error("Admin login error:", error.message);

        res.status(500).json({
            success: false,
            message: "Server error during login."
        });
    }
});

// ==========================================
// ADMIN DASHBOARD API
// ==========================================

app.get("/admin/dashboard", requireAdmin, async (req, res) => {
    try {
        const messageResult = await query(
            "SELECT COUNT(*) AS totalMessages FROM contacts"
        );

        const customerResult = await query(
            `SELECT COUNT(DISTINCT phone) AS totalCustomers
             FROM contacts
             WHERE phone IS NOT NULL AND phone <> ''`
        );

        res.json({
            success: true,
            adminUsername: req.session.adminUsername,

            totalCustomers: Number(
                customerResult[0].totalCustomers
            ),

            totalMessages: Number(
                messageResult[0].totalMessages
            ),

            // Orders and payments are not connected yet.
            totalOrders: 0,
            totalRevenue: 0
        });

    } catch (error) {
        console.error("Dashboard error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load dashboard data."
        });
    }
});

// ==========================================
// ADMIN CUSTOMER MESSAGES API
// ==========================================

app.get("/admin/messages", requireAdmin, async (req, res) => {
    try {
        const messages = await query(
            `SELECT id, name, phone, email, message, created_at
             FROM contacts
             ORDER BY id DESC`
        );

        res.json(messages);

    } catch (error) {
        console.error("Messages loading error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load customer messages."
        });
    }
});

// ==========================================
// ADMIN LOGOUT API
// ==========================================

app.post("/admin/logout", (req, res) => {
    if (!req.session) {
        return res.json({
            success: true,
            message: "Logged out."
        });
    }

    req.session.destroy((err) => {
        if (err) {
            console.error("Logout error:", err.message);

            return res.status(500).json({
                success: false,
                message: "Logout failed."
            });
        }

        res.clearCookie("businesspro.sid");

        res.json({
            success: true,
            message: "Logout successful."
        });
    });
});

// ==========================================
// START SERVER
// ==========================================

app.listen(PORT, "0.0.0.0", () => {
    console.log(
        `BusinessPro server running at http://localhost:${PORT}`
    );

    console.log(`Server Port: ${PORT}`);
});
