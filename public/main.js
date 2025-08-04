const socket = io();
let localStream;
let peerConnection;
let roomId = '';

const localVideo = document.getElementById('localVideo');
const remoteVideo = document.getElementById('remoteVideo');
const joinBtn = document.getElementById('joinBtn');
const roomInput = document.getElementById('roomInput');

const micBtn = document.getElementById('micBtn');
const camBtn = document.getElementById('camBtn');
const endBtn = document.getElementById('endBtn');

const videosDiv = document.getElementById('videos');
const controlsDiv = document.getElementById('controls');

let micOn = true;
let camOn = true;

                                                // Configuring STUN and TURN servers//
const config = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    {
      urls: 'turn:your-turn-server-ip:3478',
      username: 'your-turn-username',
      credential: 'your-turn-password'
    }
  ]
};

                                                   // Auto-join if URL contains /roomId//
window.addEventListener('DOMContentLoaded', async () => {
  const path = window.location.pathname;
  roomId = path.split('/')[1];
  if (roomId) {
    roomInput.value = roomId;
    await startLocalStream();
    socket.emit('join-room', roomId);
    videosDiv.style.display = 'flex';
    controlsDiv.style.display = 'flex';
  }
});

                                                         // Join button //
joinBtn.onclick = () => {
  const input = roomInput.value.trim();
  if (!input) return alert('Please enter a room ID');
  window.location.href = `/${input}`;

};

                                                             // Start camera and mic  //
async function startLocalStream() {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 15 }
      },
      audio: true
    });
    localVideo.srcObject = localStream;
  } catch (err) {
    console.error('Could not access camera/mic', err);
    alert('Please allow camera and microphone access');
  }
}

                                                                     // Peer-to-peer connection setup //
socket.on('user-joined', async (otherUserId) => {
  createPeerConnection();
  localStream.getTracks().forEach(track => {
    peerConnection.addTrack(track, localStream);
  });
  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);
  socket.emit('offer', { offer, to: otherUserId });
});

socket.on('offer', async ({ offer }) => {
  createPeerConnection();
  localStream.getTracks().forEach(track => {
    peerConnection.addTrack(track, localStream);
  });
  await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
  const answer = await peerConnection.createAnswer();
  await peerConnection.setLocalDescription(answer);
  socket.emit('answer', { answer });
});

socket.on('answer', async ({ answer }) => {
  await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
});

socket.on('ice-candidate', async ({ candidate }) => {
  try {
    await peerConnection.addIceCandidate(candidate);
  } catch (e) {
    console.error('Error adding ICE candidate', e);
  }
});

                                                          // Create peer connection //
function createPeerConnection() {
  peerConnection = new RTCPeerConnection(config);
  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit('ice-candidate', { candidate: event.candidate });
    }
  };
  peerConnection.ontrack = (event) => {
    remoteVideo.srcObject = event.streams[0];
  };
}

                                                                  //  Mic toggle  //
micBtn.onclick = () => {
  micOn = !micOn;
  localStream.getAudioTracks().forEach(track => track.enabled = micOn);
  micBtn.innerHTML = micOn
    ? '<i class="fa-solid fa-microphone"></i>'
    : '<i class="fa-solid fa-microphone-slash"></i>';
};

                                                                         //Camera toggle //
camBtn.onclick = () => {
  camOn = !camOn;
  localStream.getVideoTracks().forEach(track => track.enabled = camOn);
  camBtn.innerHTML = camOn
    ? '<i class="fa-solid fa-video"></i>'
    : '<i class="fa-solid fa-video-slash"></i>';
};

                                                                        //  End call //
endBtn.onclick = () => {
  localStream.getTracks().forEach(track => track.stop());
  if (peerConnection) peerConnection.close();
  localVideo.srcObject = null;
  remoteVideo.srcObject = null;
  alert('Call ended.');
  location.href = '/';
};              