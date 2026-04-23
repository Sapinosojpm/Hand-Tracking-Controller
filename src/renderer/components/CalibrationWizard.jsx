import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Crosshair, CheckCircle2, Info } from 'lucide-react';

const CalibrationWizard = ({ landmarks, onComplete, onCancel }) => {
  const [step, setStep] = useState(0); // 0: Intro, 1: Top-Left, 2: Bottom-Right, 3: Success
  const [countdown, setCountdown] = useState(null);
  const [points, setPoints] = useState({ minX: 0, minY: 0, maxX: 0, maxY: 0 });

  const steps = [
    {
      title: "Calibration Setup",
      instruction: "We'll map your hand's range of motion to your screen. Get ready to hold your hand steady.",
      icon: <Info className="w-8 h-8 text-indigo-400" />,
      button: "Begin"
    },
    {
      title: "Step 1: Top-Left",
      instruction: "Move your hand to the top-left corner of your desired workspace and hold steady.",
      target: { top: '20%', left: '20%' }
    },
    {
      title: "Step 2: Bottom-Right",
      instruction: "Move your hand to the bottom-right corner of your desired workspace and hold steady.",
      target: { bottom: '20%', right: '20%' }
    }
  ];

  const capturePoint = useCallback(() => {
    if (!landmarks || landmarks.length === 0) return;
    
    // MediaPipe index tip
    const indexTip = landmarks[0][8]; 
    const rawX = 1 - indexTip.x;
    const rawY = indexTip.y;

    if (step === 1) {
      setPoints(prev => ({ ...prev, minX: rawX, minY: rawY }));
      setStep(2);
      setCountdown(null);
    } else if (step === 2) {
      setPoints(prev => ({ ...prev, maxX: rawX, maxY: rawY }));
      setStep(3);
      setCountdown(null);
    }
  }, [landmarks, step]);

  useEffect(() => {
    if (countdown === 0) {
      capturePoint();
    }
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown, capturePoint]);

  useEffect(() => {
    if ((step === 1 || step === 2) && landmarks?.length > 0 && countdown === null) {
      setCountdown(3);
    }
  }, [step, landmarks, countdown]);

  if (step === 3) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-8"
      >
        <div className="max-w-md w-full bg-slate-900 border border-white/10 rounded-3xl p-8 text-center shadow-2xl">
          <CheckCircle2 className="w-16 h-16 text-green-400 mx-auto mb-6" />
          <h2 className="text-2xl font-bold mb-2">Calibration Complete</h2>
          <p className="text-slate-400 mb-8">Your air mouse area has been mapped. Accuracy should be significantly improved.</p>
          <button 
            onClick={() => onComplete(points)}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition-all"
          >
            Finish
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center">
      {/* Dim Overlay */}
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" />
      
      <AnimatePresence mode="wait">
        <motion.div 
          key={step}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="relative z-10 max-w-sm w-full bg-slate-900/90 border border-white/20 rounded-3xl p-8 shadow-2xl text-center"
        >
          {step === 0 ? (
            <>
              <div className="mb-6 flex justify-center">{steps[0].icon}</div>
              <h2 className="text-xl font-bold mb-3">{steps[0].title}</h2>
              <p className="text-sm text-slate-400 mb-8 leading-relaxed">{steps[0].instruction}</p>
              <div className="flex gap-3">
                <button 
                  onClick={onCancel}
                  className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => setStep(1)}
                  className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold shadow-lg shadow-indigo-600/30 transition-all"
                >
                  {steps[0].button}
                </button>
              </div>
            </>
          ) : (
            <>
              <h2 className="text-xl font-bold mb-3">{steps[step].title}</h2>
              <p className="text-sm text-slate-400 mb-6 leading-relaxed">{steps[step].instruction}</p>
              
              <div className="relative h-12 flex items-center justify-center">
                {countdown !== null && (
                  <motion.div 
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="text-4xl font-bold text-indigo-400"
                  >
                    {countdown}
                  </motion.div>
                )}
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      {(step === 1 || step === 2) && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="absolute inset-0 pointer-events-none"
          style={steps[step].target}
        >
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-4">
             <div className="w-16 h-16 border-2 border-dashed border-indigo-400/50 rounded-full animate-[spin_10s_linear_infinite]" />
             <div className="absolute inset-0 flex items-center justify-center">
                <Crosshair className="w-8 h-8 text-indigo-400 animate-pulse" />
             </div>
             <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest whitespace-nowrap">Target Point</span>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default CalibrationWizard;
