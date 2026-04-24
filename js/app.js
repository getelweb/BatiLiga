// js/app.js

document.addEventListener('DOMContentLoaded', async () => {
    // Check auth state and update UI
    const user = await window.getCurrentUser();
    updateUIAuth(user);

    // Initialize page specific functions
    const path = window.location.pathname;
    
    if (path.endsWith('index.html') || path === '/' || path.endsWith('/')) {
        loadTop8Ranking();
        loadUpcomingTournaments();
    } else if (path.endsWith('ranking.html')) {
        loadFullRanking();
    } else if (path.endsWith('tournaments.html')) {
        loadAllTournaments(user);
    } else if (path.endsWith('profile.html')) {
        loadUserProfile(user);
    }
});

function updateUIAuth(user) {
    const authOnlyEls = document.querySelectorAll('.auth-only');
    const unauthOnlyEls = document.querySelectorAll('.unauth-only');
    const adminOnlyEls = document.querySelectorAll('.admin-only');
    const usernameDisplay = document.getElementById('navUsername');

    if (user) {
        // Logged in
        authOnlyEls.forEach(el => el.style.display = 'block');
        unauthOnlyEls.forEach(el => el.style.display = 'none');
        if (usernameDisplay) {
            usernameDisplay.textContent = user.profile.username || user.email;
        }
        
        // Check admin
        if (user.profile && user.profile.role === 'admin') {
            adminOnlyEls.forEach(el => el.style.display = 'block');
        }
    } else {
        // Not logged in
        authOnlyEls.forEach(el => el.style.display = 'none');
        unauthOnlyEls.forEach(el => el.style.display = 'block');
        adminOnlyEls.forEach(el => el.style.display = 'none');
    }
}

async function loadTop8Ranking() {
    const list = document.getElementById('top8Ranking');
    if (!list) return;

    const { data, error } = await supabaseClient
        .from('profiles')
        .select('username, points, level')
        .order('points', { ascending: false })
        .limit(8);

    if (error) {
        list.innerHTML = '<tr><td colspan="4" class="text-danger">Error cargando ranking</td></tr>';
        return;
    }

    list.innerHTML = '';
    data.forEach((player, index) => {
        list.innerHTML += `
            <tr>
                <td>${index + 1}</td>
                <td><span class="text-gold fw-bold">${player.username}</span></td>
                <td>Nvl ${player.level}</td>
                <td>${player.points} pts</td>
            </tr>
        `;
    });
}

async function loadUpcomingTournaments() {
    const list = document.getElementById('upcomingTournaments');
    if (!list) return;

    const { data, error } = await supabaseClient
        .from('tournaments')
        .select('*')
        .eq('status', 'open')
        .order('date', { ascending: true })
        .limit(5);

    if (error) {
        list.innerHTML = '<p class="text-danger">Error cargando torneos</p>';
        return;
    }

    if (data.length === 0) {
        list.innerHTML = '<p class="text-muted">No hay torneos próximos.</p>';
        return;
    }

    list.innerHTML = '';
    data.forEach(t => {
        const date = new Date(t.date).toLocaleDateString();
        list.innerHTML += `
            <div class="list-group-item bg-dark-panel border-secondary text-light mb-2 rounded">
                <div class="d-flex w-100 justify-content-between">
                    <h5 class="mb-1 text-gold">${t.name}</h5>
                    <small>${date}</small>
                </div>
                <p class="mb-1">Capacidad: ${t.capacity}</p>
                <a href="tournaments.html" class="btn btn-sm btn-outline-gold mt-2">Ver Torneos</a>
            </div>
        `;
    });
}

async function loadFullRanking() {
    const list = document.getElementById('fullRanking');
    if (!list) return;

    const { data, error } = await supabaseClient
        .from('profiles')
        .select('username, points, level, wins, losses')
        .order('points', { ascending: false });

    if (error) {
        list.innerHTML = '<tr><td colspan="6" class="text-danger">Error cargando ranking</td></tr>';
        return;
    }

    list.innerHTML = '';
    data.forEach((player, index) => {
        list.innerHTML += `
            <tr>
                <td>${index + 1}</td>
                <td><span class="text-gold fw-bold">${player.username}</span></td>
                <td>Nvl ${player.level}</td>
                <td>${player.points} pts</td>
                <td class="text-success">${player.wins}</td>
                <td class="text-danger">${player.losses}</td>
            </tr>
        `;
    });
}

async function loadAllTournaments(user) {
    const list = document.getElementById('allTournaments');
    if (!list) return;

    const { data, error } = await supabaseClient
        .from('tournaments')
        .select('*')
        .order('date', { ascending: false });

    if (error) {
        list.innerHTML = '<p class="text-danger">Error cargando torneos</p>';
        return;
    }

    list.innerHTML = '';
    
    for (const t of data) {
        const date = new Date(t.date).toLocaleDateString();
        let statusBadge = '';
        if (t.status === 'open') statusBadge = '<span class="badge bg-success">Abierto</span>';
        else if (t.status === 'ongoing') statusBadge = '<span class="badge badge-gold">En Curso</span>';
        else statusBadge = '<span class="badge bg-secondary">Finalizado</span>';

        let actionBtn = '';
        if (user && t.status === 'open') {
            // Check if registered
            const { data: part } = await supabaseClient
                .from('tournament_participants')
                .select('id')
                .eq('user_id', user.id)
                .eq('tournament_id', t.id);
            
            if (part && part.length > 0) {
                actionBtn = '<button class="btn btn-sm btn-secondary" disabled>Inscrito</button>';
            } else {
                actionBtn = `<button class="btn btn-sm btn-primary" onclick="registerTournament('${t.id}')">Inscribirse</button>`;
            }
        } else if (!user && t.status === 'open') {
            actionBtn = '<a href="auth.html" class="btn btn-sm btn-outline-secondary">Logueate para Inscribirte</a>';
        }

        list.innerHTML += `
            <div class="col-md-6 mb-4">
                <div class="card h-100">
                    <div class="card-header d-flex justify-content-between align-items-center">
                        ${t.name}
                        ${statusBadge}
                    </div>
                    <div class="card-body">
                        <p class="mb-2"><strong>Fecha:</strong> ${date}</p>
                        <p class="mb-3"><strong>Capacidad:</strong> ${t.capacity} Jugadores</p>
                        ${actionBtn}
                    </div>
                </div>
            </div>
        `;
    }
}

window.registerTournament = async function(tournamentId) {
    const user = await window.getCurrentUser();
    if (!user) return;

    const { error } = await supabaseClient
        .from('tournament_participants')
        .insert([{ user_id: user.id, tournament_id: tournamentId }]);

    if (error) {
        alert('Error al inscribirse: ' + error.message);
    } else {
        alert('¡Inscrito con éxito!');
        window.location.reload();
    }
}

async function loadUserProfile(user) {
    if (!user) {
        window.location.href = 'auth.html';
        return;
    }

    document.getElementById('profileUsername').textContent = user.profile.username;
    document.getElementById('profileLevel').textContent = user.profile.level;
    document.getElementById('profilePoints').textContent = user.profile.points;
    document.getElementById('profileWins').textContent = user.profile.wins;
    document.getElementById('profileLosses').textContent = user.profile.losses;

    // Load registered tournaments
    const { data, error } = await supabaseClient
        .from('tournament_participants')
        .select('*, tournaments(*)')
        .eq('user_id', user.id)
        .order('registered_at', { ascending: false });

    const historyList = document.getElementById('profileHistory');
    if (error || !data || data.length === 0) {
        historyList.innerHTML = '<p class="text-muted">No has participado en torneos aún.</p>';
        return;
    }

    historyList.innerHTML = '';
    data.forEach(p => {
        let resultSpan = '<span class="text-warning">Pendiente</span>';
        if (p.result === 'win') resultSpan = '<span class="text-success fw-bold">Victoria</span>';
        if (p.result === 'loss') resultSpan = '<span class="text-danger fw-bold">Derrota</span>';

        historyList.innerHTML += `
            <div class="list-group-item bg-dark-panel border-secondary text-light">
                <div class="d-flex justify-content-between">
                    <h6 class="mb-0 text-gold">${p.tournaments.name}</h6>
                    ${resultSpan}
                </div>
            </div>
        `;
    });
}
