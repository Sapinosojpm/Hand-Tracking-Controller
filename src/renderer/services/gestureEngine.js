import _ from 'lodash';


// Mapping landmarks to readable names for MediaPipe
const LANDMARKS = {
  WRIST: 0,
  THUMB_TIP: 4,
  THUMB_IP: 3,
  INDEX_TIP: 8,
  INDEX_MCP: 5,
  MIDDLE_TIP: 12,
  MIDDLE_MCP: 9,
  RING_TIP: 16,
  RING_MCP: 13,
  PINKY_TIP: 20,
  PINKY_MCP: 17
};

export class GestureEngine {
  constructor(config = {}) {
    this.config = {
      pinchThreshold: 0.045,
      smoothingFactor: 0.15,
      scrollDeadzone: 0.02,
      calibration: {
        minX: 0.2, // Default margins
        maxX: 0.8,
        minY: 0.2,
        maxY: 0.8
      },
      ...config
    };
    
    this.state = {
      mode: 'mouse', // mouse, scroll, media, fullscreen
      prevPos: { x: 0.5, y: 0.5 },
      lastClickTime: 0,
      lastRightClickTime: 0,
      isPinching: false,
      isMiddlePinching: false,
      lastScrollDelta: 0,
      tenFingerStartTime: null,
      activationProgress: 0,
      deactivationProgress: 0,
      recentActions: [],
      swipeHistory: [], 
      fingerCount: 0,
      holdTimers: {
        leftClick: null,
        rightClick: null,
        scrollMode: null,
        mediaToggle: null,
        fullscreen: null,
        stop: null
      }
    };
    
    this.onAction = null;
  }

  process(landmarks) {
    if (!landmarks || landmarks.length === 0) return null;

    // Detect Two-Hand YouTube Gesture (Double V-Sign)
    if (landmarks.length >= 2) {
      const allHandsAreV = landmarks.every(hand => {
        const indexUp = hand[LANDMARKS.INDEX_TIP].y < hand[LANDMARKS.INDEX_MCP].y;
        const middleUp = hand[LANDMARKS.MIDDLE_TIP].y < hand[LANDMARKS.MIDDLE_MCP].y;
        const ringDown = hand[LANDMARKS.RING_TIP].y > hand[LANDMARKS.RING_MCP].y;
        const pinkyDown = hand[LANDMARKS.PINKY_TIP].y > hand[LANDMARKS.PINKY_MCP].y;
        return indexUp && middleUp && ringDown && pinkyDown;
      });

      if (allHandsAreV) {
        const now = Date.now();
        if (now - (this.state.lastYoutubeTrigger || 0) > 3000) {
          this.state.lastYoutubeTrigger = now;
          if (this.onAction) this.onAction('open-url', { url: 'https://www.youtube.com' });
          this.state.mode = 'youtube';
          return this.state;
        }
      }

      // Detect 10 Fingers for Activation Toggle (Start)
      const allHandsOpen = landmarks.every(hand => this.isHandOpen(hand));
      if (allHandsOpen && landmarks.length === 2 && !this.state.isActive) {
        const now = Date.now();
        if (!this.state.activationStartTime) {
          this.state.activationStartTime = now;
        }
        
        const elapsed = now - this.state.activationStartTime;
        this.state.activationProgress = Math.min(1, elapsed / 5000); // 5 seconds

        if (elapsed >= 5000) {
          this.state.activationStartTime = null; 
          this.state.activationProgress = 0;
          this.triggerAction('toggle-tracking', null, 'Tracking Started');
          this.state.isActive = true; // Internal sync
        }
      } else {
        this.state.activationStartTime = null;
        this.state.activationProgress = 0;
      }
    } else {
      this.state.activationStartTime = null;
      this.state.activationProgress = 0;
    }

    const hand = landmarks[0]; // Primary hand
    
    // Detect Stop Gestures: V-Shape (✌️) or Rock-on (🤘)
    const isVShape = 
      this.isFingerExtended(hand, hand[LANDMARKS.INDEX_TIP], hand[LANDMARKS.INDEX_MCP]) &&
      this.isFingerExtended(hand, hand[LANDMARKS.MIDDLE_TIP], hand[LANDMARKS.MIDDLE_MCP]) &&
      !this.isFingerExtended(hand, hand[LANDMARKS.RING_TIP], hand[LANDMARKS.RING_MCP]) &&
      !this.isFingerExtended(hand, hand[LANDMARKS.PINKY_TIP], hand[LANDMARKS.PINKY_MCP]);

    const isRockOn = 
      this.isFingerExtended(hand, hand[LANDMARKS.INDEX_TIP], hand[LANDMARKS.INDEX_MCP]) &&
      this.isFingerExtended(hand, hand[LANDMARKS.PINKY_TIP], hand[LANDMARKS.PINKY_MCP]) &&
      !this.isFingerExtended(hand, hand[LANDMARKS.MIDDLE_TIP], hand[LANDMARKS.MIDDLE_MCP]) &&
      !this.isFingerExtended(hand, hand[LANDMARKS.RING_TIP], hand[LANDMARKS.RING_MCP]);

    if ((isVShape || isRockOn) && this.state.isActive) {
      const now = Date.now();
      if (!this.state.deactivationStartTime) this.state.deactivationStartTime = now;
      const elapsed = now - this.state.deactivationStartTime;
      this.state.deactivationProgress = Math.min(1, elapsed / 2000); // 2 seconds
      
      if (elapsed >= 2000) {
        this.state.deactivationStartTime = null;
        this.state.deactivationProgress = 0;
        this.triggerAction('toggle-tracking', null, 'Tracking Stopped');
        this.state.isActive = false;
        return this.state;
      }
    } else {
      this.state.deactivationStartTime = null;
      this.state.deactivationProgress = 0;
    }

    // ONLY process control gestures if Active
    if (!this.state.isActive) return this.state;

    const now = Date.now();
    const indexTip = hand[LANDMARKS.INDEX_TIP];
    const middleTip = hand[LANDMARKS.MIDDLE_TIP];
    const thumbTip = hand[LANDMARKS.THUMB_TIP];

    this.updateMode(hand);
    this.processSwipeGestures(landmarks);
    this.state.fingerCount = this.countFingers(hand);

    const checkHold = (key, duration, action) => {
      if (!this.state.holdTimers[key]) {
        this.state.holdTimers[key] = now;
        return false;
      }
      if (now - this.state.holdTimers[key] > duration) {
        action();
        this.state.holdTimers[key] = now + 1000000; 
        return true;
      }
      return false;
    };
    const resetTimer = (key) => this.state.holdTimers[key] = null;

    if (this.state.mode === 'mouse') {
      this.triggerAction('mouse-move', { x: indexTip.x, y: indexTip.y });
    }

    const isPinchingIndex = Math.sqrt(Math.pow(indexTip.x - thumbTip.x, 2) + Math.pow(indexTip.y - thumbTip.y, 2)) < 0.05;
    if (isPinchingIndex) checkHold('leftClick', 150, () => this.triggerAction('mouse-click', null, 'Left Click'));
    else resetTimer('leftClick');

    const isPinchingMiddle = Math.sqrt(Math.pow(middleTip.x - thumbTip.x, 2) + Math.pow(middleTip.y - thumbTip.y, 2)) < 0.05;
    if (isPinchingMiddle) checkHold('rightClick', 150, () => this.triggerAction('mouse-right-click', null, 'Right Click'));
    else resetTimer('rightClick');

    this.state.isPinching = isPinchingIndex || isPinchingMiddle;    // 2. Perform actions based on mode
    switch (this.state.mode) {
      case 'scroll':
        this.handleScroll(indexTip);
        break;
      case 'media':
        this.handleVolume(wrist, indexTip);
        break;
      case 'mouse':
      case 'fullscreen':
      case 'desktop':
      default:
        this.handleMouseMove(indexTip);
        this.handleClick(indexTip, middleTip, thumbTip);
        break;
    }

    // 3. Process Swipe Gestures
    this.processSwipeGestures(landmarks);
    
    // 4. Update Finger Count
    this.state.fingerCount = this.countFingers(hand);

    return this.state;
  }

  updateMode(hand) {
    const isIndexUp = this.isFingerExtended(hand, hand[LANDMARKS.INDEX_TIP], hand[LANDMARKS.INDEX_MCP]);
    const isMiddleUp = this.isFingerExtended(hand, hand[LANDMARKS.MIDDLE_TIP], hand[LANDMARKS.MIDDLE_MCP]);
    const isRingUp = this.isFingerExtended(hand, hand[LANDMARKS.RING_TIP], hand[LANDMARKS.RING_MCP]);
    const isPinkyUp = this.isFingerExtended(hand, hand[LANDMARKS.PINKY_TIP], hand[LANDMARKS.PINKY_MCP]);
    const isThumbUp = this.isThumbExtended(hand);

    const now = Date.now();
    const checkHold = (key, duration, action) => {
      if (!this.state.holdTimers[key]) {
        this.state.holdTimers[key] = now;
        return;
      }
      if (now - this.state.holdTimers[key] > duration) action();
    };
    const resetTimer = (key) => this.state.holdTimers[key] = null;

    if (isIndexUp && isMiddleUp && isRingUp && isPinkyUp) {
      resetTimer('scrollMode');
      resetTimer('fullscreen');
      if (isThumbUp) {
        this.state.mode = 'desktop';
        resetTimer('mediaToggle');
      } else {
        checkHold('mediaToggle', 800, () => {
          this.state.mode = 'media';
          if (now - (this.state.lastPauseTrigger || 0) > 2000) {
            this.state.lastPauseTrigger = now;
            this.triggerAction('key-tap', { key: 'space' }, 'Media Toggle');
          }
        });
      }
    } else if (isIndexUp && isMiddleUp && isRingUp && !isPinkyUp) {
      checkHold('scrollMode', 500, () => this.state.mode = 'scroll');
      resetTimer('mediaToggle');
      resetTimer('fullscreen');
    } else if (isThumbUp && !isIndexUp && !isMiddleUp && !isRingUp) {
      checkHold('fullscreen', 800, () => {
        this.state.mode = 'fullscreen';
        if (now - (this.state.lastFullscreenTrigger || 0) > 2000) {
          this.state.lastFullscreenTrigger = now;
          this.triggerAction('key-tap', { key: 'f' }, 'Fullscreen');
        }
      });
      resetTimer('mediaToggle');
      resetTimer('scrollMode');
    } else if (isIndexUp && !isMiddleUp && !isRingUp && !isPinkyUp) {
      this.state.mode = 'mouse';
      resetTimer('mediaToggle');
      resetTimer('scrollMode');
      resetTimer('fullscreen');
    } else {
      if (this.state.mode !== 'youtube') this.state.mode = 'mouse';
      resetTimer('mediaToggle');
      resetTimer('scrollMode');
      resetTimer('fullscreen');
    }
  }

  isFingerExtended(hand, fingerTip, fingerMcp) {
    const wrist = hand[LANDMARKS.WRIST];
    const tipDist = Math.sqrt(Math.pow(fingerTip.x - wrist.x, 2) + Math.pow(fingerTip.y - wrist.y, 2));
    const mcpDist = Math.sqrt(Math.pow(fingerMcp.x - wrist.x, 2) + Math.pow(fingerMcp.y - wrist.y, 2));
    // Tip must be significantly further from wrist than base
    return tipDist > mcpDist * 1.15;
  }

  isThumbExtended(hand) {
    const thumbTip = hand[LANDMARKS.THUMB_TIP];
    const indexMcp = hand[LANDMARKS.INDEX_MCP];
    const pinkyMcp = hand[LANDMARKS.PINKY_MCP];
    const wrist = hand[LANDMARKS.WRIST];
    
    // Thumb is extended if it's far from the center of the palm/index base
    const distToPalm = Math.sqrt(Math.pow(thumbTip.x - indexMcp.x, 2) + Math.pow(thumbTip.y - indexMcp.y, 2));
    const palmWidth = Math.sqrt(Math.pow(indexMcp.x - pinkyMcp.x, 2) + Math.pow(indexMcp.y - pinkyMcp.y, 2));
    
    return distToPalm > palmWidth * 0.5;
  }

  isHandOpen(hand) {
    if (!hand) return false;
    const fingers = [
      this.isFingerExtended(hand, hand[LANDMARKS.INDEX_TIP], hand[LANDMARKS.INDEX_MCP]),
      this.isFingerExtended(hand, hand[LANDMARKS.MIDDLE_TIP], hand[LANDMARKS.MIDDLE_MCP]),
      this.isFingerExtended(hand, hand[LANDMARKS.RING_TIP], hand[LANDMARKS.RING_MCP]),
      this.isFingerExtended(hand, hand[LANDMARKS.PINKY_TIP], hand[LANDMARKS.PINKY_MCP]),
    ];
    return fingers.every(Boolean) && this.isThumbExtended(hand);
  }

  countFingers(hand) {
    if (!hand) return 0;
    const fingers = [
      this.isThumbExtended(hand),
      this.isFingerExtended(hand, hand[LANDMARKS.INDEX_TIP], hand[LANDMARKS.INDEX_MCP]),
      this.isFingerExtended(hand, hand[LANDMARKS.MIDDLE_TIP], hand[LANDMARKS.MIDDLE_MCP]),
      this.isFingerExtended(hand, hand[LANDMARKS.RING_TIP], hand[LANDMARKS.RING_MCP]),
      this.isFingerExtended(hand, hand[LANDMARKS.PINKY_TIP], hand[LANDMARKS.PINKY_MCP]),
    ];
    return fingers.filter(Boolean).length;
  }

  processSwipeGestures(landmarks) {
    if (!landmarks || landmarks.length === 0) return;
    const hand = landmarks[0];
    const palmY = hand[LANDMARKS.WRIST].y;
    const now = Date.now();
    
    // Store pose data along with coordinates
    const isFiveFingers = this.isHandOpen(hand);
    const isPinching = this.state.isPinching;

    this.state.swipeHistory.push({ 
      y: palmY, 
      time: now, 
      isFive: isFiveFingers, 
      isPinch: isPinching 
    });
    
    // Keep 15 frames for better analysis (~500ms at 30fps)
    if (this.state.swipeHistory.length > 15) this.state.swipeHistory.shift();
    if (this.state.swipeHistory.length < 8) return;

    const start = this.state.swipeHistory[0];
    const end = this.state.swipeHistory[this.state.swipeHistory.length - 1];
    const deltaY = end.y - start.y;
    const deltaTime = end.time - start.time;

    // Reject slow "drifting" movements (must happen within 400ms)
    if (deltaTime > 400) return;

    // 1. Detect Intentional Palm Swipe Down (Show Desktop - Win+D)
    // Distance threshold increased from 0.15 to 0.25
    // Consistency check: Hand must have been open for most of the history
    const poseConsistency = this.state.swipeHistory.filter(h => h.isFive).length / this.state.swipeHistory.length;
    
    if (deltaY > 0.25 && poseConsistency > 0.5) {
      if (now - (this.state.lastDesktopTrigger || 0) > 2000) {
        this.state.lastDesktopTrigger = now;
        this.triggerAction('show-desktop', null, 'Show Desktop');
        this.state.swipeHistory = []; // Prevent multi-trigger
      }
    }

    // 2. Detect Intentional Pinch Sweep for Window Management
    // Distance threshold increased to 0.2
    const pinchConsistency = this.state.swipeHistory.filter(h => h.isPinch).length / this.state.swipeHistory.length;
    
    if (Math.abs(deltaY) > 0.2 && pinchConsistency > 0.5) {
      if (now - (this.state.lastWindowTrigger || 0) > 1500) {
        this.state.lastWindowTrigger = now;
        if (deltaY < -0.2) {
          this.triggerAction('maximize-window', null, 'Maximize Window');
        } else {
          this.triggerAction('minimize-window', null, 'Minimize Window');
        }
        this.state.swipeHistory = [];
      }
    }
  }

  triggerAction(channel, data, label) {
    if (this.onAction) {
      this.onAction(channel, data);
    }
    const actionLabel = label || channel.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    this.state.recentActions.unshift({
      id: Date.now(),
      label: actionLabel,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    });
    if (this.state.recentActions.length > 5) {
      this.state.recentActions.pop();
    }
  }

  handleMouseMove(indexTip) {
    const rawX = 1 - indexTip.x; 
    const rawY = indexTip.y;
    const { minX, maxX, minY, maxY } = this.config.calibration;
    let mappedX = Math.max(0, Math.min(1, (rawX - minX) / (maxX - minX)));
    let mappedY = Math.max(0, Math.min(1, (rawY - minY) / (maxY - minY)));
    const smoothedX = this.state.prevPos.x * (1 - this.config.smoothingFactor) + mappedX * this.config.smoothingFactor;
    const smoothedY = this.state.prevPos.y * (1 - this.config.smoothingFactor) + mappedY * this.config.smoothingFactor;
    this.state.prevPos = { x: smoothedX, y: smoothedY };
    if (this.onAction) {
      this.onAction('mouse-move', { x: smoothedX, y: smoothedY });
    }
  }

  handleClick(indexTip, middleTip, thumbTip) {
    const now = Date.now();
    const leftDist = Math.sqrt(Math.pow(indexTip.x - thumbTip.x, 2) + Math.pow(indexTip.y - thumbTip.y, 2));
    if (leftDist < this.config.pinchThreshold) {
      if (!this.state.isPinching && (now - this.state.lastClickTime > 800)) {
        this.state.isPinching = true;
        this.state.lastClickTime = now;
        this.triggerAction('mouse-click', null, 'Left Click');
      }
    } else {
      this.state.isPinching = false;
    }

    const rightDist = Math.sqrt(Math.pow(middleTip.x - thumbTip.x, 2) + Math.pow(middleTip.y - thumbTip.y, 2));
    if (rightDist < this.config.pinchThreshold) {
      if (!this.state.isMiddlePinching && (now - this.state.lastRightClickTime > 1000)) {
        this.state.isMiddlePinching = true;
        this.state.lastRightClickTime = now;
        this.triggerAction('mouse-right-click', null, 'Right Click');
      }
    } else {
      this.state.isMiddlePinching = false;
    }
  }

  handleScroll(indexTip) {
    if (this.state.lastScrollY === undefined) {
      this.state.lastScrollY = indexTip.y;
      return;
    }
    const deltaY = indexTip.y - this.state.lastScrollY;
    this.state.lastScrollY = indexTip.y;
    const scrollAmount = Math.round(deltaY * 500);
    if (Math.abs(scrollAmount) > 2) {
      if (this.onAction) {
        this.onAction('mouse-scroll', { amount: -scrollAmount });
      }
    }
  }

  handleVolume(wrist, indexTip) {
    const handSize = Math.sqrt(Math.pow(indexTip.x - wrist.x, 2) + Math.pow(indexTip.y - wrist.y, 2));
    this.throttledVolume(handSize);
  }

  throttledVolume = _.throttle((size) => {
    if (size > 0.35) {
      if (this.onAction) this.onAction('volume-control', { direction: 'up' });
    } else if (size < 0.2) {
      if (this.onAction) this.onAction('volume-control', { direction: 'down' });
    }
  }, 300);
}
