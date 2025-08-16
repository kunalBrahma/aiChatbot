import React, { useState, useEffect, useRef } from "react";
import {
  Send,
  Users,
  MessageCircle,
  Shield,
  User,
  X,
  Search,
  Check,
  CheckCheck,
  Bot,
  Stethoscope,
  Briefcase,
  Code,
  GraduationCap,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Square
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

// AI Bot configurations with voice settings
const AI_BOTS = [
  {
    id: "MedicalBot",
    name: "MedicalBot",
    icon: Stethoscope,
    description: "Medical advice and health support",
    gradient: "from-green-500 to-emerald-600",
    emoji: "🩺",
    voice: {
      rate: 0.9,
      pitch: 1.0,
      volume: 0.8,
      lang: 'en-US'
    }
  },
  {
    id: "BusinessBot",
    name: "BusinessBot", 
    icon: Briefcase,
    description: "Business strategy and consulting",
    gradient: "from-purple-500 to-violet-600",
    emoji: "💼",
    voice: {
      rate: 1.0,
      pitch: 0.9,
      volume: 0.8,
      lang: 'en-US'
    }
  },
  {
    id: "CodeBot",
    name: "CodeBot",
    icon: Code,
    description: "Programming help and code review",
    gradient: "from-orange-500 to-red-600", 
    emoji: "💻",
    voice: {
      rate: 1.1,
      pitch: 1.1,
      volume: 0.8,
      lang: 'en-US'
    }
  },
  {
    id: "TutorBot",
    name: "TutorBot",
    icon: GraduationCap,
    description: "Educational support and tutoring",
    gradient: "from-blue-500 to-cyan-600",
    emoji: "🎓",
    voice: {
      rate: 0.95,
      pitch: 1.05,
      volume: 0.8,
      lang: 'en-US'
    }
  }
];

// Voice Recognition Hook
const useVoiceRecognition = () => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');
  const recognitionRef = useRef(null);

  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onstart = () => {
        setIsListening(true);
        setError('');
      };

      recognitionRef.current.onresult = (event) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          }
        }
        if (finalTranscript) {
          setTranscript(finalTranscript);
        }
      };

      recognitionRef.current.onerror = (event) => {
        setError(`Speech recognition error: ${event.error}`);
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    } else {
      setError('Speech recognition not supported in this browser');
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const startListening = () => {
    if (recognitionRef.current && !isListening) {
      setTranscript('');
      recognitionRef.current.start();
    }
  };

  const stopListening = () => {
    if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
    }
  };

  return {
    isListening,
    transcript,
    error,
    startListening,
    stopListening,
    isSupported: !!recognitionRef.current
  };
};

// Text-to-Speech Hook
const useTextToSpeech = () => {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [error, setError] = useState('');
  const utteranceRef = useRef(null);

  const speak = (text, voiceSettings = {}) => {
    if ('speechSynthesis' in window) {
      // Stop any current speech
      window.speechSynthesis.cancel();
      
      utteranceRef.current = new SpeechSynthesisUtterance(text);
      
      // Apply voice settings
      utteranceRef.current.rate = voiceSettings.rate || 1.0;
      utteranceRef.current.pitch = voiceSettings.pitch || 1.0;
      utteranceRef.current.volume = voiceSettings.volume || 1.0;
      utteranceRef.current.lang = voiceSettings.lang || 'en-US';

      utteranceRef.current.onstart = () => {
        setIsSpeaking(true);
        setIsPaused(false);
        setError('');
      };

      utteranceRef.current.onend = () => {
        setIsSpeaking(false);
        setIsPaused(false);
      };

      utteranceRef.current.onerror = (event) => {
        setError(`Speech synthesis error: ${event.error}`);
        setIsSpeaking(false);
        setIsPaused(false);
      };

      window.speechSynthesis.speak(utteranceRef.current);
    } else {
      setError('Speech synthesis not supported in this browser');
    }
  };

  const pause = () => {
    if ('speechSynthesis' in window && isSpeaking) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  };

  const resume = () => {
    if ('speechSynthesis' in window && isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  };

  const stop = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      setIsPaused(false);
    }
  };

  return {
    speak,
    pause,
    resume,
    stop,
    isSpeaking,
    isPaused,
    error,
    isSupported: 'speechSynthesis' in window
  };
};

// AI Bot Chat Component with Voice
const AIBotChat = ({ botId, botConfig, username, ws, isConnected }) => {
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const messagesEndRef = useRef(null);
  
  const voiceRecognition = useVoiceRecognition();
  const textToSpeech = useTextToSpeech();

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Handle voice transcript
  useEffect(() => {
    if (voiceRecognition.transcript) {
      setMessageInput(voiceRecognition.transcript);
    }
  }, [voiceRecognition.transcript]);

  // WebSocket message handling
  useEffect(() => {
    if (!ws) return;

    const handleMessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        if (data.type === 'aiMessage' && data.from === botId) {
          const aiMessage = {
            id: Date.now() + Math.random(),
            content: data.text,
            timestamp: new Date().toLocaleTimeString(),
            sender: botId,
            isOwn: false,
            isAI: true
          };
          
          setMessages(prev => [...prev, aiMessage]);
          setIsTyping(false);
          
          // Auto-speak AI response if voice is enabled
          if (voiceEnabled && textToSpeech.isSupported) {
            setTimeout(() => {
              textToSpeech.speak(data.text, botConfig.voice);
            }, 500);
          }
        } else if (data.type === 'status') {
          setIsTyping(true);
        } else if (data.type === 'error') {
          setIsTyping(false);
          const errorMessage = {
            id: Date.now() + Math.random(),
            content: `Error: ${data.message}`,
            timestamp: new Date().toLocaleTimeString(),
            sender: botId,
            isOwn: false,
            isAI: true,
            isError: true
          };
          setMessages(prev => [...prev, errorMessage]);
        }
      } catch (error) {
        console.error('Error processing AI message:', error);
      }
    };

    ws.addEventListener('message', handleMessage);
    return () => ws.removeEventListener('message', handleMessage);
  }, [ws, botId, voiceEnabled, textToSpeech, botConfig]);

  const handleSendMessage = (e) => {
    e.preventDefault();
    
    if (!messageInput.trim() || !ws || ws.readyState !== WebSocket.OPEN || !isConnected) {
      return;
    }

    const messageData = {
      id: Date.now() + Math.random(),
      content: messageInput,
      timestamp: new Date().toLocaleTimeString(),
      sender: username,
      isOwn: true
    };

    setMessages(prev => [...prev, messageData]);
    setIsTyping(true);

    // Send to AI via WebSocket
    ws.send(JSON.stringify({
      type: 'aiMessage',
      to: botId,
      from: username,
      text: messageInput
    }));

    setMessageInput("");
  };

  const handleVoiceToggle = () => {
    if (voiceRecognition.isListening) {
      voiceRecognition.stopListening();
    } else {
      voiceRecognition.startListening();
    }
  };

  const handleSpeakToggle = (messageContent) => {
    if (textToSpeech.isSpeaking) {
      textToSpeech.stop();
    } else {
      textToSpeech.speak(messageContent, botConfig.voice);
    }
  };

  return (
    <>
      {/* Chat Header */}
      <div className="p-4 border-b border-gray-200 bg-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className={`h-10 w-10 bg-gradient-to-br ${botConfig.gradient} rounded-full flex items-center justify-center`}>
              <botConfig.icon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">{botConfig.name}</h3>
              <div className="flex items-center space-x-2">
                <Bot className="h-3 w-3 text-purple-500" />
                <span className="text-xs text-purple-600">AI Assistant</span>
                {voiceEnabled && (
                  <div className="flex items-center space-x-1">
                    <Volume2 className="h-3 w-3 text-green-500" />
                    <span className="text-xs text-green-600">Voice Enabled</span>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setVoiceEnabled(!voiceEnabled)}
              className={`p-2 rounded-lg transition-colors ${
                voiceEnabled 
                  ? 'bg-green-100 text-green-600 hover:bg-green-200' 
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
              title={voiceEnabled ? 'Disable voice' : 'Enable voice'}
            >
              {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            {textToSpeech.isSpeaking && (
              <button
                onClick={textToSpeech.stop}
                className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors"
                title="Stop speaking"
              >
                <Square className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Voice Errors */}
      {(voiceRecognition.error || textToSpeech.error) && (
        <div className="p-4 bg-yellow-50 border-b border-yellow-200">
          <Alert>
            <AlertDescription className="text-sm text-yellow-800">
              {voiceRecognition.error || textToSpeech.error}
            </AlertDescription>
          </Alert>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
        {messages.length === 0 ? (
          <div className="text-center py-12">
            <div className={`mx-auto h-16 w-16 bg-gradient-to-br ${botConfig.gradient} rounded-full flex items-center justify-center mb-4`}>
              <botConfig.icon className="h-8 w-8 text-white" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              Chat with {botConfig.name}
            </h3>
            <p className="text-gray-500 mb-4">{botConfig.description}</p>
            {voiceRecognition.isSupported && textToSpeech.isSupported && (
              <div className="flex justify-center space-x-2 text-sm text-gray-600">
                <div className="flex items-center space-x-1">
                  <Mic className="h-4 w-4" />
                  <span>Voice input</span>
                </div>
                <span>•</span>
                <div className="flex items-center space-x-1">
                  <Volume2 className="h-4 w-4" />
                  <span>Voice output</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.isOwn ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-xs lg:max-w-md px-4 py-2 rounded-2xl ${
                msg.isOwn
                  ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white"
                  : msg.isError
                  ? "bg-red-100 text-red-800 border border-red-200"
                  : `bg-gradient-to-r ${botConfig.gradient} text-white`
              }`}>
                <div className="flex items-start justify-between">
                  <p className="text-sm flex-1">{msg.content}</p>
                  {!msg.isOwn && !msg.isError && textToSpeech.isSupported && (
                    <button
                      onClick={() => handleSpeakToggle(msg.content)}
                      className="ml-2 p-1 rounded hover:bg-white hover:bg-opacity-20 transition-colors"
                      title="Speak message"
                    >
                      {textToSpeech.isSpeaking ? 
                        <Pause className="h-3 w-3" /> : 
                        <Play className="h-3 w-3" />
                      }
                    </button>
                  )}
                </div>
                <div className={`flex items-center justify-between mt-1 ${
                  msg.isOwn ? "text-blue-100" : msg.isError ? "text-red-600" : "text-white opacity-75"
                }`}>
                  <span className="text-xs">{msg.timestamp}</span>
                  {msg.isAI && (
                    <Bot className="h-3 w-3 ml-2" />
                  )}
                </div>
              </div>
            </div>
          ))
        )}
        
        {isTyping && (
          <div className="flex justify-start">
            <div className={`bg-gradient-to-r ${botConfig.gradient} text-white px-4 py-2 rounded-2xl`}>
              <div className="flex items-center space-x-1">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-white rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
                <span className="text-xs ml-2">AI is thinking...</span>
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div className="p-4 bg-white border-t border-gray-200">
        <form onSubmit={handleSendMessage} className="flex space-x-2">
          <div className="flex-1 relative">
            <input
              type="text"
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder={`Ask ${botConfig.name}...`}
              className="w-full px-4 py-3 pr-12 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              disabled={!isConnected}
            />
            {voiceRecognition.isSupported && (
              <button
                type="button"
                onClick={handleVoiceToggle}
                className={`absolute right-3 top-1/2 transform -translate-y-1/2 p-1 rounded-lg transition-colors ${
                  voiceRecognition.isListening
                    ? 'bg-red-100 text-red-600 animate-pulse'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
                title={voiceRecognition.isListening ? 'Stop listening' : 'Start voice input'}
              >
                {voiceRecognition.isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={!messageInput.trim() || !isConnected}
            className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
        
        {voiceRecognition.isListening && (
          <div className="mt-2 text-center">
            <div className="inline-flex items-center space-x-2 px-3 py-1 bg-red-100 text-red-700 rounded-full text-sm">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
              <span>Listening...</span>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

function App() {
  const [usernameInput, setUsernameInput] = useState("");
  const [username, setUsername] = useState("");
  const [messages, setMessages] = useState({});
  const [messageInput, setMessageInput] = useState("");
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [keyPair, setKeyPair] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [notifications, setNotifications] = useState({});
  const [messageStatus, setMessageStatus] = useState({});
  const [activeTab, setActiveTab] = useState("bots"); // Default to bots tab
  const ws = useRef(null);
  const messagesEndRef = useRef(null);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 5;
  const reconnectTimeout = useRef(null);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, selectedUser]);

  // Clear notifications when user selects a conversation
  useEffect(() => {
    if (selectedUser && !isAIBot(selectedUser)) {
      setNotifications((prev) => ({
        ...prev,
        [selectedUser]: 0,
      }));

      // Send seen receipt for all messages in this conversation
      if (ws.current && ws.current.readyState === WebSocket.OPEN) {
        const conversationMessages = messages[selectedUser] || [];
        conversationMessages.forEach((msg) => {
          if (!msg.isOwn && msg.id) {
            ws.current.send(
              JSON.stringify({
                type: "messageSeen",
                messageId: msg.id,
                to: msg.sender,
                from: username,
              })
            );
          }
        });
      }
    }
  }, [selectedUser, username, messages]);

  // Helper function to check if selected user is an AI bot
  const isAIBot = (userId) => {
    return AI_BOTS.some(bot => bot.id === userId);
  };

  // Get AI bot configuration
  const getAIBot = (botId) => {
    return AI_BOTS.find(bot => bot.id === botId);
  };

  // Connect to WebSocket
  useEffect(() => {
    const connectWebSocket = async () => {
      if (reconnectTimeout.current) {
        clearTimeout(reconnectTimeout.current);
        reconnectTimeout.current = null;
      }

      if (!username || reconnectAttempts.current >= maxReconnectAttempts) {
        return;
      }

      try {
        let currentKeyPair = keyPair;
        if (!currentKeyPair) {
          currentKeyPair = await crypto.subtle.generateKey(
            {
              name: "RSA-OAEP",
              modulusLength: 2048,
              publicExponent: new Uint8Array([1, 0, 1]),
              hash: "SHA-256",
            },
            true,
            ["encrypt", "decrypt"]
          );
          setKeyPair(currentKeyPair);
        }

        const exportedPublicKey = await crypto.subtle.exportKey(
          "jwk",
          currentKeyPair.publicKey
        );

        if (ws.current && ws.current.readyState !== WebSocket.CLOSED) {
          ws.current.close();
        }

        ws.current = new WebSocket("ws://localhost:3000");

        ws.current.onopen = () => {
          console.log("Connected to server");
          setIsConnected(true);
          reconnectAttempts.current = 0;

          if (ws.current && ws.current.readyState === WebSocket.OPEN) {
            ws.current.send(
              JSON.stringify({
                type: "join",
                username,
                publicKey: exportedPublicKey,
              })
            );
          }
        };

        ws.current.onmessage = async (event) => {
          try {
            const data = JSON.parse(event.data);

            if (data.type === "error") {
              console.error("Server error:", data.message);
            } else if (data.type === "users") {
              setOnlineUsers(
                data.users.filter((user) => user.username !== username)
              );
            } else if (data.type === "privateMessage") {
              try {
                const encryptedBuffer = new Uint8Array(
                  atob(data.encryptedMessage)
                    .split("")
                    .map((c) => c.charCodeAt(0))
                );
                const decryptedBuffer = await crypto.subtle.decrypt(
                  { name: "RSA-OAEP" },
                  currentKeyPair.privateKey,
                  encryptedBuffer
                );
                const decryptedMessage = new TextDecoder().decode(
                  decryptedBuffer
                );

                const messageData = {
                  id: data.messageId || Date.now() + Math.random(),
                  content: decryptedMessage,
                  timestamp: data.timestamp,
                  sender: data.from,
                  isOwn: false,
                };

                setMessages((prev) => ({
                  ...prev,
                  [data.from]: [...(prev[data.from] || []), messageData],
                }));

                // Add notification if not currently viewing this conversation
                if (selectedUser !== data.from) {
                  setNotifications((prev) => ({
                    ...prev,
                    [data.from]: (prev[data.from] || 0) + 1,
                  }));
                } else {
                  // If viewing this conversation, immediately send seen receipt
                  if (ws.current && ws.current.readyState === WebSocket.OPEN) {
                    ws.current.send(
                      JSON.stringify({
                        type: "messageSeen",
                        messageId: messageData.id,
                        to: data.from,
                        from: username,
                      })
                    );
                  }
                }

                // Send delivery receipt
                if (ws.current && ws.current.readyState === WebSocket.OPEN) {
                  ws.current.send(
                    JSON.stringify({
                      type: "messageDelivered",
                      messageId: messageData.id,
                      to: data.from,
                      from: username,
                    })
                  );
                }
              } catch (error) {
                console.log("Failed to decrypt message");
              }
            } else if (data.type === "messageDelivered") {
              setMessageStatus((prev) => ({
                ...prev,
                [data.messageId]: { ...prev[data.messageId], delivered: true },
              }));
            } else if (data.type === "messageSeen") {
              setMessageStatus((prev) => ({
                ...prev,
                [data.messageId]: { ...prev[data.messageId], seen: true },
              }));
            }
          } catch (error) {
            console.error("Error processing message:", error);
          }
        };

        ws.current.onerror = (error) => {
          console.error("WebSocket error:", error);
        };

        ws.current.onclose = (event) => {
          console.log(`Disconnected from server (code: ${event.code})`);
          setIsConnected(false);

          if (
            event.code !== 1000 &&
            reconnectAttempts.current < maxReconnectAttempts
          ) {
            reconnectAttempts.current += 1;
            const delay = Math.min(
              1000 * Math.pow(2, reconnectAttempts.current),
              10000
            );

            reconnectTimeout.current = setTimeout(() => {
              connectWebSocket();
            }, delay);
          }
        };
      } catch (error) {
        console.error("Connection setup failed:", error);

        if (reconnectAttempts.current < maxReconnectAttempts) {
          reconnectAttempts.current += 1;
          const delay = Math.min(
            1000 * Math.pow(2, reconnectAttempts.current),
            10000
          );
          reconnectTimeout.current = setTimeout(() => {
            connectWebSocket();
          }, delay);
        }
      }
    };

    if (username) {
      connectWebSocket();
    }

    return () => {
      if (reconnectTimeout.current) {
        clearTimeout(reconnectTimeout.current);
        reconnectTimeout.current = null;
      }
      if (
        ws.current &&
        ws.current.readyState !== WebSocket.CLOSED &&
        ws.current.readyState !== WebSocket.CLOSING
      ) {
        ws.current.close(1000, "Component unmounting");
      }
    };
  }, [username]);

  const handleJoin = (e) => {
    e.preventDefault();
    if (usernameInput.trim()) {
      setUsername(usernameInput.trim());
      reconnectAttempts.current = 0;
      setMessages({});
      setOnlineUsers([]);
      setKeyPair(null);
      setNotifications({});
      setMessageStatus({});
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (
      !messageInput.trim() ||
      !selectedUser ||
      !ws.current ||
      ws.current.readyState !== WebSocket.OPEN ||
      !keyPair ||
      !isConnected
    ) {
      return;
    }

    try {
      const recipient = onlineUsers.find(
        (user) => user.username === selectedUser
      );
      if (!recipient) return;

      const recipientPublicKey = await crypto.subtle.importKey(
        "jwk",
        recipient.publicKey,
        { name: "RSA-OAEP", hash: "SHA-256" },
        true,
        ["encrypt"]
              );
        
              const encoder = new TextEncoder();
              const encryptedBuffer = await crypto.subtle.encrypt(
                { name: "RSA-OAEP" },
                recipientPublicKey,
                encoder.encode(messageInput)
              );
              const encryptedMessage = btoa(
                String.fromCharCode(...new Uint8Array(encryptedBuffer))
              );
        
              const messageId = Date.now() + Math.random();
              const messageData = {
                id: messageId,
                content: messageInput,
                timestamp: new Date().toLocaleTimeString(),
                sender: username,
                isOwn: true,
              };
        
              setMessages((prev) => ({
                ...prev,
                [selectedUser]: [...(prev[selectedUser] || []), messageData],
              }));
        
              setMessageStatus((prev) => ({
                ...prev,
                [messageId]: { sent: true, delivered: false, seen: false },
              }));
        
              ws.current.send(
                JSON.stringify({
                  type: "privateMessage",
                  to: selectedUser,
                  from: username,
                  encryptedMessage,
                  messageId,
                })
              );
        
              setMessageInput("");
            } catch (error) {
              console.error("Failed to send message:", error);
            }
          };
        
          const selectUser = (user) => {
              setSelectedUser(user);
            };
          
            const getMessageStatusIcon = (messageId, isOwn) => {
              if (!isOwn) return null;
          
              const status = messageStatus[messageId];
              if (!status) return <Check className="h-3 w-3 text-gray-400" />;
          
              if (status.seen) {
                return <CheckCheck className="h-3 w-3 text-blue-400" />;
              } else if (status.delivered) {
                return <CheckCheck className="h-3 w-3 text-gray-400" />;
              } else if (status.sent) {
                return <Check className="h-3 w-3 text-gray-400" />;
              }
          
              return <Check className="h-3 w-3 text-gray-400" />;
            };
          
            const filteredUsers = onlineUsers.filter((user) =>
              user.username.toLowerCase().includes(searchTerm.toLowerCase())
            );
          
            const filteredBots = AI_BOTS.filter((bot) =>
              bot.name.toLowerCase().includes(searchTerm.toLowerCase())
            );
          
            const currentMessages = selectedUser ? messages[selectedUser] || [] : [];
          
            // Render AI Bot Item
            const renderBotItem = (bot) => (
              <button
                key={bot.id}
                onClick={() => selectUser(bot.id)}
                className={`w-full p-3 rounded-lg text-left transition-all hover:bg-gray-50 ${
                  selectedUser === bot.id ? "bg-blue-50 border border-blue-200" : ""
                }`}
              >
                <div className="flex items-center space-x-3">
                  <div className={`h-10 w-10 bg-gradient-to-br ${bot.gradient} rounded-full flex items-center justify-center`}>
                    <bot.icon className="h-5 w-5 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <p className="font-medium text-gray-900 truncate">{bot.name}</p>
                      <Bot className="h-3 w-3 text-gray-400" />
                    </div>
                    <p className="text-xs text-gray-500 truncate">{bot.description}</p>
                  </div>
                </div>
              </button>
            );
          
            // Render User Item
            const renderUserItem = (user) => (
              <button
                key={user.username}
                onClick={() => selectUser(user.username)}
                className={`w-full p-3 rounded-lg text-left transition-all hover:bg-gray-50 ${
                  selectedUser === user.username ? "bg-blue-50 border border-blue-200" : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="h-10 w-10 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-full flex items-center justify-center">
                      <span className="text-white font-medium text-sm">
                        {user.username.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{user.username}</p>
                      <div className="flex items-center space-x-1">
                        <div className="h-2 w-2 bg-green-400 rounded-full" />
                        <span className="text-xs text-green-600">Online</span>
                      </div>
                    </div>
                  </div>
                  {notifications[user.username] > 0 && (
                    <div className="h-5 w-5 bg-red-500 rounded-full flex items-center justify-center animate-pulse">
                      <span className="text-xs text-white font-medium">
                        {notifications[user.username]}
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          
            if (!username) {
              return (
                <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex items-center justify-center p-4">
                  <div className="w-full max-w-md">
                    <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden">
                      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-8 text-center">
                        <Shield className="mx-auto h-12 w-12 text-white mb-4" />
                        <h1 className="text-2xl font-bold text-white mb-2">SecureChat</h1>
                        <p className="text-blue-100 text-sm">
                          End-to-end encrypted messaging with AI assistants
                        </p>
                      </div>
          
                      <div className="p-8 space-y-6">
                        <div className="space-y-2">
                          <label
                            htmlFor="username"
                            className="text-sm font-medium text-gray-700"
                          >
                            Choose your username
                          </label>
                          <input
                            id="username"
                            type="text"
                            value={usernameInput}
                            onChange={(e) => setUsernameInput(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && handleJoin(e)}
                            placeholder="Enter username..."
                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                          />
                        </div>
          
                        <button
                          onClick={handleJoin}
                          disabled={!usernameInput.trim()}
                          className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-3 rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                        >
                          Join SecureChat
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            }
          
            return (
              <div className="h-screen bg-gray-50 flex overflow-hidden">
                {/* Sidebar */}
                <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
                  {/* Header */}
                  <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-blue-600 to-indigo-600">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="h-10 w-10 bg-white rounded-full flex items-center justify-center">
                          <User className="h-5 w-5 text-blue-600" />
                        </div>
                        <div>
                          <h2 className="font-semibold text-white">{username}</h2>
                          <div className="flex items-center space-x-1">
                            <div
                              className={`h-2 w-2 rounded-full ${
                                isConnected ? "bg-green-400" : "bg-red-400"
                              }`}
                            />
                            <span className="text-xs text-blue-100">
                              {isConnected ? "Online" : "Offline"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
          
                  {/* Tab Navigation */}
                  <div className="flex border-b border-gray-200">
                    <button
                      onClick={() => setActiveTab("bots")}
                      className={`flex-1 py-3 text-sm font-medium transition-colors ${
                        activeTab === "bots"
                          ? "text-blue-600 border-b-2 border-blue-600 bg-blue-50"
                          : "text-gray-500 hover:text-gray-700"
                      }`}
                    >
                      <div className="flex items-center justify-center space-x-2">
                        <Bot className="h-4 w-4" />
                        <span>AI Assistants</span>
                      </div>
                    </button>
                    <button
                      onClick={() => setActiveTab("users")}
                      className={`flex-1 py-3 text-sm font-medium transition-colors ${
                        activeTab === "users"
                          ? "text-blue-600 border-b-2 border-blue-600 bg-blue-50"
                          : "text-gray-500 hover:text-gray-700"
                      }`}
                    >
                      <div className="flex items-center justify-center space-x-2">
                        <Users className="h-4 w-4" />
                        <span>Users</span>
                      </div>
                    </button>
                  </div>
          
                  {/* Search */}
                  <div className="p-4 border-b border-gray-200">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <input
                        type="text"
                        placeholder={`Search ${activeTab === "bots" ? "AI assistants" : "users"}...`}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
          
                  {/* Content List */}
                  <div className="flex-1 overflow-y-auto">
                    <div className="p-2">
                      {activeTab === "bots" ? (
                        <>
                          <div className="flex items-center justify-between px-3 py-2 mb-2">
                            <span className="text-sm font-medium text-gray-600">
                              AI Assistants
                            </span>
                            <span className="text-xs bg-purple-100 text-purple-600 px-2 py-1 rounded-full">
                              {filteredBots.length}
                            </span>
                          </div>
                          <div className="space-y-1">
                            {filteredBots.map(renderBotItem)}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-between px-3 py-2 mb-2">
                            <span className="text-sm font-medium text-gray-600">
                              Online Users
                            </span>
                            <span className="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded-full">
                              {filteredUsers.length}
                            </span>
                          </div>
                          {filteredUsers.length === 0 ? (
                            <div className="text-center py-8 text-gray-500">
                              <Users className="mx-auto h-8 w-8 mb-2 opacity-50" />
                              <p className="text-sm">No users online</p>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              {filteredUsers.map(renderUserItem)}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
          
                {/* Chat Area */}
                <div className="flex-1 flex flex-col">
                  {isAIBot(selectedUser) ? (
                    <AIBotChat
                      botId={selectedUser}
                      botConfig={getAIBot(selectedUser)}
                      username={username}
                      ws={ws.current}
                      isConnected={isConnected}
                    />
                  ) : selectedUser ? (
                    <>
                      {/* Chat Header */}
                      <div className="p-4 border-b border-gray-200 bg-white">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="h-10 w-10 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-full flex items-center justify-center">
                              <span className="text-white font-medium">
                                {selectedUser.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <div>
                              <h3 className="font-semibold text-gray-900">
                                {selectedUser}
                              </h3>
                              <div className="flex items-center space-x-1">
                                <Shield className="h-3 w-3 text-green-500" />
                                <span className="text-xs text-green-600">
                                  End-to-end encrypted
                                </span>
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={() => setSelectedUser(null)}
                            className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
                          >
                            <X className="h-5 w-5 text-gray-500" />
                          </button>
                        </div>
                      </div>
          
                      {/* Messages */}
                      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
                        {currentMessages.length === 0 ? (
                          <div className="text-center py-12">
                            <MessageCircle className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                            <p className="text-gray-500">
                              Start a conversation with {selectedUser}
                            </p>
                            <p className="text-xs text-gray-400 mt-1">
                              Messages are end-to-end encrypted
                            </p>
                          </div>
                        ) : (
                          currentMessages.map((msg) => (
                            <div
                              key={msg.id}
                              className={`flex ${
                                msg.isOwn ? "justify-end" : "justify-start"
                              }`}
                            >
                              <div
                                className={`max-w-xs lg:max-w-md px-4 py-2 rounded-2xl ${
                                  msg.isOwn
                                    ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white"
                                    : "bg-white text-gray-900 border border-gray-200"
                                }`}
                              >
                                <p className="text-sm">{msg.content}</p>
                                <div
                                  className={`flex items-center justify-between mt-1 ${
                                    msg.isOwn ? "text-blue-100" : "text-gray-500"
                                  }`}
                                >
                                  <span className="text-xs">{msg.timestamp}</span>
                                  {msg.isOwn && (
                                    <div className="ml-2">
                                      {getMessageStatusIcon(msg.id, msg.isOwn)}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                        <div ref={messagesEndRef} />
                      </div>
          
                      {/* Message Input */}
                      <div className="p-4 bg-white border-t border-gray-200">
                        <div className="flex space-x-2">
                          <input
                            type="text"
                            value={messageInput}
                            onChange={(e) => setMessageInput(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && handleSendMessage(e)}
                            placeholder={`Message ${selectedUser}...`}
                            className="flex-1 px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            disabled={!isConnected}
                          />
                          <button
                            onClick={handleSendMessage}
                            disabled={!messageInput.trim() || !isConnected}
                            className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Send className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="flex-1 flex items-center justify-center bg-gray-50">
                      <div className="text-center">
                        <MessageCircle className="mx-auto h-16 w-16 text-gray-400 mb-4" />
                        <h3 className="text-xl font-semibold text-gray-900 mb-2">
                          Select a conversation
                        </h3>
                        <p className="text-gray-500 mb-4">
                          Choose a user or AI assistant to start messaging
                        </p>
                        <div className="flex justify-center space-x-4">
                          <button
                            onClick={() => setActiveTab("bots")}
                            className="flex items-center space-x-2 px-4 py-2 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 transition-colors"
                          >
                            <Bot className="h-4 w-4" />
                            <span>Try AI Assistants</span>
                          </button>
                          <button
                            onClick={() => setActiveTab("users")}
                            className="flex items-center space-x-2 px-4 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                          >
                            <Users className="h-4 w-4" />
                            <span>Chat with Users</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          }
          
          export default App;