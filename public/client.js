let ws;
let username;

function setUsername() {
  username = document.getElementById('username').value.trim();
  const joinBtn = document.getElementById('join-btn');
  if (username) {
    joinBtn.disabled = true;
    joinBtn.textContent = 'Joining...';
    ws = new WebSocket('ws://localhost:3000');

    ws.onopen = () => {
      console.log('Connected to server');
      document.getElementById('username-section').classList.add('hidden');
      document.getElementById('chat-section').classList.remove('hidden');
      addSystemMessage(`${username} joined the chat`);
      joinBtn.disabled = false;
      joinBtn.textContent = 'Join Chat';
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      const messagesDiv = document.getElementById('messages');
      const messageElement = document.createElement('div');
      const isOwnMessage = data.username === username;
      messageElement.className = `p-3 rounded-lg max-w-[80%] ${
        isOwnMessage
          ? 'bg-blue-100 text-right ml-auto'
          : 'bg-gray-200 text-left mr-auto'
      }`;
      messageElement.innerHTML = `
        <div class="text-xs text-gray-500 mb-1">${
          data.username
        } <span>(${data.timestamp})</span></div>
        <div class="text-sm">${data.message}</div>
      `;
      messagesDiv.appendChild(messageElement);
      messagesDiv.scrollTop = messagesDiv.scrollHeight;
    };

    ws.onclose = () => {
      console.log('Disconnected from server');
      addSystemMessage('Disconnected from server');
    };
  } else {
    alert('Please enter a username');
  }
}

function addSystemMessage(message) {
  const messagesDiv = document.getElementById('messages');
  const messageElement = document.createElement('div');
  messageElement.className =
    'text-center text-gray-500 text-sm italic p-2';
  messageElement.textContent = message;
  messagesDiv.appendChild(messageElement);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

function sendMessage() {
  const messageInput = document.getElementById('message');
  const sendBtn = document.getElementById('send-btn');
  const message = messageInput.value.trim();
  if (message && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ username, message }));
    messageInput.value = '';
    sendBtn.disabled = true;
  }
}

// Enable/disable buttons based on input
document.getElementById('username').addEventListener('input', (e) => {
  document.getElementById('join-btn').disabled = !e.target.value.trim();
});

document.getElementById('message').addEventListener('input', (e) => {
  document.getElementById('send-btn').disabled = !e.target.value.trim();
});

// Send message on Enter key
document.getElementById('message').addEventListener('keypress', (e) => {
  if (e.key === 'Enter' && !document.getElementById('send-btn').disabled) {
    sendMessage();
  }
});