import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { CanvasElement, BrandKit, Comment, Collaborator } from '../types/canvas';

interface CanvasState {
  elements: CanvasElement[];
  selectedIds: string[];
  zoom: number;
  panX: number;
  panY: number;
  brandKit: BrandKit;
  brandKits: BrandKit[];
  comments: Comment[];
  collaborators: Collaborator[];
  past: CanvasElement[][];
  future: CanvasElement[][];
  activeTab: 'dashboard' | 'editor';
  aiGenerating: boolean;
  aiProgress: number;
  aiStatusText: string;
}

const DEFAULT_BRAND_KITS: BrandKit[] = [
  {
    id: 'sleek-dark',
    name: 'Sleek Dark Finance',
    primaryColor: '#6366f1', // Indigo
    secondaryColor: '#10b981', // Emerald
    accentColor: '#f59e0b', // Amber
    backgroundColor: '#0f172a', // Slate 900
    cardColor: '#1e293b', // Slate 800
    textColor: '#f8fafc', // Slate 50
    borderRadius: 12,
    padding: 16,
    fontFamily: 'Outfit'
  },
  {
    id: 'vibrant-fitness',
    name: 'Vibrant Fitness',
    primaryColor: '#ff4757', // Coral Red
    secondaryColor: '#2ed573', // Green
    accentColor: '#ffa502', // Orange
    backgroundColor: '#ffffff',
    cardColor: '#f1f2f6',
    textColor: '#2f3542',
    borderRadius: 24,
    padding: 20,
    fontFamily: 'Inter'
  },
  {
    id: 'neo-brutalist',
    name: 'Neo-Brutalist Tech',
    primaryColor: '#ff007f', // Deep Pink
    secondaryColor: '#00f0ff', // Cyan
    accentColor: '#ffff00', // Yellow
    backgroundColor: '#f5f5f5',
    cardColor: '#ffffff',
    textColor: '#000000',
    borderRadius: 0,
    padding: 12,
    fontFamily: 'monospace'
  }
];

const MODEL_NAME = import.meta.env.VITE_LLM_MODEL || 'gemma4';

const SEED_ELEMENTS: CanvasElement[] = [
  {
    id: 'frame-1',
    type: 'frame',
    name: 'Desktop Landing Page',
    x: 50,
    y: 50,
    width: 900,
    height: 550,
    fill: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    layoutMode: 'none'
  },
  {
    id: 'text-hero-title',
    type: 'text',
    name: 'Hero Title',
    x: 80,
    y: 120,
    width: 450,
    height: 90,
    fill: 'transparent',
    text: 'Design Beautiful UIs with Generative AI Speed',
    fontSize: 32,
    fontWeight: '700',
    color: '#0f172a',
    parentId: 'frame-1'
  },
  {
    id: 'text-hero-desc',
    type: 'text',
    name: 'Hero Description',
    x: 80,
    y: 230,
    width: 420,
    height: 60,
    fill: 'transparent',
    text: `Connect ${MODEL_NAME} models directly to your custom brand kits, and export responsive React code in seconds.`,
    fontSize: 16,
    fontWeight: '400',
    color: '#475569',
    parentId: 'frame-1'
  },
  {
    id: 'btn-get-started',
    type: 'button',
    name: 'Get Started Button',
    x: 80,
    y: 320,
    width: 160,
    height: 48,
    fill: '#6366f1',
    borderRadius: 12,
    text: 'Get Started for Free',
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
    parentId: 'frame-1'
  },
  {
    id: 'btn-watch-demo',
    type: 'button',
    name: 'Watch Demo Button',
    x: 260,
    y: 320,
    width: 140,
    height: 48,
    fill: '#f1f5f9',
    borderRadius: 12,
    text: 'Watch Demo',
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    parentId: 'frame-1'
  },
  {
    id: 'hero-image-placeholder',
    type: 'rectangle',
    name: 'Hero Visual Card',
    x: 560,
    y: 100,
    width: 280,
    height: 350,
    fill: '#eef2ff',
    borderRadius: 16,
    borderColor: '#c7d2fe',
    borderWidth: 2,
    parentId: 'frame-1'
  },
  {
    id: 'hero-inner-circle',
    type: 'ellipse',
    name: 'Decorative Circle',
    x: 80,
    y: 110,
    width: 120,
    height: 120,
    fill: '#818cf8',
    opacity: 0.15,
    parentId: 'hero-image-placeholder'
  },
  {
    id: 'hero-inner-text',
    type: 'text',
    name: 'Card Badge Text',
    x: 30,
    y: 280,
    width: 220,
    height: 40,
    fill: 'transparent',
    text: 'DesignFlow Canvas MVP',
    fontSize: 14,
    fontWeight: '600',
    color: '#4f46e5',
    textAlign: 'center',
    parentId: 'hero-image-placeholder'
  },
  // Mobile Login Frame
  {
    id: 'frame-2',
    type: 'frame',
    name: 'Mobile Sign In',
    x: 1000,
    y: 50,
    width: 320,
    height: 550,
    fill: '#0f172a',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#334155',
    layoutMode: 'none'
  },
  {
    id: 'mobile-title',
    type: 'text',
    name: 'Mobile Title',
    x: 30,
    y: 80,
    width: 260,
    height: 40,
    fill: 'transparent',
    text: 'Welcome back',
    fontSize: 24,
    fontWeight: '700',
    color: '#f8fafc',
    textAlign: 'center',
    parentId: 'frame-2'
  },
  {
    id: 'mobile-desc',
    type: 'text',
    name: 'Mobile Subtitle',
    x: 30,
    y: 125,
    width: 260,
    height: 40,
    fill: 'transparent',
    text: 'Enter your credentials to access your account',
    fontSize: 13,
    fontWeight: '400',
    color: '#94a3b8',
    textAlign: 'center',
    parentId: 'frame-2'
  },
  {
    id: 'input-email',
    type: 'input',
    name: 'Email Input Field',
    x: 30,
    y: 200,
    width: 260,
    height: 45,
    fill: '#1e293b',
    borderRadius: 8,
    text: 'name@example.com',
    color: '#94a3b8',
    parentId: 'frame-2'
  },
  {
    id: 'input-pass',
    type: 'input',
    name: 'Password Input Field',
    x: 30,
    y: 265,
    width: 260,
    height: 45,
    fill: '#1e293b',
    borderRadius: 8,
    text: '••••••••••••',
    color: '#64748b',
    parentId: 'frame-2'
  },
  {
    id: 'btn-signin',
    type: 'button',
    name: 'Sign In CTA Button',
    x: 30,
    y: 350,
    width: 260,
    height: 45,
    fill: '#6366f1',
    borderRadius: 8,
    text: 'Continue with Email',
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
    parentId: 'frame-2'
  }
];

const SEED_COMMENTS: Comment[] = [
  {
    id: 'comm-1',
    elementId: 'btn-get-started',
    x: 230,
    y: 330,
    author: 'Sarah Jenkins',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=64&q=80',
    text: 'Should we change this button background to the brand primary color?',
    timestamp: '10 mins ago',
    resolved: false
  },
  {
    id: 'comm-2',
    x: 600,
    y: 450,
    author: 'Alex Carter',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=64&q=80',
    text: 'The card rounded corner looks perfect, fits our modern guidelines.',
    timestamp: '2 hours ago',
    resolved: false
  }
];

const SEED_COLLABORATORS: Collaborator[] = [
  {
    id: 'collab-1',
    name: 'Sarah (UX)',
    color: '#10b981',
    x: 350,
    y: 220
  },
  {
    id: 'collab-2',
    name: 'Alex (PM)',
    color: '#ff7a00',
    x: 880,
    y: 410
  }
];

const initialState: CanvasState = {
  elements: SEED_ELEMENTS,
  selectedIds: [],
  zoom: 1.0,
  panX: 0,
  panY: 0,
  brandKit: DEFAULT_BRAND_KITS[0],
  brandKits: DEFAULT_BRAND_KITS,
  comments: SEED_COMMENTS,
  collaborators: SEED_COLLABORATORS,
  past: [],
  future: [],
  activeTab: 'dashboard',
  aiGenerating: false,
  aiProgress: 0,
  aiStatusText: ''
};

const canvasSlice = createSlice({
  name: 'canvas',
  initialState,
  reducers: {
    setActiveTab: (state, action: PayloadAction<'dashboard' | 'editor'>) => {
      state.activeTab = action.payload;
    },
    pushHistory: (state) => {
      state.past.push(JSON.parse(JSON.stringify(state.elements)));
      state.future = [];
      if (state.past.length > 30) {
        state.past.shift();
      }
    },
    undo: (state) => {
      if (state.past.length > 0) {
        const prev = state.past.pop()!;
        state.future.push(JSON.parse(JSON.stringify(state.elements)));
        state.elements = prev;
      }
    },
    redo: (state) => {
      if (state.future.length > 0) {
        const next = state.future.pop()!;
        state.past.push(JSON.parse(JSON.stringify(state.elements)));
        state.elements = next;
      }
    },
    setElements: (state, action: PayloadAction<CanvasElement[]>) => {
      state.elements = action.payload;
    },
    addElement: (state, action: PayloadAction<CanvasElement>) => {
      state.elements.push(action.payload);
      state.selectedIds = [action.payload.id];
    },
    updateElement: (state, action: PayloadAction<{ id: string; updates: Partial<CanvasElement> }>) => {
      const idx = state.elements.findIndex(el => el.id === action.payload.id);
      if (idx !== -1) {
        state.elements[idx] = {
          ...state.elements[idx],
          ...action.payload.updates
        };
      }
    },
    deleteSelected: (state) => {
      if (state.selectedIds.length === 0) return;
      
      const idsToDelete = new Set<string>();
      
      const collectChildren = (parentId: string) => {
        state.elements.forEach(el => {
          if (el.parentId === parentId) {
            idsToDelete.add(el.id);
            collectChildren(el.id);
          }
        });
      };
      
      state.selectedIds.forEach(id => {
        idsToDelete.add(id);
        collectChildren(id);
      });
      
      state.elements = state.elements.filter(el => !idsToDelete.has(el.id));
      state.selectedIds = [];
    },
    setSelectedIds: (state, action: PayloadAction<string[]>) => {
      state.selectedIds = action.payload;
    },
    clearSelection: (state) => {
      state.selectedIds = [];
    },
    setZoom: (state, action: PayloadAction<number>) => {
      state.zoom = Math.max(0.1, Math.min(4.0, action.payload));
    },
    setPan: (state, action: PayloadAction<{ x: number; y: number }>) => {
      state.panX = action.payload.x;
      state.panY = action.payload.y;
    },
    selectBrandKit: (state, action: PayloadAction<string>) => {
      const kit = state.brandKits.find(k => k.id === action.payload);
      if (kit) {
        state.brandKit = kit;
        
        // Propagate brand kit colors to design elements if matching naming conventions
        state.elements = state.elements.map(el => {
          if (el.type === 'frame') {
            // update frame backgrounds
            if (el.id === 'frame-2') {
              return { ...el, fill: kit.backgroundColor, borderColor: kit.primaryColor };
            }
            return el;
          }
          if (el.type === 'button') {
            return {
              ...el,
              fill: kit.primaryColor,
              borderRadius: kit.borderRadius,
              color: '#ffffff'
            };
          }
          if (el.type === 'input') {
            return {
              ...el,
              fill: kit.id === 'sleek-dark' ? '#1e293b' : '#f1f2f6',
              borderRadius: kit.borderRadius,
              color: kit.textColor
            };
          }
          if (el.type === 'text') {
            if (el.name.toLowerCase().includes('title')) {
              return { ...el, color: kit.textColor };
            }
            if (el.name.toLowerCase().includes('desc') || el.name.toLowerCase().includes('subtitle')) {
              return { ...el, color: kit.id === 'sleek-dark' ? '#94a3b8' : '#64748b' };
            }
          }
          return el;
        });
      }
    },
    updateBrandKitTokens: (state, action: PayloadAction<Partial<BrandKit>>) => {
      state.brandKit = {
        ...state.brandKit,
        ...action.payload
      };
      // Propagate changes
      const kit = state.brandKit;
      state.elements = state.elements.map(el => {
        if (el.type === 'button') {
          return { ...el, fill: kit.primaryColor, borderRadius: kit.borderRadius };
        }
        if (el.type === 'frame' && el.id === 'frame-2') {
          return { ...el, fill: kit.backgroundColor };
        }
        return el;
      });
    },
    addComment: (state, action: PayloadAction<Comment>) => {
      state.comments.push(action.payload);
    },
    resolveComment: (state, action: PayloadAction<string>) => {
      const comm = state.comments.find(c => c.id === action.payload);
      if (comm) {
        comm.resolved = true;
      }
    },
    updateCollaboratorCursor: (state, action: PayloadAction<{ id: string; x: number; y: number }>) => {
      const col = state.collaborators.find(c => c.id === action.payload.id);
      if (col) {
        col.x = action.payload.x;
        col.y = action.payload.y;
      }
    },
    setAiGenerating: (state, action: PayloadAction<boolean>) => {
      state.aiGenerating = action.payload;
    },
    setAiProgress: (state, action: PayloadAction<{ progress: number; statusText: string }>) => {
      state.aiProgress = action.payload.progress;
      state.aiStatusText = action.payload.statusText;
    }
  }
});

export const {
  setActiveTab,
  pushHistory,
  undo,
  redo,
  setElements,
  addElement,
  updateElement,
  deleteSelected,
  setSelectedIds,
  clearSelection,
  setZoom,
  setPan,
  selectBrandKit,
  updateBrandKitTokens,
  addComment,
  resolveComment,
  updateCollaboratorCursor,
  setAiGenerating,
  setAiProgress
} = canvasSlice.actions;

export default canvasSlice.reducer;
