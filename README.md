# AI Air Control 🚀

**AI Air Control** is a next-generation, hands-free desktop utility that allows you to control your PC using nothing but your webcam and hand gestures. Built for speed, stability, and intentionality.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Version](https://img.shields.io/badge/version-1.0.0-green.svg)
![React](https://img.shields.io/badge/react-19.0.0-61dafb.svg)
![Vite](https://img.shields.io/badge/vite-6.4.2-646cff.svg)

---

## ✨ Features

- 👐 **Dual-Hand Tracking**: Leveraging MediaPipe for precise 21-point hand landmark detection.
- 🛡️ **Universal Hold-to-Confirm**: All gestures (except mouse movement) require a short, deliberate hold to prevent accidental triggers.
- 🤘 **Intentional Activation**: Secure "Standby Mode" prevents all control until a 10-finger, 5-second countdown is completed.
- 🔄 **Rotation-Agnostic**: Radial distance-based finger detection allows gestures to work at any hand angle or rotation.
- ⚡ **Real-time Feedback**: High-performance rendering with Framer Motion and numeric on-screen countdowns.

---

## ✋ Gesture Guide

| Action | Hand Posture | Confim Time |
| :--- | :--- | :--- |
| **Start Engine** | 👐 10 Fingers (Both Hands) | **5 Seconds** |
| **Stop Engine** | 🤘 Rock-on OR ✌️ V-Shape | **2 Seconds** |
| **Mouse Move** | ☝️ 1 Finger (Index) | **Instant** |
| **Left Click** | 🤌 Index + Thumb Pinch | **150ms** |
| **Right Click** | 🤏 Middle + Thumb Pinch | **150ms** |
| **Scroll Mode** | 🖖 3 Fingers (Index, Mid, Ring) | **500ms** |
| **Media Toggle**| ✋ Open Palm (Thumb Tucked) | **800ms** |
| **Fullscreen** | 👍 Thumb Up | **800ms** |

---

## 🛠️ Technical Stack

- **Framework**: [Electron](https://www.electronjs.org/) & [React 19](https://react.dev/)
- **Build Tool**: [Vite 6](https://vitejs.dev/)
- **Hand Tracking**: [@mediapipe/hands](https://google.github.io/mediapipe/solutions/hands)
- **System Automation**: [@nut-tree-fork/nut-js](https://github.com/nut-tree-fork/nut-js) (Mouse/Keyboard Control)
- **Animations**: [Framer Motion](https://www.framer.com/motion/)
- **Icons**: [Lucide React](https://lucide.dev/)

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or higher)
- A working webcam

### Installation
1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

### Development
Launch the application in development mode:
```bash
npm start
```

### Building
Package the application for distribution:
```bash
npm run build
```

---

## 📝 License
This project is licensed under the MIT License.
