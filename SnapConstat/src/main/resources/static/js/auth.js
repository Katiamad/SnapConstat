/* ============================================================
   SnapConstat — Mock Authentication
   ============================================================ */

const MOCK_USERS = {
    'conducteurA@test.com': {
        password: 'testA', role: 'A',
        nom: 'DUPONT', prenom: 'Jean',
        telephone: '06 12 34 56 78',
        adresse: '15 Rue de la Paix, 75001 Paris',
        email: 'conducteurA@test.com',
        assurance: 'AXA France',
        contrat: 'AXA-2024-001234',
        immat: 'AB-123-CD',
        marque: 'Renault', modele: 'Clio'
    },
    'conducteurB@test.com': {
        password: 'testB', role: 'B',
        nom: 'MARTIN', prenom: 'Marie',
        telephone: '07 98 76 54 32',
        adresse: '8 Avenue Victor Hugo, 69002 Lyon',
        email: 'conducteurB@test.com',
        assurance: 'MAIF',
        contrat: 'MAIF-2024-005678',
        immat: 'EF-456-GH',
        marque: 'Peugeot', modele: '308'
    }
};

function login(email, password) {
    const user = MOCK_USERS[email];
    if (user && user.password === password) {
        sessionStorage.setItem('sc_user', JSON.stringify({ email, ...user }));
        return true;
    }
    return false;
}

function getCurrentUser() {
    const raw = sessionStorage.getItem('sc_user');
    return raw ? JSON.parse(raw) : null;
}

function logout() {
    sessionStorage.removeItem('sc_user');
    window.location.href = '/login.html';
}

function requireAuth() {
    const user = getCurrentUser();
    if (!user) window.location.href = '/login.html';
    return user;
}
