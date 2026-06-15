import React, { useState, useRef, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import {
  setElements,
  setSelectedIds,
  setAiGenerating,
  setAiProgress,
  pushHistory
} from '../store/canvasSlice';
import { generateDesignWithAI, MODEL_NAME } from '../utils/aiGenerator';
import type { DeviceType } from '../utils/aiGenerator';
import { Sparkles, Send, Bot, User, Loader2, RefreshCw, Monitor, Tablet, Smartphone, ChevronDown, ChevronUp } from 'lucide-react';

interface ChatMessage {
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
}

export default function AIPromptPanel() {
  const dispatch = useAppDispatch();
  const { brandKit, elements, aiGenerating, aiProgress, aiStatusText } = useAppSelector(state => state.canvas);
  const [prompt, setPrompt]         = useState('');
  const [deviceType, setDeviceType] = useState<DeviceType>('desktop');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([
    {
      sender: 'ai',
      text: `Hello! I am your DesignFlow AI assistant powered by ${MODEL_NAME}. Type a prompt (e.g., 'create a signup screen' or 'make a modern pricing section') and I will generate live, editable vector objects using your active brand kit tokens.`,
      timestamp: 'Now'
    }
  ]);

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, aiStatusText]);

  const handleSendPrompt = async (textToSend: string) => {
    if (!textToSend.trim() || aiGenerating) return;

    const userText = textToSend.trim();
    setPrompt('');
    
    // Add User Message to Chat Log
    setChatHistory(prev => [
      ...prev,
      { sender: 'user', text: userText, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
    ]);

    dispatch(setAiGenerating(true));
    dispatch(setAiProgress({ progress: 10, statusText: 'Analyzing design prompt request...' }));

    try {
      // Run generation pipeline
      const { elements: newElements, isTruncated } = await generateDesignWithAI(
        userText,
        brandKit,
        (status) => {
          dispatch(setAiProgress({ progress: 40, statusText: status }));
        },
        deviceType
      );

      dispatch(setAiProgress({ progress: 90, statusText: 'Rendering layout nodes...' }));
      await new Promise(resolve => setTimeout(resolve, 300));

      dispatch(pushHistory()); // Save undo checkpoint

      // Merge elements (append generated ones to existing canvas)
      // Find the main frame from the new elements and select it
      const frameEl = newElements.find(el => el.type === 'frame');
      
      dispatch(setElements([...elements, ...newElements]));
      if (frameEl) {
        dispatch(setSelectedIds([frameEl.id]));
      }

      setChatHistory(prev => [
        ...prev,
        {
          sender: 'ai',
          text: isTruncated
            ? `⚠️ Partially generated "${frameEl ? frameEl.name : 'elements'}" (the response was cut off due to AI token limits). Showing all completed sections. Try asking for fewer sections if components are missing.`
            : `Successfully generated "${frameEl ? frameEl.name : 'elements'}" matching your brand kit. You can now resize, style, or edit individual text fields on the canvas.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch (err) {
      console.error(err);
      setChatHistory(prev => [
        ...prev,
        {
          sender: 'ai',
          text: "I encountered an error parsing the design specs. Let me try generating a simpler template.",
          timestamp: 'Now'
        }
      ]);
    } finally {
      dispatch(setAiGenerating(false));
      dispatch(setAiProgress({ progress: 0, statusText: '' }));
    }
  };

  const quickPrompts = [
    'Full landing page for SaaS product',
    'E-commerce product listing page',
    'Mobile app onboarding screens',
    'Analytics dashboard full page',
  ];

  const DEVICES: { id: DeviceType; label: string; icon: React.ReactNode; px: number }[] = [
    { id: 'desktop', label: 'Desktop', icon: <Monitor  className="w-3.5 h-3.5" />, px: 1440 },
    { id: 'tablet',  label: 'Tablet',  icon: <Tablet    className="w-3.5 h-3.5" />, px: 768  },
    { id: 'mobile',  label: 'Mobile',  icon: <Smartphone className="w-3.5 h-3.5" />, px: 375  },
  ];

  return (
    <div className={`glass-panel w-96 bg-slate-950 flex flex-col z-10 transition-all duration-300 ${
      isCollapsed 
        ? 'absolute bottom-4 right-[336px] h-14 rounded-xl shadow-2xl border border-slate-900' 
        : 'h-full border-l border-slate-900'
    }`}>
      {/* Panel Header */}
      <div className="p-4 border-b border-slate-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-400 animate-pulse-slow" />
            <span className="font-display font-bold text-sm text-white tracking-wide">{MODEL_NAME} Copilot</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] bg-indigo-500/10 text-indigo-400 font-semibold px-2 py-0.5 rounded border border-indigo-500/20 uppercase tracking-widest">
              Active
            </span>
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="p-1 hover:bg-slate-900 rounded text-slate-400 hover:text-white transition-colors"
              title={isCollapsed ? "Expand Copilot Panel" : "Collapse Copilot Panel"}
            >
              {isCollapsed ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Device Picker */}
        {!isCollapsed && (
          <div className="flex items-center gap-1 bg-slate-900 rounded-xl p-1 mt-3">
          {DEVICES.map(d => (
            <button
              key={d.id}
              onClick={() => setDeviceType(d.id)}
              title={`${d.label} — ${d.px}px wide`}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                deviceType === d.id
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              {d.icon}
              <span className="hidden sm:inline">{d.label}</span>
              <span className={`text-[9px] font-mono ${
                deviceType === d.id ? 'text-indigo-200' : 'text-slate-600'
              }`}>{d.px}</span>
            </button>
          ))}
          </div>
        )}
      </div>

      {/* Chat Messages Log */}
      {!isCollapsed && (
        <div className="flex-1 p-4 overflow-y-auto space-y-4">
          {chatHistory.map((msg, i) => (
            <div
              key={i}
              className={`flex gap-3 max-w-[85%] ${
                msg.sender === 'user' ? 'ml-auto flex-row-reverse' : ''
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 shadow-md ${
                  msg.sender === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-900 border border-slate-800 text-indigo-400'
                }`}
              >
                {msg.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div className="space-y-1">
                <div
                  className={`p-3 rounded-2xl text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-indigo-600 text-white rounded-tr-none shadow-md shadow-indigo-600/10'
                      : 'bg-slate-900/60 border border-slate-900/80 text-slate-300 rounded-tl-none'
                  }`}
                >
                  {msg.text}
                </div>
                <div className={`text-[9px] text-slate-500 ${msg.sender === 'user' ? 'text-right' : ''}`}>
                  {msg.timestamp}
                </div>
              </div>
            </div>
          ))}

          {/* AI Processing Status Overlay */}
          {aiGenerating && (
            <div className="flex gap-3 max-w-[85%]">
              <div className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-indigo-400 flex-shrink-0 animate-spin">
                <RefreshCw className="w-4 h-4" />
              </div>
              <div className="space-y-1.5 flex-1">
                <div className="bg-slate-900/60 border border-slate-900/80 p-3.5 rounded-2xl rounded-tl-none flex flex-col gap-2 shadow-md">
                  <span className="text-xs text-indigo-400 font-semibold animate-pulse">
                    Generating elements...
                  </span>
                  <div className="text-[10px] text-slate-400 font-mono italic truncate">
                    {aiStatusText}
                  </div>
                  {/* Simulated Progress Bar */}
                  <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-indigo-500 to-emerald-400 h-1.5 rounded-full transition-all duration-300 animate-pulse"
                      style={{ width: `${Math.max(20, aiProgress)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>
      )}

      {/* Suggested Quick Actions */}
      {!aiGenerating && !isCollapsed && (
        <div className="p-3 border-t border-slate-900/50 flex flex-wrap gap-1.5 bg-slate-950/40">
          {quickPrompts.map((qp, idx) => (
            <button
              key={idx}
              onClick={() => handleSendPrompt(qp)}
              className="text-[10px] px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-900 hover:border-slate-800 rounded-full text-slate-400 hover:text-slate-200 transition-all font-medium"
            >
              {qp}
            </button>
          ))}
        </div>
      )}

      {/* Input Form Box */}
      {!isCollapsed && (
        <div className="p-4 border-t border-slate-900 bg-slate-950">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendPrompt(prompt);
            }}
            className="flex items-center gap-2 relative"
          >
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={aiGenerating}
              placeholder={`Prompt ${MODEL_NAME} (e.g. 'signup page')`}
              className="flex-1 glass-input rounded-xl px-4 py-3 text-xs text-white placeholder-slate-500 pr-10 focus:ring-1 focus:ring-indigo-500/50 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!prompt.trim() || aiGenerating}
              className="absolute right-2.5 p-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors disabled:opacity-40 disabled:hover:bg-indigo-600 active:scale-95"
            >
              {aiGenerating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
