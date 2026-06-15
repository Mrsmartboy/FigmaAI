# DesignFlow AI

DesignFlow AI is a next-generation, collaborative vector design editor (similar to Figma) featuring real-time AI design assistance, dynamic brand system design tokens, pixel-perfect inspect handoff export, and interactive multiplayer features.

---

## 🚀 Key Features

- **Interactive Zoomable Canvas**: 
  - Zoom (up to 400% with Ctrl/Cmd + wheel) and pan (hold Space + drag) across a dot-grid canvas.
  - Create and edit native vector elements: Frames, Cards, Rectangles, Ellipses, Text blocks, Image layers, and Custom Icons.
  - Interactive handlers for resizing (edge and corner), drag-select bounding box, and smart snap-alignment guidelines.
  - Layer-management tools: Lock/Unlock layers, Toggle Visibility, Duplicate, and Bring to Front.

- **Dynamic AI Design Copilot**:
  - Request full-page section layouts directly using natural language prompts.
  - Powered by an LLM generation pipeline configured via environment variables.
  - Features an **Auto-Layout Engine** that handles absolute-to-relative coordinate conversions, eliminates vertical overlapping, and dynamically stretches parent container heights based on text volume.
  - Choose between **Desktop**, **Tablet**, and **Mobile** device breakpoints during generation.

- **Design Tokens & Brand Kits**:
  - Swap active design systems in a single click (e.g., Sleek Dark Finance, Vibrant Fitness, Neo-Brutalist Tech).
  - Customize design tokens in real-time: Primary accents, backgrounds, border radii, card fills, and Google Fonts (Inter, Outfit, monospace, Georgia).
  - Changes instantly cascade to all active canvas elements.

- **Developer Handoff Inspection**:
  - **React TSX Code**: Generates clean, responsive, nested JSX structures using Tailwind CSS utility classes and FontAwesome icons (`react-icons/fa`).
  - **CSS Stylesheet**: Generates raw, pixel-perfect CSS rules with absolute positioning mappings.

- **Multiplayer & Canvas Collaboration**:
  - Simulated active collaborators (Sarah, Alex) with live cursor movements tracking across the canvas.
  - Pin, read, and resolve feedback comment bubbles directly over elements.

- **History State Management**:
  - Complete Undo/Redo stack powered by Redux Toolkit for seamless action history checkpoints.

---

## 🛠️ Technology Stack

- **Framework**: React 19 (TypeScript)
- **State Management**: Redux Toolkit & React-Redux
- **Styling**: Tailwind CSS, Vanilla CSS, PostCSS, Autoprefixer
- **Icons**: Lucide React, FontAwesome (`react-icons/fa`)
- **Build Tool**: Vite 8.0

---

## 📂 Project Structure

```
d:/Figma/
├── src/
│   ├── components/
│   │   ├── AIPromptPanel.tsx    # AI chatbot panel & device breakpoint selection
│   │   ├── Canvas.tsx            # Main vector editor canvas (drag, zoom, pan, select)
│   │   ├── Dashboard.tsx         # Welcome screen, LLM connection status & templates
│   │   ├── HandoffPanel.tsx      # Code inspect panel (React TSX & CSS generation)
│   │   ├── LeftSidebar.tsx       # Layers outline list, components panel & brand kit settings
│   │   └── RightSidebar.tsx      # Active element alignment, dimension & fill properties
│   ├── store/
│   │   ├── canvasSlice.ts        # Redux state reducer (elements, brand kits, undo/redo stack)
│   │   └── index.ts              # Store configure definition
│   ├── types/
│   │   └── canvas.ts             # Element, BrandKit, Comment & Collaborator typescript interfaces
│   ├── utils/
│   │   └── aiGenerator.ts        # Generative AI pipeline call & Auto-Layout Engine
│   ├── App.tsx                   # Root component routing between dashboard & workspace
│   ├── index.css                 # Global tailwind imports, canvas grid & custom scrollbars
│   └── main.tsx                  # App entry point
├── .env                          # Local environment settings (API key, model configuration)
├── vite.config.ts                # Vite config featuring API proxies for local builds
├── tailwind.config.js            # Tailwind style extensions
└── tsconfig.json                 # TypeScript compiler setup
```

---

## ⚙️ Setup and Installation

### 1. Prerequisite
Ensure [Node.js](https://nodejs.org/) is installed on your computer.

### 2. Configure Environment Variables
Create a `.env` file in the root directory (based on the default setup):
```env
VITE_LLM_API_KEY=your_llm_api_key_here
VITE_LLM_MODEL=your_llm_model_name_here
```

### 3. Install Dependencies
Run the following command in the project root:
```bash
npm install
```

### 4. Running Locally (Development Server)
Launch the development server:
```bash
npm run dev
```
Open your browser and navigate to `http://localhost:5173` (or the address shown in the terminal).

### 5. Building for Production
To bundle the project for distribution:
```bash
npm run build
```

### 6. Previewing Build
To preview the compiled production build locally:
```bash
npm run preview
```
