import React, { useEffect, useState } from 'react';
import { useAppDispatch } from '../store';
import { setActiveTab, setElements } from '../store/canvasSlice';
import { Layout, Plus, FileText, Cpu, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';
import { CanvasElement } from '../types/canvas';
import { MODEL_NAME } from '../utils/aiGenerator';

interface Template {
  id: string;
  name: string;
  description: string;
  type: string;
  elements: CanvasElement[];
}

export default function Dashboard() {
  const dispatch = useAppDispatch();
  const [modelStatus, setModelStatus] = useState<'online' | 'offline' | 'checking'>('checking');

  useEffect(() => {
    // Check llm.codegnan.ai health
    const checkHealth = async () => {
      try {
        const res = await fetch('https://llm.codegnan.ai/health');
        if (res.ok) {
          setModelStatus('online');
        } else {
          setModelStatus('offline');
        }
      } catch (err) {
        // Try fallback proxy check
        try {
          const res = await fetch('/health');
          if (res.ok) {
            setModelStatus('online');
            return;
          }
        } catch (e) {}
        setModelStatus('offline');
      }
    };
    checkHealth();
  }, []);

  const templates: Template[] = [
    {
      id: 'blank',
      name: 'Blank Board',
      description: 'Start with an empty zoomable vector canvas',
      type: 'Custom Canvas',
      elements: []
    },
    {
      id: 'mobile-app',
      name: 'Mobile Onboarding Flow',
      description: 'Mobile screens with predefined dark-theme signup fields',
      type: 'Mobile Screen',
      elements: [
        {
          id: 'frame-mob',
          type: 'frame',
          name: 'Sign In Screen',
          x: 200,
          y: 50,
          width: 320,
          height: 540,
          fill: '#0f172a',
          borderRadius: 24,
          borderWidth: 1,
          borderColor: '#4f46e5'
        },
        {
          id: 'mob-title',
          type: 'text',
          name: 'Header Title',
          x: 30,
          y: 80,
          width: 260,
          height: 35,
          fill: 'transparent',
          text: 'Get Started',
          fontSize: 24,
          fontWeight: '700',
          color: '#ffffff',
          textAlign: 'center',
          parentId: 'frame-mob'
        },
        {
          id: 'mob-btn',
          type: 'button',
          name: 'Google Login',
          x: 30,
          y: 200,
          width: 260,
          height: 48,
          fill: '#4f46e5',
          borderRadius: 12,
          text: 'Continue with Google',
          fontSize: 13,
          fontWeight: '600',
          color: '#ffffff',
          parentId: 'frame-mob'
        }
      ]
    },
    {
      id: 'desktop-hero',
      name: 'Desktop Landing Hero',
      description: 'Figma-style responsive landing page hero layout',
      type: 'Web Layout',
      elements: [
        {
          id: 'frame-hero',
          type: 'frame',
          name: 'Hero Frame',
          x: 50,
          y: 50,
          width: 900,
          height: 500,
          fill: '#ffffff',
          borderRadius: 12,
          borderWidth: 1,
          borderColor: '#e2e8f0'
        },
        {
          id: 'hero-title',
          type: 'text',
          name: 'Title Text',
          x: 60,
          y: 120,
          width: 480,
          height: 80,
          fill: 'transparent',
          text: 'Accelerating Design Cycles',
          fontSize: 36,
          fontWeight: '700',
          color: '#0f172a',
          parentId: 'frame-hero'
        },
        {
          id: 'hero-btn',
          type: 'button',
          name: 'CTA Button',
          x: 60,
          y: 240,
          width: 160,
          height: 46,
          fill: '#6366f1',
          borderRadius: 8,
          text: 'Request Demo',
          fontSize: 13,
          fontWeight: '600',
          color: '#ffffff',
          parentId: 'frame-hero'
        }
      ]
    }
  ];

  const handleLaunch = (tpl: Template) => {
    dispatch(setElements(tpl.elements));
    dispatch(setActiveTab('editor'));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col relative overflow-hidden font-sans">
      {/* Decorative gradients */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-indigo-500/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-emerald-500/10 rounded-full blur-[150px] pointer-events-none" />

      {/* Top Navbar */}
      <header className="h-16 px-8 flex items-center justify-between border-b border-slate-900 bg-slate-950/80 backdrop-blur-md z-10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Layout className="w-5 h-5 text-white" />
          </div>
          <span className="font-display font-bold text-lg tracking-wide bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
            DesignFlow <span className="text-indigo-400 font-medium text-sm px-1.5 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 ml-1">AI</span>
          </span>
        </div>

        <div className="flex items-center gap-4">
          {/* Model status indicator */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/60 border border-slate-800 text-xs text-slate-300">
            <Cpu className="w-3.5 h-3.5 text-indigo-400" />
            <span>{MODEL_NAME} Inference:</span>
            {modelStatus === 'checking' && (
              <span className="flex items-center gap-1 text-slate-400">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-pulse" />
                checking...
              </span>
            )}
            {modelStatus === 'online' && (
              <span className="flex items-center gap-1 text-emerald-400 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                ONLINE
              </span>
            )}
            {modelStatus === 'offline' && (
              <span className="flex items-center gap-1 text-amber-500 font-medium">
                <AlertTriangle className="w-3.5 h-3.5" />
                OFFLINE (Fallback Active)
              </span>
            )}
          </div>
          <button
            onClick={() => handleLaunch(templates[0])}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-lg text-sm transition-all shadow-md shadow-indigo-600/25 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            New Canvas
          </button>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-8 py-12 flex flex-col justify-center z-10">
        <div className="text-center max-w-3xl mx-auto mb-16 animate-slide-up">
          <span className="text-xs uppercase font-semibold tracking-widest text-indigo-400 bg-indigo-500/10 px-3 py-1 rounded-full border border-indigo-500/20">
            Next-Gen Collaborative Vector Editor
          </span>
          <h1 className="text-5xl md:text-6xl font-display font-extrabold tracking-tight mt-6 mb-6">
            Where Vector Design Meets <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-emerald-400 bg-clip-text text-transparent">{MODEL_NAME === 'gemma4' ? 'Gemma 4 AI' : `${MODEL_NAME.charAt(0).toUpperCase() + MODEL_NAME.slice(1)} AI`}</span>
          </h1>
          <p className="text-lg text-slate-400 leading-relaxed">
            Create layouts, apply brand system design tokens, collaborate in real time with active cursors, and export clean React + Tailwind component code instantly.
          </p>
        </div>

        {/* Start Card / Template Grid */}
        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto w-full mb-12">
          {templates.map((tpl, i) => (
            <div
              key={tpl.id}
              onClick={() => handleLaunch(tpl)}
              className="group cursor-pointer bg-slate-900/40 hover:bg-slate-900/80 border border-slate-900 hover:border-indigo-500/40 rounded-2xl p-6 transition-all duration-300 flex flex-col justify-between hover:shadow-xl hover:shadow-indigo-500/5 hover:-translate-y-1 relative overflow-hidden"
              style={{ animationDelay: `${i * 100}ms` }}
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center mb-6 group-hover:bg-indigo-600/10 group-hover:text-indigo-400 transition-colors">
                  {tpl.id === 'blank' ? (
                    <Plus className="w-5 h-5 text-slate-400 group-hover:text-indigo-400" />
                  ) : (
                    <FileText className="w-5 h-5 text-slate-400 group-hover:text-indigo-400" />
                  )}
                </div>
                <h3 className="font-display font-semibold text-lg mb-2 text-white">
                  {tpl.name}
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed mb-4">
                  {tpl.description}
                </p>
              </div>
              <div className="flex items-center justify-between mt-4">
                <span className="text-xs font-semibold px-2.5 py-1 rounded bg-slate-800/80 text-slate-400 uppercase tracking-wider group-hover:bg-indigo-500/10 group-hover:text-indigo-400 transition-colors">
                  {tpl.type}
                </span>
                <span className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <ArrowRight className="w-4 h-4 text-indigo-400" />
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Stats footer info */}
        <div className="text-center mt-8 text-xs text-slate-500 border-t border-slate-900/60 pt-8 max-w-md mx-auto">
          Connected model: <code className="text-indigo-400 font-mono">{MODEL_NAME}</code> via vLLM inference server. Supported context size: 32K tokens.
        </div>
      </main>
    </div>
  );
}
