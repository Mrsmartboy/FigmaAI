import React, { useState } from 'react';
import { Provider } from 'react-redux';
import { store, useAppDispatch, useAppSelector } from './store';
import { setActiveTab, undo, redo } from './store/canvasSlice';
import Dashboard from './components/Dashboard';
import LeftSidebar from './components/LeftSidebar';
import Canvas from './components/Canvas';
import RightSidebar from './components/RightSidebar';
import HandoffPanel from './components/HandoffPanel';
import AIPromptPanel from './components/AIPromptPanel';
import {
  ChevronLeft,
  Undo2,
  Redo2,
  Eye,
  Sliders,
  Code,
  Share2,
  Play
} from 'lucide-react';

function MainAppContent() {
  const dispatch = useAppDispatch();
  const { activeTab, brandKit, past, future } = useAppSelector(state => state.canvas);
  const [rightTab, setRightTab] = useState<'design' | 'code'>('design');
  const [showUI, setShowUI] = useState(true);

  if (activeTab === 'dashboard') {
    return <Dashboard />;
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-950 font-sans text-slate-100 select-none">
      {/* Editor Top Bar Header */}
      <header className="h-14 border-b border-slate-900 bg-slate-950 px-6 flex items-center justify-between flex-shrink-0 z-20 shadow-md">
        {/* Left Side: Back & File Name */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => dispatch(setActiveTab('dashboard'))}
            className="p-1.5 hover:bg-slate-900 rounded-lg text-slate-400 hover:text-slate-200 transition-colors border border-slate-900 hover:border-slate-800"
            title="Go to Dashboard"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          
          <div className="h-4 w-px bg-slate-900" />
          
          <div>
            <span className="text-xs font-semibold text-white tracking-wide">DesignFlow Workspace</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 cursor-pulse-element" />
              <span className="text-[10px] text-slate-500 font-mono">Autosaved to Cloud</span>
            </div>
          </div>
        </div>

        {/* Center Side: History Actions & Brand Badge */}
        <div className="flex items-center gap-3">
          <div className="flex bg-slate-900/60 border border-slate-900 rounded-lg p-0.5">
            <button
              onClick={() => dispatch(undo())}
              disabled={past.length === 0}
              className="p-1.5 hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent rounded text-slate-400 hover:text-white transition-colors"
              title="Undo Action"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => dispatch(redo())}
              disabled={future.length === 0}
              className="p-1.5 hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent rounded text-slate-400 hover:text-white transition-colors"
              title="Redo Action"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>
          
          <div className="text-[10px] text-slate-500 font-semibold px-2.5 py-1 bg-slate-900/60 border border-slate-900 rounded-lg">
            Active System: <span className="text-indigo-400">{brandKit.name}</span>
          </div>
        </div>

        {/* Right Side: Multiplayer Active & Share Actions */}
        <div className="flex items-center gap-4">
          {/* Active Player Avatars */}
          <div className="flex -space-x-2.5 overflow-hidden">
            <img
              className="inline-block h-6.5 w-6.5 rounded-full ring-2 ring-slate-950 object-cover"
              src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=64&q=80"
              alt="Sarah"
              title="Sarah Jenkins (Collaborator)"
            />
            <img
              className="inline-block h-6.5 w-6.5 rounded-full ring-2 ring-slate-950 object-cover"
              src="https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=64&q=80"
              alt="Alex"
              title="Alex Carter (Collaborator)"
            />
            <div className="h-6.5 w-6.5 rounded-full bg-indigo-600 ring-2 ring-slate-950 flex items-center justify-center text-[9px] font-bold text-white">
              +1
            </div>
          </div>

          <button
            onClick={() => setShowUI(!showUI)}
            className={`flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-xs font-semibold transition-all active:scale-95 ${
              showUI 
                ? 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700' 
                : 'bg-indigo-600 border-indigo-500 text-white hover:bg-indigo-500 shadow-lg shadow-indigo-600/15'
            }`}
            title={showUI ? "Enter Preview Mode (Hide Editor UI)" : "Exit Preview Mode (Show Editor UI)"}
          >
            <Eye className="w-3.5 h-3.5" />
            {showUI ? 'Preview' : 'Edit Mode'}
          </button>

          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-semibold transition-all active:scale-95">
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>
        </div>
      </header>

      {/* Editor Body Panels */}
      <main className="flex-1 flex overflow-hidden">
        {/* Left Side: Outlines & Component Assets */}
        {showUI && <LeftSidebar />}

        {/* Center: Interactive Zoom/Pan Grid Canvas */}
        <Canvas />

        {/* Right: AI Assistant Panel */}
        {showUI && <AIPromptPanel />}

        {/* Right Sidebar: Combined Properties & Inspect Tabs */}
        {showUI && (
          <div className="w-80 border-l border-slate-900 bg-slate-950 flex flex-col h-full flex-shrink-0">
            <div className="flex border-b border-slate-900">
              <button
                onClick={() => setRightTab('design')}
                className={`flex-1 py-3 text-xs font-semibold tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                  rightTab === 'design'
                    ? 'text-indigo-400 border-b-2 border-indigo-500 bg-slate-900/20'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                Design Properties
              </button>
              <button
                onClick={() => setRightTab('code')}
                className={`flex-1 py-3 text-xs font-semibold tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                  rightTab === 'code'
                    ? 'text-indigo-400 border-b-2 border-indigo-500 bg-slate-900/20'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <Code className="w-3.5 h-3.5" />
                Inspect Code
              </button>
            </div>

            <div className="flex-1 overflow-hidden">
              {rightTab === 'design' ? <RightSidebar /> : <HandoffPanel />}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <MainAppContent />
    </Provider>
  );
}
