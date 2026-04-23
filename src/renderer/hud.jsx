import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { motion, AnimatePresence } from 'framer-motion';
import { MousePointer2, Scroll, Play, Maximize, Layout, Hand, Command } from 'lucide-react';
import './styles/index.css';

const MODE_ICONS = {
  mouse: <MousePointer2 className="w-8 h-8 text-blue-400" />,
  scroll: <Scroll className="w-8 h-8 text-purple-400" />,
  media: <Play className="w-8 h-8 text-orange-400" />,
  fullscreen: <Maximize className="w-8 h-8 text-yellow-400" />,
  desktop: <Layout className="w-8 h-8 text-indigo-400" />,
  youtube: <Play className="w-8 h-8 text-rose-500" />
};

const HUD = () => {
  const [status, setStatus] = useState({ mode: 'mouse', lastAction: '' });
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    // Listen for status updates from the main process
    if (window.electron && window.electron.on) {
      window.electron.on('hud-update', (data) => {
        setStatus(prev => ({ ...prev, ...data }));
        setIsVisible(true);
      });
    }
  }, []);

  // Auto-hide after inactivity (optional, but good for focus)
  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(() => setIsVisible(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [isVisible, status]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.8, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: 10 }}
          className="bg-slate-900/80 backdrop-blur-xl border border-white/20 rounded-3xl p-4 flex items-center gap-4 shadow-2xl overflow-hidden"
          style={{ width: '180px' }}
        >
          {/* Animated glow background */}
          <div className="absolute inset-0 bg-indigo-500/5 animate-pulse pointer-events-none" />
          
          <div className="relative z-10 bg-white/5 p-3 rounded-2xl border border-white/10">
            {MODE_ICONS[status.mode] || <Hand className="w-8 h-8 text-slate-400" />}
          </div>
          
          <div className="relative z-10 flex flex-col">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest leading-none mb-1">Active Mode</span>
            <span className="text-sm font-bold text-white capitalize">{status.mode}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <div className="p-4">
      <HUD />
    </div>
  </React.StrictMode>
);
