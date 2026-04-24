// js/admin.js

document.addEventListener('DOMContentLoaded', async () => {
    const user = await window.getCurrentUser();
    if (!user || !user.profile || user.profile.role !== 'admin') {
        window.location.href = 'index.html'; // Redirect non-admins
        return;
    }

    loadAdminTournaments();
    
    document.getElementById('createTournamentForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('tName').value;
        const date = document.getElementById('tDate').value;
        const capacity = document.getElementById('tCapacity').value;

        const { error } = await supabaseClient
            .from('tournaments')
            .insert([{ 
                name, 
                date, 
                capacity: parseInt(capacity), 
                created_by: user.id 
            }]);

        if (error) {
            alert('Error al crear torneo: ' + error.message);
        } else {
            alert('Torneo creado exitosamente');
            document.getElementById('createTournamentForm').reset();
            loadAdminTournaments();
        }
    });
});

async function loadAdminTournaments() {
    const list = document.getElementById('adminTournamentsList');
    if (!list) return;

    const { data, error } = await supabaseClient
        .from('tournaments')
        .select('*')
        .order('date', { ascending: false });

    if (error) {
        list.innerHTML = '<tr><td colspan="5" class="text-danger">Error</td></tr>';
        return;
    }

    list.innerHTML = '';
    data.forEach(t => {
        list.innerHTML += `
            <tr>
                <td>${t.name}</td>
                <td>${new Date(t.date).toLocaleDateString()}</td>
                <td>
                    <select class="form-select form-select-sm bg-dark text-light border-secondary" 
                            onchange="updateTournamentStatus('${t.id}', this.value)">
                        <option value="open" ${t.status === 'open' ? 'selected' : ''}>Abierto</option>
                        <option value="ongoing" ${t.status === 'ongoing' ? 'selected' : ''}>En Curso</option>
                        <option value="finished" ${t.status === 'finished' ? 'selected' : ''}>Finalizado</option>
                    </select>
                </td>
                <td>
                    <button class="btn btn-sm btn-outline-info" onclick="manageParticipants('${t.id}', '${t.name}')">Participantes</button>
                    <button class="btn btn-sm btn-outline-danger" onclick="deleteTournament('${t.id}')">Eliminar</button>
                </td>
            </tr>
        `;
    });
}

window.updateTournamentStatus = async function(id, status) {
    const { error } = await supabaseClient
        .from('tournaments')
        .update({ status })
        .eq('id', id);
    
    if (error) alert('Error actualizando estado: ' + error.message);
}

window.deleteTournament = async function(id) {
    if(!confirm('¿Seguro que deseas eliminar este torneo?')) return;

    const { error } = await supabaseClient
        .from('tournaments')
        .delete()
        .eq('id', id);

    if (error) alert('Error eliminando: ' + error.message);
    else loadAdminTournaments();
}

window.manageParticipants = async function(id, name) {
    document.getElementById('manageParticipantsTitle').textContent = `Participantes: ${name}`;
    const list = document.getElementById('participantsList');
    list.innerHTML = 'Cargando...';
    
    // Show modal or section (assuming a section for now)
    document.getElementById('participantsSection').style.display = 'block';

    const { data, error } = await supabaseClient
        .from('tournament_participants')
        .select('*, profiles(username)')
        .eq('tournament_id', id);

    if (error) {
        list.innerHTML = 'Error al cargar participantes.';
        return;
    }

    if (data.length === 0) {
        list.innerHTML = 'No hay participantes inscritos.';
        return;
    }

    list.innerHTML = `
        <table class="table table-dark table-striped">
            <thead>
                <tr>
                    <th>Jugador</th>
                    <th>Resultado</th>
                    <th>Acciones</th>
                </tr>
            </thead>
            <tbody>
                ${data.map(p => `
                    <tr>
                        <td>${p.profiles.username}</td>
                        <td>
                            <select class="form-select form-select-sm bg-dark text-light border-secondary" id="result-${p.id}">
                                <option value="pending" ${p.result === 'pending' ? 'selected' : ''}>Pendiente</option>
                                <option value="win" ${p.result === 'win' ? 'selected' : ''}>Victoria</option>
                                <option value="loss" ${p.result === 'loss' ? 'selected' : ''}>Derrota</option>
                            </select>
                        </td>
                        <td>
                            <button class="btn btn-sm btn-primary" onclick="saveResult('${p.id}')">Guardar</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

window.saveResult = async function(participantId) {
    const result = document.getElementById(`result-${participantId}`).value;
    
    const { error } = await supabaseClient
        .from('tournament_participants')
        .update({ result })
        .eq('id', participantId);

    if (error) {
        alert('Error guardando resultado: ' + error.message);
    } else {
        alert('Resultado guardado. Los puntos se actualizarán automáticamente.');
    }
}
