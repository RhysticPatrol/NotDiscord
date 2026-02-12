import { useState, useEffect, useRef } from 'react'
import { Monitor, Mic, MessageSquare, Send, Phone, PhoneOff } from 'lucide-react'
import { useSocket } from './hooks/useSocket'
import { useWebRTC } from './hooks/useWebRTC'

const AudioPlayer = ({ stream }) => {
  const audioRef = useRef(null);
  useEffect(() => {
    if (audioRef.current && stream) {
      audioRef.current.srcObject = stream;
    }
  }, [stream]);
  return <audio ref={audioRef} autoPlay />;
};

const VideoPlayer = ({ stream }) => {
  const videoRef = useRef(null);
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);
  return (
    <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
        <video ref={videoRef} autoPlay className="w-full h-full object-contain" />
    </div>
  );
};

function App() {
  const { socket, messages, sendMessage } = useSocket();
  const [inputText, setInputText] = useState('');
  const [userId] = useState(`User-${Math.floor(Math.random() * 1000)}`);
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(false);
  
  const { streams, screenStreams, myPeerId, startScreenShare, stopScreenShare } = useWebRTC(socket, userId, isVoiceEnabled);
  const [isSharingScreen, setIsSharingScreen] = useState(false);

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = () => {
    if (inputText.trim()) {
      sendMessage(inputText, userId);
      setInputText('');
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleSend();
    }
  };

  const toggleVoice = () => {
    setIsVoiceEnabled(!isVoiceEnabled);
  };
  
  const toggleScreenShare = () => {
      if (isSharingScreen) {
          stopScreenShare();
      } else {
          startScreenShare();
      }
      setIsSharingScreen(!isSharingScreen);
  };

  return (
    <div className="flex h-screen bg-gray-900 text-white font-sans overflow-hidden">
      {/* Sidebar */}
      <div className="w-20 bg-gray-800 flex flex-col items-center py-4 space-y-4">
        <div className="p-3 bg-indigo-600 rounded-xl shadow-lg cursor-pointer hover:bg-indigo-500 transition">
          <MessageSquare size={24} />
        </div>
        <div 
            onClick={toggleVoice}
            className={`p-3 rounded-xl cursor-pointer transition ${isVoiceEnabled ? 'bg-green-600 hover:bg-green-500' : 'bg-gray-700 hover:bg-gray-600'}`}
            title="Toggle Voice"
        >
          {isVoiceEnabled ? <PhoneOff size={24} /> : <Phone size={24} />}
        </div>
        <div 
            onClick={toggleScreenShare}
             className={`p-3 rounded-xl cursor-pointer transition ${isSharingScreen ? 'bg-red-600 hover:bg-red-500' : 'bg-gray-700 hover:bg-gray-600'}`}
             title="Share Screen"
        >
          <Monitor size={24} />
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
          {/* Header */}
          <header className="h-16 bg-gray-800 border-b border-gray-700 flex items-center px-6 shadow-sm">
            <h1 className="text-xl font-bold text-gray-100">General Voice</h1>
            <div className="ml-auto flex items-center space-x-2">
                <span className={`w-3 h-3 rounded-full animate-pulse ${isVoiceEnabled ? 'bg-green-500' : 'bg-gray-500'}`}></span>
                <span className="text-sm text-gray-400">
                    {isVoiceEnabled ? 'Voice Connected' : 'Voice Disconnected'} ({userId})
                </span>
            </div>
          </header>
          
          {/* Screen Share Area (if any streams) */}
          {Object.keys(screenStreams).length > 0 && (
              <div className="h-64 bg-gray-900 border-b border-gray-700 p-4 grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto">
                   {Object.entries(screenStreams).map(([peerId, stream]) => (
                      <div key={peerId} className="flex flex-col">
                          <VideoPlayer stream={stream} />
                          <span className="text-xs text-gray-400 mt-1">Screen: {peerId}</span>
                      </div>
                  ))}
              </div>
          )}

          {/* Chat Area */}
          <div className="flex-1 p-6 overflow-y-auto bg-gray-900 flex flex-col space-y-4">
            {messages.map((msg, index) => (
               <div key={index} className={`max-w-md p-3 rounded-lg ${msg.user === userId ? 'self-end bg-indigo-600 rounded-tr-none' : 'self-start bg-gray-800 rounded-tl-none'}`}>
                  <p className="text-xs text-gray-400 mb-1">{msg.user}</p>
                  <p className="text-sm text-white">{msg.text}</p>
               </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
          
           {/* Message Input */}
           <div className="h-20 bg-gray-800 px-6 flex items-center gap-2">
              <input 
                type="text" 
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a message..." 
                className="flex-1 bg-gray-700 text-white px-4 py-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
              />
              <button 
                onClick={handleSend}
                className="p-3 bg-indigo-600 rounded-lg hover:bg-indigo-500 transition"
              >
                <Send size={20} />
              </button>
           </div>
      </div>
      
      {/* User List/Voice Panel */}
      <div className="w-64 bg-gray-800 border-l border-gray-700 p-4">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">Users</h2>
          <div className="space-y-2">
              <div className="flex items-center space-x-3 p-2 hover:bg-gray-700 rounded cursor-pointer">
                  <div className="w-8 h-8 bg-indigo-500 rounded-full flex items-center justify-center font-bold">U</div>
                  <span className="text-sm font-medium">{userId} (You)</span>
              </div>
              
              {/* Audio Players for remote streams */}
              {Object.entries(streams).map(([peerId, stream]) => (
                  <AudioPlayer key={peerId} stream={stream} />
              ))}
              
              {/* Visual list of connected peers (simplified, based on streams) */}
               {Object.keys(streams).map((peerId) => (
                  <div key={peerId} className="flex items-center space-x-3 p-2 hover:bg-gray-700 rounded cursor-pointer">
                      <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center font-bold">P</div>
                      <span className="text-sm font-medium">Peer {peerId.substr(0,4)}</span>
                  </div>
              ))}
          </div>
      </div>
    </div>
  )
}

export default App
