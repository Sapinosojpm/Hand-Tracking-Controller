export class VoiceEngine {
  constructor() {
    this.recognition = null;
    this.isListening = false;
    this.onCommand = null;
    
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = false;
      this.recognition.lang = 'en-US';

      this.recognition.onresult = (event) => {
        const lastResult = event.results[event.results.length - 1];
        if (lastResult.isFinal) {
          const command = lastResult[0].transcript.toLowerCase().trim();
          console.log('%c[Voice Engine] Command:', 'color: #10b981; font-weight: bold', command);
          this.handleCommand(command);
        }
      };

      this.recognition.onend = () => {
        if (this.isListening) {
          console.log('[Voice Engine] Recognition ended, restarting...');
          this.recognition.start();
        }
      };

      this.recognition.onerror = (event) => {
        console.error('[Voice Engine] Error:', event.error);
        if (event.error === 'network') {
          console.warn('[Voice Engine] Network error often occurs in Electron because webkitSpeechRecognition requires Google servers not present in standard builds.');
        }
      };
    } else {
      console.error('[Voice Engine] Speech Recognition API not supported in this environment.');
    }
  }

  start() {
    if (this.recognition && !this.isListening) {
      try {
        this.recognition.start();
        this.isListening = true;
      } catch (err) {
        console.error('Failed to start recognition:', err);
      }
    }
  }

  stop() {
    if (this.recognition && this.isListening) {
      this.recognition.stop();
      this.isListening = false;
    }
  }

  handleCommand(text) {
    if (!this.onCommand) return;

    if (text.includes('play') || text.includes('pause')) {
      this.onCommand('key-tap', { key: 'space' });
    } else if (text.includes('scroll up')) {
      this.onCommand('mouse-scroll', { amount: 300 });
    } else if (text.includes('scroll down')) {
      this.onCommand('mouse-scroll', { amount: -300 });
    } else if (text.includes('volume up')) {
      this.onCommand('volume-control', { direction: 'up' });
    } else if (text.includes('volume down')) {
      this.onCommand('volume-control', { direction: 'down' });
    } else if (text.includes('go back')) {
      this.onCommand('key-tap', { key: 'left', modifier: 'alt' });
    } else if (text.includes('full screen') || text.includes('maximize')) {
      this.onCommand('maximize-window');
    } else if (text.includes('minimize') || text.includes('hide window')) {
      this.onCommand('minimize-window');
    } else if (text.includes('show desktop')) {
      this.onCommand('show-desktop');
    } else if (text.includes('open youtube')) {
      this.onCommand('open-url', { url: 'https://www.youtube.com' });
    } else if (text.includes('open google')) {
      this.onCommand('open-url', { url: 'https://www.google.com' });
    } else {
      console.log(`[Voice Engine] Command recognized but no action assigned: "${text}"`);
    }
  }
}
