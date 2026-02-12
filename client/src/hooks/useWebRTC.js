import { useEffect, useState, useRef } from 'react';
import Peer from 'peerjs';

export const useWebRTC = (socket, userId, enabled) => {
  const [peer, setPeer] = useState(null);
  const [myPeerId, setMyPeerId] = useState(null);
  const [streams, setStreams] = useState({});
  const [screenStreams, setScreenStreams] = useState({});
  const peersRef = useRef({}); 
  const localStreamRef = useRef(null);
  const localScreenStreamRef = useRef(null);
  const screenCallsRef = useRef({}); // Track screen share calls we made

  useEffect(() => {
    if (!socket || !userId || !enabled) return;

    // Initialize Peer
    const myPeer = new Peer(undefined, {
      host: window.location.hostname,
      port: 5000,
      path: '/peerjs'
    });

    setPeer(myPeer);

    navigator.mediaDevices.getUserMedia({ video: false, audio: true })
      .then((stream) => {
         localStreamRef.current = stream;

         myPeer.on('open', (id) => {
            console.log('My Peer ID:', id);
            setMyPeerId(id);
            socket.emit('join-room', userId, id);
         });

         myPeer.on('call', (call) => {
            // Check if it's a screen share call
            if (call.metadata && call.metadata.type === 'screen') {
                call.answer(); // Answer without stream (receive only)
                call.on('stream', (userVideoStream) => {
                    setScreenStreams(prev => ({ ...prev, [call.peer]: userVideoStream }));
                });
                call.on('close', () => {
                    setScreenStreams(prev => {
                        const newStreams = { ...prev };
                        delete newStreams[call.peer];
                        return newStreams;
                    });
                });
                return;
            }

            // Normal audio call
            call.answer(stream);
            call.on('stream', (userVideoStream) => {
                setStreams(prev => ({ ...prev, [call.peer]: userVideoStream }));
            });
            call.on('close', () => {
                 setStreams(prev => {
                    const newStreams = { ...prev };
                    delete newStreams[call.peer];
                    return newStreams;
                 });
            });
             peersRef.current[call.peer] = call;
         });

         socket.on('user-connected', ({ userId: remoteUserId, peerId: remotePeerId }) => {
            connectToNewUser(remotePeerId, myPeer, stream);
         });
      })
      .catch(err => console.error('Failed to get local stream', err));

     socket.on('user-disconnected', (remotePeerId) => {
       if (peersRef.current[remotePeerId]) {
           peersRef.current[remotePeerId].close();
           delete peersRef.current[remotePeerId];
       }
       setStreams(prev => {
            const newStreams = { ...prev };
            delete newStreams[remotePeerId];
            return newStreams;
       });
       // Also remove screen stream if any
        setScreenStreams(prev => {
            const newStreams = { ...prev };
            delete newStreams[remotePeerId];
            return newStreams;
        });
    });

    return () => {
        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach(track => track.stop());
        }
        if (localScreenStreamRef.current) {
             localScreenStreamRef.current.getTracks().forEach(track => track.stop());
        }
        myPeer.destroy();
        socket.off('user-connected');
        socket.off('user-disconnected');
        setStreams({});
        setScreenStreams({});
        setMyPeerId(null);
    };
  }, [socket, userId, enabled]);


  const connectToNewUser = (remotePeerId, myPeer, stream) => {
      const call = myPeer.call(remotePeerId, stream);
      
      call.on('stream', (userVideoStream) => {
           setStreams(prev => ({ ...prev, [remotePeerId]: userVideoStream }));
      });
      
      call.on('close', () => {
           setStreams(prev => {
              const newStreams = { ...prev };
              delete newStreams[remotePeerId];
              return newStreams;
           });
      });

      peersRef.current[remotePeerId] = call;
      
      // If we are sharing screen, call them with screen stream too
      if (localScreenStreamRef.current) {
          const screenCall = myPeer.call(remotePeerId, localScreenStreamRef.current, { metadata: { type: 'screen' } });
          screenCallsRef.current[remotePeerId] = screenCall;
      }
  };

  const startScreenShare = () => {
      if (!peer) return;
      navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
        .then((stream) => {
            localScreenStreamRef.current = stream;
            
            // Call all existing peers
            Object.keys(peersRef.current).forEach(peerId => {
                const call = peer.call(peerId, stream, { metadata: { type: 'screen' } });
                screenCallsRef.current[peerId] = call;
            });

            // Handle stream stop (user clicks "Stop Sharing" in browser UI)
            stream.getVideoTracks()[0].onended = () => {
                stopScreenShare();
            };
        })
        .catch(err => console.error("Failed to share screen", err));
  };

  const stopScreenShare = () => {
      if (localScreenStreamRef.current) {
          localScreenStreamRef.current.getTracks().forEach(track => track.stop());
          localScreenStreamRef.current = null;
      }
      // Close all screen calls
      Object.keys(screenCallsRef.current).forEach(peerId => {
          screenCallsRef.current[peerId].close();
      });
      screenCallsRef.current = {};
  };

  return { streams, screenStreams, myPeerId, startScreenShare, stopScreenShare };
};

