"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import type Peer from "peerjs";

function ConsultationRoomContent() {
  const params = useParams();
  const roomId = String(params.roomId || "demo-room");

  const [role, setRole] = useState<"patient" | "doctor">("patient");
  const [status, setStatus] = useState("Initializing camera & WebRTC...");
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerRef = useRef<Peer | null>(null);

  useEffect(() => {
    let destroyed = false;

    async function startCall() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        if (destroyed) return;

        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }

        const { default: PeerJS } = await import("peerjs");

        const myPeerId =
          role === "doctor"
            ? `synapse-doc-${roomId}`
            : `synapse-pat-${roomId}-${Date.now()}`;
        const targetDoctorId = `synapse-doc-${roomId}`;

        const peer = new PeerJS(myPeerId);
        peerRef.current = peer;

        peer.on("open", () => {
          if (role === "doctor") {
            setStatus("Ready — Waiting for patient to join the video room...");
          } else {
            setStatus("Connecting to doctor...");
            const call = peer.call(targetDoctorId, stream);
            call?.on("stream", (remoteStream) => {
              setStatus("Connected (Live WebRTC Session)");
              if (remoteVideoRef.current) {
                remoteVideoRef.current.srcObject = remoteStream;
              }
            });
          }
        });

        peer.on("call", (incomingCall) => {
          setStatus("Connected (Live WebRTC Session)");
          incomingCall.answer(stream);
          incomingCall.on("stream", (remoteStream) => {
            if (remoteVideoRef.current) {
              remoteVideoRef.current.srcObject = remoteStream;
            }
          });
        });

        peer.on("error", (err) => {
          if (err.type === "peer-unavailable") {
            setStatus("Waiting for Doctor to join this room URL in another tab...");
          } else {
            setStatus(`WebRTC status: ${err.type}`);
          }
        });
      } catch {
        setStatus("Camera/Mic permission denied. Please allow browser access.");
      }
    }

    startCall();

    return () => {
      destroyed = true;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      peerRef.current?.destroy();
    };
  }, [role, roomId]);

  const toggleMic = () => {
    localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !micOn));
    setMicOn(!micOn);
  };

  const toggleCam = () => {
    localStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = !camOn));
    setCamOn(!camOn);
  };

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6 flex flex-col justify-between">
      <header className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <span className="text-xs uppercase tracking-wider text-teal-400 font-semibold">
            Synapse Health Teleconsultation
          </span>
          <h1 className="text-xl font-bold">Room ID: {roomId}</h1>
          <p className="text-sm text-slate-400">{status}</p>
        </div>

        <div className="flex items-center gap-2 bg-slate-900 p-1.5 rounded-xl border border-slate-800">
          <button
            onClick={() => setRole("patient")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              role === "patient" ? "bg-teal-600 text-white" : "text-slate-400"
            }`}
          >
            Join as Patient
          </button>
          <button
            onClick={() => setRole("doctor")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              role === "doctor" ? "bg-teal-600 text-white" : "text-slate-400"
            }`}
          >
            Join as Doctor
          </button>
        </div>
      </header>

      <section className="max-w-6xl w-full mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 my-6">
        <div className="relative bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 aspect-video">
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className="w-full h-full object-cover"
          />
          <span className="absolute bottom-3 left-3 bg-black/60 px-3 py-1 rounded-lg text-xs">
            You ({role === "doctor" ? "Doctor" : "Patient"})
          </span>
        </div>

        <div className="relative bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 aspect-video flex items-center justify-center">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
          />
          <span className="absolute bottom-3 left-3 bg-black/60 px-3 py-1 rounded-lg text-xs">
            Remote Participant
          </span>
        </div>
      </section>

      <footer className="max-w-6xl w-full mx-auto flex justify-center gap-4 pb-4">
        <button
          onClick={toggleMic}
          className={`px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
            micOn ? "bg-slate-800 hover:bg-slate-700" : "bg-red-600"
          }`}
        >
          {micOn ? "Mute Mic" : "Unmute Mic"}
        </button>
        <button
          onClick={toggleCam}
          className={`px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
            camOn ? "bg-slate-800 hover:bg-slate-700" : "bg-red-600"
          }`}
        >
          {camOn ? "Turn Off Camera" : "Turn On Camera"}
        </button>
        <a
          href="/"
          className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-red-600 hover:bg-red-700"
        >
          End Call
        </a>
      </footer>
    </main>
  );
}

export default function ConsultationRoom() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950 text-white p-6">Loading consultation room...</div>}>
      <ConsultationRoomContent />
    </Suspense>
  );
}