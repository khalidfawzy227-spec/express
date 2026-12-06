//part 1
//1 the event loop decides when callbacks can be executed while the main thread 
//actually executes them it is what allow node.js to handle asyncronous work using
//one main thread 
//a timer with delay 0 does not run immmediately its callback waits until the syncronous code finishes

//2 libuv is across platform c library used by node.js it provides the event loop
//the thread pool and asyncronous i/o v8 only runs js so nods.js depends on libuv
//to handle async work

//3 fs.readFile()
//Node.js starts the native operation
//libuv Thread Pool (or the OS) does the work 
//Main Thread keeps running other code
//Operation finishes -> Event Loop schedules the callback
//Main Thread executes the callback
//the callback always runs on the main thread not on the background thread not 
//every async operation uses the thread pool

//4 call stack -> where js code is executed one operation after another
//event queue -> where ready callbacks wait for their turn 
//event loop -> decides when callbacks can run and moves them to the main thread 

//5 the thread pool is a group of back ground threads provided by libuv it runs
//work that wouldotherwise block thr main thread such as file system  operations
//and some crypto operations the default size is 4 threads io change is use 
//UV_THREADPOOL_SIZE

//6 blocking:the main thread waits until the operation finishes
//  non blocking:the operation sarts the main thread continues and callback runs later
//await does not block the main thread either it only pauses the currrent async function

//part 2 
//1
const express = require("express");
const fs = require("node:fs/promises");
const path = require("node:path");

const app = express();
const PORT = 3000;
const USERS_FILE = path.join(__dirname, "users.json");

app.use(express.json());

async function readUsers() {
    try {
        const data = await fs.readFile(USERS_FILE, "utf8");
        return data.trim() ? JSON.parse(data) : [];
    } catch (err) {
        if (err.code === "ENOENT") return [];
        throw err;
    }
}

async function writeUsers(users) {
    await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2));
}

app.post("/user", async (req, res) => {
    const { name, age, email } = req.body ?? {};

    if (!name || age === undefined || !email) {
        return res.status(400).json({ message: "name, age and email are required." });
    }

    const users = await readUsers();

    const emailExists = users.some(
        (u) => u.email.toLowerCase() === String(email).toLowerCase()
    );

    if (emailExists) {
        return res.status(409).json({ message: "Email already exists." });
    }

    const id = users.length ? Math.max(...users.map((u) => u.id)) + 1 : 1;

    users.push({ id, name, age, email });
    await writeUsers(users);

    res.status(201).json({ message: "User added successfully." });
});

app.patch("/user/:id", async (req, res) => {
    const id = Number(req.params.id);

    const users = await readUsers();
    const user = users.find((u) => u.id === id);

    if (!user) {
        return res.status(404).json({ message: "User ID not found." });
    }

    const allowedFields = ["name", "age", "email"];
    const updatedFields = allowedFields.filter((f) => req.body?.[f] !== undefined);

    if (updatedFields.length === 0) {
        return res.status(400).json({ message: "Send name, age or email to update." });
    }

    if (req.body.email !== undefined) {
        const emailTaken = users.some(
            (u) =>
                u.id !== id &&
                u.email.toLowerCase() === String(req.body.email).toLowerCase()
        );

        if (emailTaken) {
            return res.status(409).json({ message: "Email already exists." });
        }
    }

    updatedFields.forEach((field) => {
        user[field] = req.body[field];
    });

    await writeUsers(users);

    res.json({ message: `User ${updatedFields.join(", ")} updated successfully.` });
});

app.delete("/user{/:id}", async (req, res) => {
    const id = Number(req.params.id ?? req.body?.id);

    if (Number.isNaN(id)) {
        return res.status(400).json({ message: "User ID is required." });
    }

    const users = await readUsers();
    const index = users.findIndex((u) => u.id === id);

    if (index === -1) {
        return res.status(404).json({ message: "User ID not found." });
    }

    users.splice(index, 1);
    await writeUsers(users);

    res.json({ message: "User deleted successfully." });
});

app.get("/user/getByName", async (req, res) => {
    const { name } = req.query;

    const users = await readUsers();
    const user = users.find(
        (u) => u.name.toLowerCase() === String(name ?? "").toLowerCase()
    );

    if (!user) {
        return res.status(404).json({ message: "User name not found." });
    }

    res.json(user);
});

app.get("/user", async (req, res) => {
    const users = await readUsers();
    res.json(users);
});

app.get("/user/filter", async (req, res) => {
    const minAge = Number(req.query.minAge);

    if (Number.isNaN(minAge)) {
        return res.status(400).json({ message: "minAge must be a number." });
    }

    const users = await readUsers();
    const filteredUsers = users.filter((u) => u.age >= minAge);

    if (filteredUsers.length === 0) {
        return res.status(404).json({ message: "no user found" });
    }

    res.json(filteredUsers);
});

app.get("/user/:id", async (req, res) => {
    const id = Number(req.params.id);

    const users = await readUsers();
    const user = users.find((u) => u.id === id);

    if (!user) {
        return res.status(404).json({ message: "User not found." });
    }

    res.json(user);
});

app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ message: "Internal server error." });
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});