/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI } from "@google/genai";
import { 
  Camera, 
  Video, 
  Sparkles, 
  Download, 
  History, 
  Settings2, 
  Loader2, 
  ChevronRight,
  Maximize2,
  Trash2,
  RefreshCw,
  Image as ImageIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Initialize Gemini API
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

type GenerationType = 'image' | 'video';

interface Generation {
  id: string;
  type: GenerationType;
  prompt: string;
  url: string;
  status: 'pending' | 'completed' | 'failed';
  timestamp: number;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<GenerationType>('image');
  const [prompt, setPrompt] = useState('');
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Advanced parameters
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [resolution, setResolution] = useState('1080p');

  // Preview state
  const [selectedGen, setSelectedGen] = useState<Generation | null>(null);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    
    setIsGenerating(true);
    setError(null);
    const newId = Math.random().toString(36).substring(7);
    
    const pendingGen: Generation = {
      id: newId,
      type: activeTab,
      prompt,
      url: '',
      status: 'pending',
      timestamp: Date.now(),
    };
    
    setGenerations(prev => [pendingGen, ...prev]);
    setSelectedGen(pendingGen);

    try {
      if (activeTab === 'image') {
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: { parts: [{ text: prompt }] },
          config: {
            imageConfig: {
              aspectRatio: aspectRatio as any,
            }
          }
        });

        const imagePart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        if (imagePart?.inlineData) {
          const url = `data:image/png;base64,${imagePart.inlineData.data}`;
          updateGeneration(newId, url, 'completed');
        } else {
          throw new Error('No image was returned from the model.');
        }
      } else {
        // Video Generation
        const operation = await ai.models.generateVideos({
          model: 'veo-3.1-lite-generate-preview',
          prompt: prompt,
          config: {
            numberOfVideos: 1,
            resolution: resolution as any,
            aspectRatio: aspectRatio as any,
          },
        });

        // Polling video operation
        let completedOperation = operation;
        while (!completedOperation.done) {
          await new Promise(resolve => setTimeout(resolve, 5000));
          completedOperation = await ai.operations.get(operation.name as any);
        }

        if (completedOperation.response) {
          const videoUri = (completedOperation.response as any).video?.uri;
          if (videoUri) {
            updateGeneration(newId, videoUri, 'completed');
          } else {
             throw new Error('Video generation succeeded but no URI returned.');
          }
        } else if (completedOperation.error) {
          throw new Error(String(completedOperation.error.message) || 'Video generation failed.');
        }
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Generation failed. Please check your prompt and try again.');
      updateGeneration(newId, '', 'failed');
    } finally {
      setIsGenerating(false);
    }
  };

  const updateGeneration = (id: string, url: string, status: Generation['status']) => {
    setGenerations(prev => prev.map(g => 
      g.id === id ? { ...g, url, status } : g
    ));
    setSelectedGen(prev => prev?.id === id ? { ...prev, url, status } : prev);
  };

  const deleteGeneration = (id: string) => {
    setGenerations(prev => prev.filter(g => g.id !== id));
    if (selectedGen?.id === id) setSelectedGen(null);
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white font-sans selection:bg-purple-500/30">
      {/* Top Navigation */}
      <header className="border-b border-white/10 px-6 py-4 flex justify-between items-center bg-[#0A0A0A]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/20">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight">VISIONARY</h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-white/40 font-mono">Creative Intelligence</p>
          </div>
        </div>
        
        <nav className="flex bg-white/5 p-1 rounded-full border border-white/10">
          <button 
            onClick={() => setActiveTab('image')}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium transition-all ${activeTab === 'image' ? 'bg-white text-black' : 'text-white/60 hover:text-white'}`}
          >
            <ImageIcon className="w-4 h-4" />
            Images
          </button>
          <button 
            onClick={() => setActiveTab('video')}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium transition-all ${activeTab === 'video' ? 'bg-white text-black' : 'text-white/60 hover:text-white'}`}
          >
            <Video className="w-4 h-4" />
            Videos
          </button>
        </nav>

        <div className="flex gap-2">
           <button className="p-2 text-white/40 hover:text-white transition-colors">
            <History className="w-5 h-5" />
           </button>
           <button className="p-2 text-white/40 hover:text-white transition-colors">
            <Settings2 className="w-5 h-5" />
           </button>
        </div>
      </header>

      <main className="flex h-[calc(100vh-73px)]">
        {/* Sidebar Controls */}
        <aside className="w-80 border-r border-white/10 p-6 flex flex-col gap-8 overflow-y-auto bg-[#0F0F0F]">
          <section className="space-y-4">
            <label className="text-[10px] uppercase tracking-widest text-white/40 font-bold block">Manifestation Prompt</label>
            <div className="relative group">
              <textarea 
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={activeTab === 'image' ? "Describe the image you want to create..." : "Describe the cinematic video scene..."}
                className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-sm min-h-[160px] resize-none focus:outline-none focus:border-purple-500/50 transition-all placeholder:text-white/20 whitespace-pre-wrap outline-none"
              />
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-purple-500/10 to-blue-500/10 opacity-0 group-focus-within:opacity-100 pointer-events-none transition-opacity" />
            </div>
          </section>

          <section className="space-y-6">
            <div>
              <label className="text-[10px] uppercase tracking-widest text-white/40 font-bold block mb-3">Aspect Ratio</label>
              <div className="grid grid-cols-3 gap-2">
                {['1:1', '16:9', '9:16'].map((ratio) => (
                  <button 
                    key={ratio}
                    onClick={() => setAspectRatio(ratio)}
                    className={`py-2 rounded-lg text-xs border transition-all ${aspectRatio === ratio ? 'border-purple-500 bg-purple-500/10 text-white' : 'border-white/10 bg-white/5 text-white/40 hover:border-white/20'}`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            {activeTab === 'video' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <label className="text-[10px] uppercase tracking-widest text-white/40 font-bold block mb-3">Resolution</label>
                <div className="flex gap-2">
                  {['720p', '1080p'].map((res) => (
                    <button 
                      key={res}
                      onClick={() => setResolution(res)}
                      className={`flex-1 py-2 rounded-lg text-xs border transition-all ${resolution === res ? 'border-purple-500 bg-purple-500/10 text-white' : 'border-white/10 bg-white/5 text-white/40 hover:border-white/20'}`}
                    >
                      {res}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </section>

          <div className="mt-auto pt-6">
            <button 
              onClick={handleGenerate}
              disabled={isGenerating || !prompt.trim()}
              className="w-full bg-white text-black py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-purple-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 shadow-xl shadow-white/5"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  Generate {activeTab === 'image' ? 'Image' : 'Video'}
                </>
              )}
            </button>
            {error && <p className="mt-4 text-red-500 text-xs text-center font-medium bg-red-500/10 p-3 rounded-lg border border-red-500/20">{error}</p>}
          </div>
        </aside>

        {/* Preview Area */}
        <section className="flex-1 overflow-hidden relative flex flex-col">
          {/* Main Stage */}
          <div className="flex-1 flex items-center justify-center p-8 bg-black relative">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white/5 via-transparent to-transparent opacity-50" />
            
            <AnimatePresence mode="wait">
              {!selectedGen ? (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center space-y-6 max-w-sm"
                >
                  <div className="w-20 h-20 bg-white/5 border border-white/10 rounded-3xl mx-auto flex items-center justify-center mb-8 relative">
                    <Sparkles className="w-8 h-8 text-white/20" />
                    <div className="absolute inset-0 animate-pulse bg-purple-500/10 rounded-3xl" />
                  </div>
                  <h2 className="text-2xl font-bold tracking-tight">Your Canvas Awaits</h2>
                  <p className="text-white/40 text-sm leading-relaxed">
                    Transform your words into stunning visual reality. Start by entering a creative prompt in the sidebar.
                  </p>
                </motion.div>
              ) : (
                <motion.div 
                  key={selectedGen.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="relative group w-full h-full flex flex-col items-center justify-center"
                >
                  <div className="relative w-full max-h-full flex items-center justify-center overflow-hidden rounded-2xl shadow-2xl shadow-black/80">
                    {selectedGen.status === 'pending' ? (
                      <div className="flex flex-col items-center gap-6 p-20 text-center">
                        <div className="w-24 h-1 bg-white/10 rounded-full overflow-hidden">
                          <motion.div 
                            className="h-full bg-purple-500"
                            animate={{ x: [-100, 100] }}
                            transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                          />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-white/60 mb-2">Architecting Vision</p>
                          <p className="text-xs text-white/30 font-mono">This may take up to {selectedGen.type === 'video' ? 'few minutes' : 'a few seconds'}</p>
                        </div>
                      </div>
                    ) : selectedGen.status === 'completed' ? (
                      selectedGen.type === 'image' ? (
                        <img 
                          src={selectedGen.url} 
                          alt={selectedGen.prompt}
                          className="max-w-full max-h-[70vh] object-contain rounded-lg shadow-2xl"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <video 
                          src={selectedGen.url} 
                          controls
                          autoPlay
                          loop
                          className="max-w-full max-h-[70vh] rounded-lg shadow-2xl"
                        />
                      )
                    ) : (
                      <div className="text-red-400 p-8 text-center flex flex-col items-center gap-4">
                        <Trash2 className="w-10 h-10 opacity-50" />
                        <p>Manifestation failed</p>
                      </div>
                    )}
                  </div>

                  {selectedGen.status === 'completed' && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-black/80 backdrop-blur-xl border border-white/10 p-2 rounded-full shadow-2xl"
                    >
                      <button className="flex items-center gap-2 px-4 py-2 hover:bg-white/10 rounded-full text-xs font-medium transition-all transition-colors cursor-pointer">
                        <Download className="w-4 h-4" />
                        Extract
                      </button>
                      <div className="w-px h-4 bg-white/10" />
                      <button className="p-2 hover:bg-white/10 rounded-full text-white/40 hover:text-white transition-colors cursor-pointer">
                        <Maximize2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => deleteGeneration(selectedGen.id)}
                        className="p-2 hover:bg-red-500/20 rounded-full text-white/40 hover:text-red-500 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </motion.div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* History Strip */}
          <div className="h-40 bg-[#0F0F0F] border-t border-white/10 p-4 transition-all">
            <div className="flex items-center justify-between mb-4 px-2">
              <h3 className="text-[10px] uppercase tracking-widest text-white/40 font-bold">Generation Reel</h3>
              <p className="text-[10px] font-mono text-white/20">{generations.length} assets</p>
            </div>
            <div className="flex gap-4 overflow-x-auto pb-4 custom-scrollbar">
              {generations.map((gen) => (
                <button
                  key={gen.id}
                  onClick={() => setSelectedGen(gen)}
                  className={`relative flex-shrink-0 w-24 aspect-square rounded-xl overflow-hidden border-2 transition-all group ${selectedGen?.id === gen.id ? 'border-purple-500 scale-95 ring-4 ring-purple-500/10' : 'border-transparent hover:border-white/20'}`}
                >
                  {gen.status === 'completed' ? (
                    gen.type === 'image' ? (
                      <img src={gen.url} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="w-full h-full bg-white/5 flex items-center justify-center">
                        <Video className="w-6 h-6 text-white/40" />
                      </div>
                    )
                  ) : (
                    <div className="w-full h-full bg-white/5 flex items-center justify-center animate-pulse">
                      <Loader2 className="w-5 h-5 text-white/20 animate-spin" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Maximize2 className="w-4 h-4" />
                  </div>
                  {gen.type === 'video' && (
                    <div className="absolute top-1 right-1 bg-black/60 backdrop-blur-md p-1 rounded-md">
                      <Video className="w-3 h-3 text-white" />
                    </div>
                  )}
                </button>
              ))}
              {generations.length === 0 && (
                <div className="flex items-center justify-center w-full text-white/10 border-2 border-dashed border-white/5 rounded-xl h-24">
                  <span className="text-[10px] uppercase font-bold tracking-widest">Archive Empty</span>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          height: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255,255,255,0.1);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255,255,255,0.2);
        }
      `}</style>
    </div>
  );
}
