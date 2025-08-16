import React, { useState, useRef, useEffect } from 'react';

export default function AIBotChat({ username, ws, isConnected }) {
  const [aiMessages, setAIMessages] = useState([]);
  const [aiInput, setAIInput] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (!ws) return;
    const handleAIMessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'aiMessage' && data.from === 'MedicalBot' && data.to === username) {
          setAIMessages((prev) => [
            ...prev,
            {
              id: Date.now() + Math.random(),
              content: data.text,
              sender: 'MedicalBot',
              isOwn: false,
              timestamp: new Date().toLocaleTimeString(),
            },
          ]);
        }
      } catch (e) {}
    };
    ws.addEventListener('message', handleAIMessage);
    return () => ws.removeEventListener('message', handleAIMessage);
  }, [ws, username]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [aiMessages]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!aiInput.trim() || !ws || ws.readyState !== WebSocket.OPEN || !isConnected) return;
    const userMsg = {
      id: Date.now() + Math.random(),
      content: aiInput,
      sender: username,
      isOwn: true,
      timestamp: new Date().toLocaleTimeString(),
    };
    setAIMessages((prev) => [...prev, userMsg]);
    ws.send(
      JSON.stringify({
        type: 'aiMessage',
        to: 'MedicalBot',
        from: username,
        text: aiInput,
      })
    );
    setAIInput('');
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 bg-white">
        {aiMessages.map((msg, idx) => (
          <div
            key={msg.id}
            className={`mb-2 flex ${msg.isOwn ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`rounded-lg px-4 py-2 max-w-xs shadow ${
                msg.isOwn
                  ? 'bg-blue-100 text-right'
                  : 'bg-gray-100 text-left'
              }`}
            >
              <div className="text-xs text-gray-400 mb-1">
                {msg.isOwn ? username : 'MedicalBot'} • {msg.timestamp}
              </div>
              <div className="break-words">{msg.content}</div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>
      <form onSubmit={handleSend} className="p-4 bg-gray-50 border-t flex">
        <input
          type="text"
          className="flex-1 border rounded-lg px-3 py-2 mr-2"
          placeholder="Ask MedicalBot something..."
          value={aiInput}
          onChange={(e) => setAIInput(e.target.value)}
          disabled={!isConnected}
        />
        <button
          type="submit"
          className="bg-blue-600 text-white px-4 py-2 rounded-lg disabled:opacity-50"
          disabled={!aiInput.trim() || !isConnected}
        >
          Send
        </button>
      </form>
    </div>
  );
}
