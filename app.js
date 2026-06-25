// CONFIGURATION:
// If you are deploying BOTH frontend and backend on Vercel using vercel.json, leave PROD_API_URL as "/api".
// If you deploy ONLY the frontend to GitHub Pages, replace it with your Vercel backend URL + "/api".
// Example: "https://your-backend.vercel.app/api"
const PROD_API_URL = "/api"; 
const API_BASE = (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost")
    ? "http://127.0.0.1:8000/api"
    : PROD_API_URL;
let token = localStorage.getItem("token");
let currentUser = null;
let allTasks = [];

// DOM Elements
const authView = document.getElementById("auth-view");
const appView = document.getElementById("app-view");
const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const toggleToReg = document.getElementById("toggle-to-reg");
const toggleToLogin = document.getElementById("toggle-to-login");
const logoutBtn = document.getElementById("logout-btn");

// Navigation
const navLinks = document.querySelectorAll(".nav-links li");
const pageSections = document.querySelectorAll(".page-section");

// Modals
const taskModal = document.getElementById("task-modal");
const habitModal = document.getElementById("habit-modal");
const openTaskModalBtn = document.getElementById("open-task-modal");
const openHabitModalBtn = document.getElementById("open-habit-modal");
const closeBtns = document.querySelectorAll(".close-modal");

// Forms
const addTaskForm = document.getElementById("add-task-form");
const addHabitForm = document.getElementById("add-habit-form");

// Init
async function init() {
    if (token) {
        const valid = await fetchCurrentUser();
        if (valid) {
            showApp();
        } else {
            showAuth();
        }
    } else {
        showAuth();
    }
}

function showAuth() {
    authView.style.display = "flex";
    appView.style.display = "none";
}

function showApp() {
    authView.style.display = "none";
    appView.style.display = "flex";
    loadDashboard();
}

// Auth Toggles
toggleToReg.addEventListener("click", () => {
    loginForm.style.display = "none";
    registerForm.style.display = "flex";
    toggleToReg.style.display = "none";
    toggleToLogin.style.display = "block";
});

toggleToLogin.addEventListener("click", () => {
    registerForm.style.display = "none";
    loginForm.style.display = "flex";
    toggleToLogin.style.display = "none";
    toggleToReg.style.display = "block";
});

// Auth Submit
loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;
    
    const formData = new URLSearchParams();
    formData.append("username", username);
    formData.append("password", password);

    try {
        const res = await fetch(`${API_BASE}/token`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: formData
        });
        const data = await res.json();
        if (res.ok) {
            token = data.access_token;
            localStorage.setItem("token", token);
            await fetchCurrentUser();
            showApp();
        } else {
            alert(data.detail);
        }
    } catch (error) {
        console.error(error);
    }
});

registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("reg-email").value;
    const username = document.getElementById("reg-username").value;
    const password = document.getElementById("reg-password").value;

    try {
        const res = await fetch(`${API_BASE}/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, username, password })
        });
        if (res.ok) {
            // Auto login after successful registration
            const formData = new URLSearchParams();
            formData.append("username", username);
            formData.append("password", password);
            
            const loginRes = await fetch(`${API_BASE}/token`, {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: formData
            });
            
            if (loginRes.ok) {
                const loginData = await loginRes.json();
                token = loginData.access_token;
                localStorage.setItem("token", token);
                await fetchCurrentUser();
                showApp();
            } else {
                alert("Registration successful! Please login.");
                toggleToLogin.click();
            }
        } else {
            const data = await res.json();
            alert(data.detail);
        }
    } catch (error) {
        console.error(error);
    }
});

logoutBtn.addEventListener("click", () => {
    localStorage.removeItem("token");
    token = null;
    currentUser = null;
    showAuth();
});

// Navigation
navLinks.forEach(link => {
    link.addEventListener("click", () => {
        navLinks.forEach(l => l.classList.remove("active"));
        link.classList.add("active");
        
        const target = link.getAttribute("data-target");
        pageSections.forEach(sec => sec.style.display = "none");
        document.getElementById(target).style.display = "block";
        
        if (target === "dashboard") loadDashboard();
        if (target === "tasks") loadTasks();
        if (target === "habits") loadHabits();
    });
});

// Modals
openTaskModalBtn.addEventListener("click", () => taskModal.style.display = "flex");
openHabitModalBtn.addEventListener("click", () => habitModal.style.display = "flex");
closeBtns.forEach(btn => btn.addEventListener("click", () => {
    taskModal.style.display = "none";
    habitModal.style.display = "none";
}));

// API calls
async function fetchCurrentUser() {
    try {
        const res = await fetch(`${API_BASE}/users/me/`, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        if (res.ok) {
            currentUser = await res.json();
            updateUIWithUser();
            return true;
        }
        return false;
    } catch {
        return false;
    }
}

function updateUIWithUser() {
    if (!currentUser) return;
    document.getElementById("nav-level").textContent = currentUser.level;
    document.getElementById("nav-xp-bar").style.width = `${currentUser.xp % 100}%`;
    
    document.getElementById("prof-username").textContent = currentUser.username;
    document.getElementById("prof-level").textContent = currentUser.level;
    document.getElementById("prof-xp").textContent = currentUser.xp % 100;
    document.getElementById("prof-xp-bar").style.width = `${currentUser.xp % 100}%`;
}

async function loadDashboard() {
    try {
        const res = await fetch(`${API_BASE}/dashboard/`, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        if (res.ok) {
            const data = await res.json();
            document.getElementById("stat-tasks-done").textContent = data.tasks_completed_today;
            document.getElementById("stat-habits-done").textContent = data.habits_completed_today;
            document.getElementById("stat-score").textContent = data.productivity_score;
        }
        fetchCurrentUser();
    } catch(err) { console.error(err); }
}

async function loadTasks() {
    try {
        const res = await fetch(`${API_BASE}/tasks/`, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        if (res.ok) {
            allTasks = await res.json();
            renderTasks(allTasks);
        }
    } catch(err) { console.error(err); }
}

function renderTasks(tasks) {
    const taskList = document.getElementById("task-list");
    taskList.innerHTML = "";
    tasks.forEach(task => {
        const div = document.createElement("div");
        div.className = `item-card glass-panel ${task.status === "Completed" ? "completed" : ""}`;
        div.innerHTML = `
            <div class="item-info">
                <h4><span class="badge ${task.priority}">${task.priority}</span> ${task.title}</h4>
                <p>${task.description || "No description"} | Due: <input type="date" value="${task.due_date}" onchange="updateTaskDate(${task.id}, this.value)" style="background:transparent; border:1px solid rgba(255,255,255,0.2); color:white; border-radius:4px; padding:2px;"> | Cat: ${task.category}</p>
            </div>
            <div class="item-actions">
                <button class="complete-btn" onclick="toggleTaskStatus(${task.id})" title="Toggle Status"><i class="fa-solid ${task.status === "Completed" ? "fa-arrow-rotate-left" : "fa-check"}"></i></button>
                <button class="delete-btn" onclick="deleteTask(${task.id})" title="Delete"><i class="fa-solid fa-trash"></i></button>
            </div>
        `;
        taskList.appendChild(div);
    });
}

async function loadHabits() {
    try {
        const res = await fetch(`${API_BASE}/habits/`, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        if (res.ok) {
            const habits = await res.json();
            renderHabits(habits);
        }
    } catch(err) { console.error(err); }
}

function renderHabits(habits) {
    const habitList = document.getElementById("habit-list");
    habitList.innerHTML = "";
    habits.forEach(habit => {
        const div = document.createElement("div");
        div.className = `item-card glass-panel`;
        div.innerHTML = `
            <div class="item-info">
                <h4>${habit.title}</h4>
                <p>Category: ${habit.category} | Streak: ${habit.streak} 🔥</p>
            </div>
            <div class="item-actions">
                <button class="complete-btn" onclick="logHabit(${habit.id})" title="Log today"><i class="fa-solid fa-bolt"></i></button>
            </div>
        `;
        habitList.appendChild(div);
    });
}

// Actions
addTaskForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("task-title").value;
    const desc = document.getElementById("task-desc").value;
    const priority = document.getElementById("task-priority").value;
    const date = document.getElementById("task-date").value || new Date().toISOString().split("T")[0];
    const category = document.getElementById("task-category").value;

    try {
        const res = await fetch(`${API_BASE}/tasks/`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
            body: JSON.stringify({ title, description: desc, priority, due_date: date, category })
        });
        if (res.ok) {
            taskModal.style.display = "none";
            addTaskForm.reset();
            loadTasks();
            fetchCurrentUser(); // Update xp if any logic applied
        }
    } catch (err) { console.error(err); }
});

addHabitForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("habit-title").value;
    const category = document.getElementById("habit-category").value;

    try {
        const res = await fetch(`${API_BASE}/habits/`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
            body: JSON.stringify({ title, category })
        });
        if (res.ok) {
            habitModal.style.display = "none";
            addHabitForm.reset();
            loadHabits();
        }
    } catch (err) { console.error(err); }
});

window.toggleTaskStatus = async (id) => {
    try {
        const task = allTasks.find(t => t.id === id);
        if (!task) return;
        const newStatus = task.status === "Completed" ? "Pending" : "Completed";
        
        await fetch(`${API_BASE}/tasks/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
            body: JSON.stringify({ 
                title: task.title, 
                description: task.description,
                priority: task.priority,
                due_date: task.due_date,
                category: task.category,
                status: newStatus 
            })
        });
        loadTasks();
        fetchCurrentUser();
    } catch(err) { console.error(err); }
};

window.updateTaskDate = async (id, newDate) => {
    try {
        const task = allTasks.find(t => t.id === id);
        if (!task) return;
        
        await fetch(`${API_BASE}/tasks/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
            body: JSON.stringify({ 
                title: task.title, 
                description: task.description,
                priority: task.priority,
                due_date: newDate,
                category: task.category,
                status: task.status 
            })
        });
        loadTasks();
    } catch(err) { console.error(err); }
};

window.deleteTask = async (id) => {
    try {
        await fetch(`${API_BASE}/tasks/${id}`, {
            method: "DELETE",
            headers: { "Authorization": `Bearer ${token}` }
        });
        loadTasks();
    } catch(err) { console.error(err); }
};

window.logHabit = async (id) => {
    try {
        const res = await fetch(`${API_BASE}/habits/${id}/log`, {
            method: "POST",
            headers: { "Authorization": `Bearer ${token}` }
        });
        const data = await res.json();
        alert(data.msg || "Habit logged!");
        loadHabits();
        fetchCurrentUser();
    } catch(err) { console.error(err); }
};

init();
