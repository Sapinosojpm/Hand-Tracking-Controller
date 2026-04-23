import React, { useRef, useEffect, useState, useCallback } from 'react';
import Webcam from 'react-webcam';
import { Hands } from '@mediapipe/hands';
import * as drawingUtils from '@mediapipe/drawing_utils';
import { GestureEngine } from './services/gestureEngine';
import { VoiceEngine } from './services/voiceEngine';
import ControlPanel from './components/ControlPanel';
import CalibrationWizard from './components/CalibrationWizard';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, Power, VideoOff, Hand, MessageSquare, Terminal } from 'lucide-react';

const App = () => {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);
  const gestureEngineRef = useRef(null);
  const voiceEngineRef = useRef(null);
  const requestRef = useRef(null);
  const lastFpsTimestampRef = useRef(performance.now());

  const [mode, setMode] = useState('mouse');
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [sensitivity, setSensitivity] = useState(0.15);
  const [scrollSpeed, setScrollSpeed] = useState(5);
  const [isActive, setIsActive] = useState(false);
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [currentLandmarks, setCurrentLandmarks] = useState(null);
  const [activationProgress, setActivationProgress] = useState(0);
  const [deactivationProgress, setDeactivationProgress] = useState(0);
  const [fps, setFps] = useState(0);
  const [fingerCount, setFingerCount] = useState(0);
  const [actions, setActions] = useState([]);
  const [toasts, setToasts] = useState([]);

  // Initialize Engines
  useEffect(() => {
    gestureEngineRef.current = new GestureEngine({
      smoothingFactor: sensitivity,
    });

    gestureEngineRef.current.onAction = (channel, data) => {
      if (channel === 'toggle-tracking') return;
      
      if (window.electron && window.electron.send) {
        window.electron.send(channel, data);
      }

      if (gestureEngineRef.current) {
        const latestActions = [...gestureEngineRef.current.state.recentActions];
        setActions(latestActions);
        
        const lastAction = latestActions[0];
        if (lastAction && !['mouse-move', 'Left Click', 'Right Click'].includes(lastAction.label)) {
          setToasts(currentToasts => {
            const isDuplicate = currentToasts.some(t => t.label === lastAction.label);
            if (isDuplicate) return currentToasts;
            const newToast = { id: Date.now(), label: lastAction.label };
            setTimeout(() => {
              setToasts(prev => prev.filter(t => t.id !== newToast.id));
            }, 3000);
            return [...currentToasts, newToast].slice(-3);
          });
        }
      }
    };

    voiceEngineRef.current = new VoiceEngine();
    voiceEngineRef.current.onCommand = (channel, data) => {
      if (window.electron && window.electron.send) {
        window.electron.send(channel, data);
      }
    };

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  useEffect(() => {
    if (gestureEngineRef.current) {
      gestureEngineRef.current.config.smoothingFactor = sensitivity;
    }
  }, [sensitivity]);

  useEffect(() => {
    if (voiceEnabled) voiceEngineRef.current.start();
    else voiceEngineRef.current.stop();
  }, [voiceEnabled]);

  const onResults = useCallback((results) => {
    const now = performance.now();
    const delta = now - lastFpsTimestampRef.current;
    if (delta > 0) setFps(Math.round(1000 / delta));
    lastFpsTimestampRef.current = now;

    if (!canvasRef.current) return;
    const canvasCtx = canvasRef.current.getContext('2d');
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      setCurrentLandmarks(results.multiHandLandmarks);
      
      if (!isCalibrating) {
        const state = gestureEngineRef.current.process(results.multiHandLandmarks);
        if (state) {
          setMode(state.mode);
          setActivationProgress(state.activationProgress || 0);
          setDeactivationProgress(state.deactivationProgress || 0);
          setFingerCount(state.fingerCount || 0);
          
          if (state.isActive !== undefined && state.isActive !== isActive) {
            setIsActive(state.isActive);
          }

          if (isActive && window.electron && window.electron.send) {
            window.electron.send('hud-state-update', { mode: state.mode });
          }
        }
      }

      const isPinching = gestureEngineRef.current.state.isPinching;
      for (const landmarks of results.multiHandLandmarks) {
        drawingUtils.drawConnectors(canvasCtx, landmarks, Hands.HAND_CONNECTIONS, {
          color: isPinching ? '#10b981' : '#6366f1',
          lineWidth: 2
        });
        drawingUtils.drawLandmarks(canvasCtx, landmarks, {
          color: isPinching ? '#34d399' : '#a855f7',
          lineWidth: 1,
          radius: 3
        });
      }
    } else {
      setCurrentLandmarks(null);
      setActivationProgress(0);
      setDeactivationProgress(0);
    }
    canvasCtx.restore();
  }, [isActive, isCalibrating]);

  useEffect(() => {
    const hands = new Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });

    hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    hands.onResults(onResults);

    const captureFrame = async () => {
      if (webcamRef.current?.video?.readyState === 4) {
        try { await hands.send({ image: webcamRef.current.video }); }
        catch (err) { console.error("MediaPipe Error:", err); }
      }
      requestRef.current = requestAnimationFrame(captureFrame);
    };

    captureFrame();
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      hands.close();
    };
  }, [onResults]);

  return (
    <div className="flex h-screen w-screen p-8 bg-slate-950 overflow-hidden font-sans text-white relative">
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-indigo-600/10 blur-[120px] rounded-full" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-purple-600/10 blur-[120px] rounded-full" />
      </div>

      <div className="relative z-10 w-full h-full flex gap-8 items-start justify-center">
        <div className="flex-1 flex flex-col gap-4 h-full">
          <div className="glass-panel rounded-3xl overflow-hidden relative aspect-video flex items-center justify-center bg-black/40">
            <Webcam ref={webcamRef} mirrored className="absolute inset-0 w-full h-full object-cover opacity-50" />
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none -scale-x-100 object-cover" width={1280} height={720} />

            {(activationProgress > 0 || deactivationProgress > 0) && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/20 backdrop-blur-[1px]">
                <div className="flex flex-col items-center gap-4">
                  <div className="relative w-32 h-32">
                    <svg className="w-full h-full -rotate-90">
                      <circle cx="64" cy="64" r="58" className="stroke-white/10 fill-none" strokeWidth="6" />
                      <motion.circle
                        cx="64" cy="64" r="58"
                        className={deactivationProgress > 0 ? "stroke-rose-500 fill-none" : "stroke-indigo-500 fill-none"}
                        strokeWidth="6"
                        strokeDasharray="364.5"
                        animate={{ strokeDashoffset: 364.5 * (1 - (activationProgress || deactivationProgress)) }}
                        transition={{ type: 'spring', bounce: 0 }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-4xl font-black text-white">
                        {deactivationProgress > 0 ? Math.ceil(deactivationProgress * 2) : Math.ceil(activationProgress * 5)}
                      </span>
                    </div>
                  </div>
                  <span className={`text-sm font-bold text-white uppercase tracking-widest px-6 py-2 rounded-full backdrop-blur-md border shadow-2xl ${
                    deactivationProgress > 0 ? 'bg-rose-500/80 border-rose-400' : 'bg-indigo-500/80 border-indigo-400'
                  }`}>
                    {deactivationProgress > 0 ? 'Closing Control...' : 'Activating Control...'}
                  </span>
                </div>
              </div>
            )}

            {!isActive && activationProgress === 0 && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px]">
                <div className="flex flex-col items-center gap-4 text-center p-8">
                  <div className="w-16 h-16 rounded-full bg-slate-800/80 border border-white/10 flex items-center justify-center animate-pulse">
                    <Hand className="w-8 h-8 text-slate-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold">Standby Mode</h3>
                    <p className="text-sm text-slate-400">Raise <span className="text-indigo-400 font-bold">10 fingers</span> count 1-5 to Start</p>
                    <p className="text-[10px] text-slate-500 mt-2">✌️ V-Shape or 🤘 Rock-on count 1-2 to Stop</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-6">
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Engine Status</span>
                <span className="text-sm font-medium flex items-center gap-2">
                  <Activity size={14} className={isActive ? "text-green-400" : "text-slate-600"} />
                  {isActive ? 'Tracking Active' : 'Suspended'}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Fingers</span>
                <span className="text-sm font-medium flex items-center gap-1.5">
                  <Hand size={14} className="text-yellow-500" />
                  {isActive ? fingerCount : '--'}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">FPS</span>
                <span className="text-sm font-medium">{fps}</span>
              </div>
            </div>
            <button 
              onClick={() => {
                if (gestureEngineRef.current) {
                  gestureEngineRef.current.state.isActive = !isActive;
                  setIsActive(!isActive);
                }
              }}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-2xl font-bold transition-all duration-300 ${
                isActive ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20' : 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/30'
              }`}
            >
              <Power size={16} />
              {isActive ? 'Stop Engine' : 'Start Engine'}
            </button>
          </div>
        </div>

        <div className="w-[380px] h-full flex flex-col gap-6">
          <ControlPanel 
            mode={mode} voiceEnabled={voiceEnabled} setVoiceEnabled={setVoiceEnabled}
            sensitivity={sensitivity} setSensitivity={setSensitivity}
            scrollSpeed={scrollSpeed} setScrollSpeed={setScrollSpeed}
            onCalibrate={() => setIsCalibrating(true)}
          />
          <div className="glass-panel p-6 rounded-2xl bg-indigo-500/5 border-indigo-500/20 flex-1 flex flex-col min-h-0">
            <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-4 flex items-center gap-2"><Terminal size={14} />Action History</h3>
            <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
              <AnimatePresence mode="popLayout">
                {actions.length > 0 ? actions.map((action) => (
                  <motion.div key={action.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} className="flex items-center justify-between text-[11px] py-1.5 border-b border-white/5 last:border-0">
                    <span className="text-slate-400 flex items-center gap-2"><MessageSquare size={10} className="text-indigo-500/50" />{action.label}</span>
                    <span className="text-slate-500 font-mono text-[9px]">{action.time}</span>
                  </motion.div>
                )) : <div className="h-full flex items-center justify-center text-slate-600 text-[10px] italic">Waiting for input...</div>}
              </AnimatePresence>
            </div>
          </div>
          <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none">
            <AnimatePresence>
              {toasts.map(toast => (
                <motion.div key={toast.id} initial={{ opacity: 0, y: 20, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.2 } }} className="px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold shadow-2xl shadow-indigo-600/40 border border-white/20 flex items-center gap-3 backdrop-blur-md">
                  <div className="w-2 h-2 rounded-full bg-white animate-pulse" />{toast.label}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
