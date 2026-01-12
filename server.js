const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { Sequelize, DataTypes } = require('sequelize');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(cors());
app.use(express.json());

const mysql = require('mysql2/promise');

// === DATABASE CONNECTION ===
async function initializeDatabase() {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
    });
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME || 'school_system'}\`;`);
    await connection.end();
}

let sequelize;

async function startServer() {
    try {
        await initializeDatabase();

        sequelize = new Sequelize(
            process.env.DB_NAME || 'school_system',
            process.env.DB_USER || 'root',
            process.env.DB_PASSWORD || '',
            {
                host: process.env.DB_HOST || 'localhost',
                dialect: 'mysql',
                logging: false
            }
        );

        // Define models after sequelize is initialized
        const Student = defineModels(sequelize);
        const Teacher = defineTeacherModel(sequelize);

        // Define Routes (Moved inside to access models)
        setupRoutes(app, Student, Teacher);

        const PORT = process.env.PORT || 3000;
        await sequelize.sync();
        server.listen(PORT, () => {
            console.log(`Real-Time SQL Server running on http://localhost:${PORT}`);
        });
    } catch (err) {
        console.error('Unable to connect to the database:', err);
    }
}

// Factor out models and routes for cleaner async startup
function defineModels(sequelize) {
    return sequelize.define('Student', {
        id: { type: DataTypes.STRING, primaryKey: true },
        fullName: DataTypes.STRING,
        fatherName: DataTypes.STRING,
        classGrade: DataTypes.STRING,
        parentPhone: DataTypes.STRING,
        rollNo: DataTypes.STRING,
        formB: DataTypes.STRING,
        monthlyFee: DataTypes.STRING,
        feeFrequency: DataTypes.STRING,
        feesStatus: { type: DataTypes.STRING, defaultValue: 'Pending' },
        username: { type: DataTypes.STRING, unique: true },
        password: { type: DataTypes.STRING }
    });
}

function defineTeacherModel(sequelize) {
    return sequelize.define('Teacher', {
        id: { type: DataTypes.STRING, primaryKey: true },
        fullName: DataTypes.STRING,
        fatherName: DataTypes.STRING,
        cnic: DataTypes.STRING,
        phone: DataTypes.STRING,
        address: DataTypes.TEXT,
        qualification: DataTypes.STRING,
        gender: DataTypes.STRING,
        subject: DataTypes.STRING,
        salary: DataTypes.STRING,
        username: { type: DataTypes.STRING, unique: true },
        password: { type: DataTypes.STRING }
    });
}

function setupRoutes(app, Student, Teacher) {
    app.get('/api/students', async (req, res) => {
        try {
            const students = await Student.findAll();
            res.json(students);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    app.post('/api/students', async (req, res) => {
        try {
            const [student, created] = await Student.upsert(req.body);
            const allStudents = await Student.findAll();
            io.emit('students_update', allStudents);
            res.json({ success: true, student, created });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    app.get('/api/teachers', async (req, res) => {
        try {
            const teachers = await Teacher.findAll();
            res.json(teachers);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    app.post('/api/teachers', async (req, res) => {
        try {
            const [teacher, created] = await Teacher.upsert(req.body);
            const allTeachers = await Teacher.findAll();
            io.emit('teachers_update', allTeachers);
            res.json({ success: true, teacher, created });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
}

startServer();
