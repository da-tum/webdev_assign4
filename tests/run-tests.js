require('dotenv').config();
const mongoose = require('mongoose');
const request = require('supertest');
const { io: Client } = require('socket.io-client');
const { app, server } = require('../server');
const User = require('../src/models/User');
const Note = require('../src/models/Note');
const { connectDB, disconnectDB } = require('../src/config/db');

let victorToken = '';
let victorId = '';
let rohanToken = '';
let rohanId = '';
let adminToken = '';
let testNoteId = '';

let totalTests = 0;
let passedTests = 0;

function assert(condition, testName) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  [PASS] ${testName}`);
  } else {
    console.error(`  [FAIL] ${testName}`);
    throw new Error(`Test failed: ${testName}`);
  }
}

async function runAllTests() {
  console.log('\n======================================================');
  console.log(' SECURE CONNECT & COMMUNICATION PLATFORM - TEST SUITE');
  console.log('======================================================\n');

  try {
    await connectDB();

    // Clean test database collection for test runs
    await User.deleteMany({ email: { $in: ['victor@example.com', 'rohan@example.com', 'admin@example.com'] } });
    await Note.deleteMany({});

    console.log('--- MODULE 1: AUTHENTICATION & PASSWORD HASHING ---');

    // 1. Signup Victor
    const signupRes = await request(app)
      .post('/api/auth/signup')
      .send({
        username: 'victor',
        email: 'victor@example.com',
        password: 'password123'
      });
    assert(signupRes.status === 201, 'Signup returns 201 Created');
    assert(signupRes.body.message === 'User registered', 'Signup body has message "User registered"');
    assert(signupRes.body.username === 'victor', 'Signup body contains username');
    assert(signupRes.body.id || signupRes.body._id, 'Signup body returns created user id');
    victorId = signupRes.body.id || signupRes.body._id;

    // Verify password is NOT stored as plain text
    const savedVictor = await User.findOne({ email: 'victor@example.com' });
    assert(savedVictor.password !== 'password123', 'Password in DB is not plaintext');
    assert(savedVictor.password.startsWith('$2b$') || savedVictor.password.startsWith('$2a$'), 'Password is valid bcrypt hash');

    // 2. Signup Rohan
    const rohanSignup = await request(app)
      .post('/api/auth/signup')
      .send({
        username: 'rohan',
        email: 'rohan@example.com',
        password: 'password123'
      });
    rohanId = rohanSignup.body.id;

    // 3. Signup Admin
    const adminSignup = await request(app)
      .post('/api/auth/signup')
      .send({
        username: 'admin',
        email: 'admin@example.com',
        password: 'adminpassword',
        role: 'admin'
      });
    assert(adminSignup.status === 201, 'Admin signup succeeds');

    // 4. Duplicate email validation
    const dupRes = await request(app)
      .post('/api/auth/signup')
      .send({
        username: 'victor2',
        email: 'victor@example.com',
        password: 'password123'
      });
    assert(dupRes.status === 400, 'Duplicate signup rejected with 400 Bad Request');

    // 5. Input validation (short password)
    const shortPassRes = await request(app)
      .post('/api/auth/signup')
      .send({
        username: 'shorty',
        email: 'short@example.com',
        password: '123'
      });
    assert(shortPassRes.status === 400, 'Short password rejected with 400 Bad Request');

    // 6. Login Victor
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'victor@example.com',
        password: 'password123'
      });
    assert(loginRes.status === 200, 'Login returns 200 OK');
    assert(loginRes.body.message === 'Login successful', 'Login body has message "Login successful"');
    assert(typeof loginRes.body.token === 'string' && loginRes.body.token.length > 20, 'Login returns valid JWT token');
    victorToken = loginRes.body.token;

    // Login Rohan & Admin
    const rohanLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'rohan@example.com', password: 'password123' });
    rohanToken = rohanLogin.body.token;

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'adminpassword' });
    adminToken = adminLogin.body.token;

    // 7. Login invalid credentials
    const badLoginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'victor@example.com',
        password: 'wrongpassword'
      });
    assert(badLoginRes.status === 401, 'Invalid password rejected with 401 Unauthorized');

    console.log('\n--- MODULE 2: PROTECTED ROUTES & ROLE-BASED ACCESS CONTROL (RBAC) ---');

    // 8. Access profile without token
    const noTokenProfile = await request(app).get('/api/user/profile');
    assert(noTokenProfile.status === 403, 'Access without token returns 403 Forbidden');
    assert(noTokenProfile.body.message === 'No token provided', 'Message is "No token provided"');

    // 9. Access profile with token
    const tokenProfile = await request(app)
      .get('/api/user/profile')
      .set('Authorization', `Bearer ${victorToken}`);
    assert(tokenProfile.status === 200, 'Access with Bearer token returns 200 OK');
    assert(tokenProfile.body.user.email === 'victor@example.com', 'User profile email verified');

    // 10. Access admin route with normal user token (RBAC Forbidden)
    const userAsAdmin = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${victorToken}`);
    assert(userAsAdmin.status === 403, 'Normal user blocked from admin dashboard with 403 Forbidden');

    // 11. Access admin route with admin token (RBAC Allowed)
    const adminAccess = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    assert(adminAccess.status === 200, 'Admin successfully accesses admin dashboard');
    assert(adminAccess.body.totalUsers >= 3, 'Admin metrics totalUsers accurate');

    console.log('\n--- MODULE 3: NOTES API & OWNERSHIP ENFORCEMENT ---');

    // 12. Blocked without token
    const notesNoToken = await request(app).get('/api/notes');
    assert(notesNoToken.status === 403, 'Notes API blocked without token with 403 Forbidden');

    // 13. Create Note 1 as Victor
    const createNote1 = await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${victorToken}`)
      .send({
        title: 'My First Note',
        content: 'This is my first note of web dev -III'
      });
    assert(createNote1.status === 201, 'Note created with 201 Created');
    assert(createNote1.body.title === 'My First Note', 'Created note has correct title');
    assert(createNote1.body.owner === victorId, 'Note owner matches creator user ID');
    testNoteId = createNote1.body._id || createNote1.body.id;

    // 14. Create Note 2 as Victor
    const createNote2 = await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${victorToken}`)
      .send({
        title: 'My Second Note',
        content: 'This is my second note of web dev -III'
      });
    assert(createNote2.status === 201, 'Note 2 created successfully');

    // 15. Create Note as Rohan
    const rohanNote = await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${rohanToken}`)
      .send({
        title: "Rohan's Private Note",
        content: "Top secret thoughts"
      });
    assert(rohanNote.status === 201, "Rohan note created");

    // 16. Get notes as Victor (should see only Victor's 2 notes)
    const victorNotes = await request(app)
      .get('/api/notes')
      .set('Authorization', `Bearer ${victorToken}`);
    assert(victorNotes.status === 200, 'Get notes returns 200 OK');
    assert(victorNotes.body.length === 2, "Victor's notes query returns strictly Victor's 2 notes");

    // 17. Rohan attempts to GET Victor's note by ID (Ownership blocked)
    const rohanGetVictorNote = await request(app)
      .get(`/api/notes/${testNoteId}`)
      .set('Authorization', `Bearer ${rohanToken}`);
    assert(rohanGetVictorNote.status === 403, "Rohan blocked from accessing Victor's note (403)");
    assert(rohanGetVictorNote.body.message.includes('Access denied'), 'Ownership enforcement error message verified');

    // 18. Rohan attempts to UPDATE Victor's note (Ownership blocked)
    const rohanUpdateVictorNote = await request(app)
      .put(`/api/notes/${testNoteId}`)
      .set('Authorization', `Bearer ${rohanToken}`)
      .send({ title: 'Hacked Title' });
    assert(rohanUpdateVictorNote.status === 403, "Rohan blocked from updating Victor's note (403)");

    // 19. Rohan attempts to DELETE Victor's note (Ownership blocked)
    const rohanDeleteVictorNote = await request(app)
      .delete(`/api/notes/${testNoteId}`)
      .set('Authorization', `Bearer ${rohanToken}`);
    assert(rohanDeleteVictorNote.status === 403, "Rohan blocked from deleting Victor's note (403)");

    // 20. Victor successfully updates own note
    const victorUpdateOwnNote = await request(app)
      .put(`/api/notes/${testNoteId}`)
      .set('Authorization', `Bearer ${victorToken}`)
      .send({ title: 'My First Note (Updated)' });
    assert(victorUpdateOwnNote.status === 200, 'Owner updates note with 200 OK');
    assert(victorUpdateOwnNote.body.note.title === 'My First Note (Updated)', 'Updated title confirmed');

    // 21. Victor successfully deletes own note
    const victorDeleteOwnNote = await request(app)
      .delete(`/api/notes/${testNoteId}`)
      .set('Authorization', `Bearer ${victorToken}`);
    assert(victorDeleteOwnNote.status === 200, 'Owner deletes note with 200 OK');

    console.log('\n--- MODULE 4: REAL-TIME SOCKET.IO & CHAT COMMUNICATION ---');

    await new Promise((resolve, reject) => {
      const port = 5001;
      server.listen(port, () => {
        const client1 = Client(`http://localhost:${port}`, {
          auth: { token: victorToken }
        });
        const client2 = Client(`http://localhost:${port}`, {
          auth: { token: rohanToken }
        });

        let client1Connected = false;
        let client2Connected = false;

        client1.on('connect', () => {
          client1Connected = true;
          client1.emit('join_room', 'general');
        });

        client2.on('connect', () => {
          client2Connected = true;
          client2.emit('join_room', 'general');

          // Send message once both join
          setTimeout(() => {
            client1.emit('send_message', {
              room: 'general',
              sender: 'Aditi',
              message: 'Hey team, backend is ready'
            });
          }, 100);
        });

        client2.on('receive_message', (msg) => {
          assert(msg.room === 'general', 'Socket message received in correct room');
          assert(msg.sender === 'Aditi', 'Socket message sender verified');
          assert(msg.message === 'Hey team, backend is ready', 'Socket message content verified');

          client1.disconnect();
          client2.disconnect();
          server.close(() => {
            resolve();
          });
        });

        setTimeout(() => {
          reject(new Error('Socket.IO test timed out after 4 seconds'));
        }, 4000);
      });
    });

    console.log('\n======================================================');
    console.log(` ALL TESTS COMPLETED: ${passedTests}/${totalTests} PASSED`);
    console.log('======================================================\n');
  } catch (error) {
    console.error('Test run error:', error);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

if (require.main === module) {
  runAllTests();
}

module.exports = { runAllTests };
