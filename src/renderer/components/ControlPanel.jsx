import React from 'react';
import { Settings, Mic, MousePointer2, Scroll, Sliders } from 'lucide-react';
import { motion } from 'framer-motion';

const ControlPanel = ({ 
  mode, 
  voiceEnabled, 
  setVoiceEnabled, 
  sensitivity, 
  setSensitivity,
  scrollSpeed,
  setScrollSpeed,
  onCalibrate
}) => {
  return (
    <div className="glass-panel p-6 rounded-2xl w-full max-w-sm flex flex-col gap-6 bg-white/5 border border-white/10 backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <h2 className="text-xl font-bold flex items-center gap-2 text-white">
          <Settings className="w-5 h-5 text-indigo-400" />
          Control Center
        </h2>
        <div className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
          mode === 'mouse' ? 'bg-blue-500/20 text-blue-400' :
          mode === 'scroll' ? 'bg-purple-500/20 text-purple-400' :
          'bg-orange-500/20 text-orange-400'
        }`}>
          {mode} Mode
        </div>
      </div>

      <div className="space-y-6">
        {/* Voice Toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Mic className={`w-5 h-5 ${voiceEnabled ? 'text-green-400' : 'text-slate-500'}`} />
            <div>
              <p className="text-sm font-medium text-white">Voice Commands</p>
              <p className="text-[10px] text-slate-400">Continuous listening</p>
            </div>
          </div>
          <button 
            onClick={(e) => {
              setVoiceEnabled(!voiceEnabled);
              e.currentTarget.blur();
            }}
            className={`w-12 h-6 rounded-full transition-colors relative ${voiceEnabled ? 'bg-indigo-600' : 'bg-slate-700'}`}
          >
            <motion.div 
              animate={{ x: voiceEnabled ? 24 : 2 }}
              className="absolute top-1 left-0 w-4 h-4 bg-white rounded-full shadow-lg"
            />
          </button>
        </div>

        {/* Sensitivity */}
        <div className="space-y-3">
          <div className="flex justify-between text-xs font-medium text-slate-400 uppercase tracking-tighter">
            <span className="flex items-center gap-1"><MousePointer2 size={12}/> Sensitivity</span>
            <span>{Math.round(sensitivity * 100)}%</span>
          </div>
          <input 
            type="range" 
            min="0.05" 
            max="0.5" 
            step="0.01" 
            value={sensitivity} 
            onChange={(e) => setSensitivity(parseFloat(e.target.value))}
            className="w-full h-1.5 accent-indigo-500 bg-slate-700 rounded-lg appearance-none cursor-pointer"
          />
        </div>

        {/* Scroll Speed */}
        <div className="space-y-3">
          <div className="flex justify-between text-xs font-medium text-slate-400 uppercase tracking-tighter">
            <span className="flex items-center gap-1"><Scroll size={12}/> Scroll Speed</span>
            <span>{scrollSpeed}x</span>
          </div>
          <input 
            type="range" 
            min="1" 
            max="20" 
            step="1" 
            value={scrollSpeed} 
            onChange={(e) => setScrollSpeed(parseInt(e.target.value))}
            className="w-full h-1.5 accent-indigo-500 bg-slate-700 rounded-lg appearance-none cursor-pointer"
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 pt-4 border-t border-white/10">
        <div className="space-y-3">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Gestures Guide</p>
          <div className="grid grid-cols-1 gap-2">
            {[
              { g: '10 Fingers', a: 'Hold 5s to Start Control' },
              { g: 'Rock-on 🤘', a: 'Hold 2s to Stop Control' },
              { g: '1 Finger', a: 'Move Mouse' },
              { g: 'Index+Thumb', a: 'Left Click' },
              { g: 'Middle+Thumb', a: 'Right Click' },
              { g: '3 Fingers', a: 'Scroll Mode' },
              { g: 'Palm Swipe ↓', a: 'Show Desktop' },
              { g: 'Pinch + ↑/↓', a: 'Max/Min Window' },
            ].map((item, i) => (
              <div key={i} className="flex items-center justify-between px-3 py-1.5 bg-white/5 rounded-lg border border-white/5">
                <span className="text-[10px] font-bold text-indigo-400">{item.g}</span>
                <span className="text-[9px] text-slate-400">{item.a}</span>
              </div>
            ))}
          </div>
        </div>

        <button 
          onClick={(e) => {
            onCalibrate();
            e.currentTarget.blur();
          }}
          className="w-full flex items-center justify-center gap-2 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition-all duration-300 shadow-lg shadow-indigo-600/20 mt-2"
        >
          <Sliders className="w-4 h-4" />
          Calibrate Sensors
        </button>
      </div>
    </div>
  );
};

export default ControlPanel;
