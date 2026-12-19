require("dotenv").config();

const mysql = require("mysql2");
const bcrypt = require("bcrypt");
const readline = require("readline");

const db = mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: false,
    allowPublicKeyRetrieval: true
});

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

rl.question("Enter Admin Username: ", (username) => {
    rl.question("Enter Admin Password: ", async (password) => {

        username = username.trim();

        if (!username || password.length < 8) {
            console.log("Username is required and password must be at least 8 characters.");
            rl.close();
            db.end();
            return;
        }

        try {
            const hashedPassword = await bcrypt.hash(password, 12);

            db.query(
                "INSERT INTO admins (username, password) VALUES (?, ?)",
                [username, hashedPassword],
                (err) => {
                    if (err) {
                        console.error("Admin creation failed:", err.message);
                    } else {
                        console.log("Admin account created successfully!");
                    }

                    rl.close();
                    db.end();
                }
            );
        } catch (error) {
            console.error("Error:", error.message);
            rl.close();
            db.end();
        }
    });
});