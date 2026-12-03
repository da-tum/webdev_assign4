const EventEmitter = require('events');

class AppEventEmitter extends EventEmitter {}

const appEvents = new AppEventEmitter();

// Application Event Listeners for audit logging and decoupled notifications
appEvents.on('user:signup', (data) => {
  console.log(`[Event: user:signup] New user registered: ${data.username} (${data.email}) at ${new Date().toISOString()}`);
});

appEvents.on('user:login', (data) => {
  console.log(`[Event: user:login] User logged in: ${data.email} at ${new Date().toISOString()}`);
});

appEvents.on('note:created', (data) => {
  console.log(`[Event: note:created] Note '${data.title}' created by user ${data.owner} at ${new Date().toISOString()}`);
});

appEvents.on('note:deleted', (data) => {
  console.log(`[Event: note:deleted] Note ID ${data.id} deleted by user ${data.userId} at ${new Date().toISOString()}`);
});

appEvents.on('security:alert', (data) => {
  console.warn(`[Event: security:alert] ${data.type}: ${data.message} (IP: ${data.ip || 'local'})`);
});

module.exports = appEvents;
