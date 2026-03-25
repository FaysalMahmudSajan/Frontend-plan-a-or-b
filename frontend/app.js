const API_URL = 'https://backend-plan-a-or-b.onrender.com';
let token = localStorage.getItem('token');
let currentFilter = 'all';
let allTasks = [];
let searchQuery = '';

// DOM Elements
const authContainer = document.getElementById('auth-container');
const appContainer = document.getElementById('app-container');
const loginForm = document.getElementById('login-form');
const regForm = document.getElementById('register-form');
const taskList = document.getElementById('task-list');
const addTaskForm = document.getElementById('add-task-form');
const searchContainer = document.getElementById('search-container');
const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');

function updateTime() {
    document.getElementById('current-date').textContent = new Date().toLocaleDateString('en-US', {
        weekday: 'long', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    updateTime();
    setInterval(updateTime, 1000);
    
    if (token) {
        checkAuth();
    }
});

// Auth Flow
function switchTab(tab) {
    document.getElementById('tab-login').classList.remove('active');
    document.getElementById('tab-register').classList.remove('active');
    document.getElementById('login-form').classList.remove('active');
    document.getElementById('register-form').classList.remove('active');

    document.getElementById(`tab-${tab}`).classList.add('active');
    document.getElementById(`${tab}-form`).classList.add('active');
}

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const errorDiv = document.getElementById('login-error');

    try {
        const res = await fetch(`${API_URL}/user/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        
        if (!res.ok) throw new Error(data.detail || 'Login failed');
        
        token = data.token;
        localStorage.setItem('token', token);
        showApp();
    } catch (err) {
        errorDiv.textContent = err.message;
    }
});

regForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('reg-name').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;
    const errorDiv = document.getElementById('reg-error');

    try {
        const res = await fetch(`${API_URL}/user/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password })
        });
        const data = await res.json();
        
        if (!res.ok) throw new Error(data.detail || 'Registration failed');
        
        switchTab('login');
        document.getElementById('login-email').value = email;
        errorDiv.style.color = 'var(--success)';
        errorDiv.textContent = 'Registration successful! Please login.';
    } catch (err) {
        errorDiv.style.color = 'var(--danger)';
        errorDiv.textContent = err.message;
    }
});

function logout() {
    token = null;
    localStorage.removeItem('token');
    authContainer.classList.remove('hidden');
    appContainer.classList.add('hidden');
}

async function checkAuth() {
    try {
        const res = await fetch(`${API_URL}/user/is_auth`, {
            headers: { 'Authorization': token }
        });
        if (res.ok) {
            showApp();
        } else {
            logout();
        }
    } catch (e) {
        logout();
    }
}

function showApp() {
    authContainer.classList.add('hidden');
    appContainer.classList.remove('hidden');
    fetchTasks();
}

// Tasks Flow
async function fetchTasks() {
    try {
        const res = await fetch(`${API_URL}/tasks/get_all_tasks`, {
            headers: { 'Authorization': token }
        });
        if (!res.ok) {
            if (res.status === 401) logout();
            throw new Error('Failed to fetch tasks');
        }
        allTasks = await res.json();
        renderTasks(allTasks);
    } catch (err) {
        console.error(err);
    }
}

function renderTasks(tasks) {
    taskList.innerHTML = '';
    
    // Filter and search tasks
    const filteredTasks = tasks.filter(task => {
        let matchesFilter = true;
        if (currentFilter === 'active') matchesFilter = !task.status;
        if (currentFilter === 'completed') matchesFilter = task.status;
        
        let matchesSearch = true;
        if (searchQuery) {
            matchesSearch = task.title.toLowerCase().includes(searchQuery) || 
                            (task.description && task.description.toLowerCase().includes(searchQuery));
        }

        return matchesFilter && matchesSearch;
    });

    if (filteredTasks.length === 0) {
        taskList.innerHTML = `<li style="text-align:center; color: var(--text-muted); margin-top: 20px;">No tasks found. Relax! ☕</li>`;
        return;
    }

    // Sort: uncompleted first
    filteredTasks.sort((a, b) => a.status === b.status ? 0 : a.status ? 1 : -1);

    filteredTasks.forEach(task => {
        const li = document.createElement('li');
        li.className = `task-item ${task.status ? 'completed' : ''}`;
        li.innerHTML = `
            <div class="task-checkbox-wrapper">
                <input type="checkbox" class="task-checkbox" ${task.status ? 'checked' : ''} onchange="toggleTask(${task.id}, '${task.title}', '${task.description}', this.checked)">
                <div class="custom-checkbox"></div>
            </div>
            <div class="task-content">
                <div class="task-title">${task.title}</div>
                ${task.description ? `<div class="task-desc">${task.description}</div>` : ''}
            </div>
            <div class="task-actions">
                <button class="action-btn del" onclick="deleteTask(${task.id})" title="Delete"><i class="fas fa-trash"></i></button>
            </div>
        `;
        taskList.appendChild(li);
    });
}

addTaskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('task-title').value;
    const description = document.getElementById('task-desc').value;

    try {
        const res = await fetch(`${API_URL}/tasks/create`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': token
            },
            body: JSON.stringify({ title, description, status: false })
        });
        
        if (!res.ok) {
            if(res.status === 401) logout();
            throw new Error('Failed to add task');
        }
        
        document.getElementById('task-title').value = '';
        document.getElementById('task-desc').value = '';
        fetchTasks();
    } catch (err) {
        console.error(err);
    }
});

async function toggleTask(id, title, description, status) {
    try {
        const res = await fetch(`${API_URL}/tasks/update_task/${id}`, {
            method: 'PUT',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': token
            },
            body: JSON.stringify({ title, description: description !== 'undefined' ? description : '', status })
        });
        if (res.status === 401) logout();
        fetchTasks();
    } catch (err) {
        console.error(err);
    }
}

async function deleteTask(id) {
    if (!confirm('Discard this mission?')) return;
    
    try {
        const res = await fetch(`${API_URL}/tasks/delete_task/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': token }
        });
        if (res.status === 401) logout();
        fetchTasks();
    } catch (err) {
        console.error(err);
    }
}

function filterTasks(type) {
    currentFilter = type;
    document.querySelectorAll('.filter-btn:not(#search-btn)').forEach(btn => btn.classList.remove('active'));
    if (event && event.target) {
        event.target.classList.add('active');
    }
    renderTasks(allTasks);
}

function toggleSearch() {
    if (searchContainer) {
        searchContainer.classList.toggle('hidden');
        if (!searchContainer.classList.contains('hidden')) {
            searchInput.focus();
            if (searchBtn) searchBtn.classList.add('active');
        } else {
            if (searchBtn) searchBtn.classList.remove('active');
            searchInput.value = '';
            searchQuery = '';
            renderTasks(allTasks);
        }
    }
}

function searchTasks() {
    if (searchInput) {
        searchQuery = searchInput.value.toLowerCase().trim();
        renderTasks(allTasks);
    }
}
