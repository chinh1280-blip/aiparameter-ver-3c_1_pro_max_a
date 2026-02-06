
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ZoneView } from './components/ZoneView';
import { SettingsModal } from './components/SettingsModal';
import { Dashboard } from './components/Dashboard';
import { ProcessingState, ProductPreset, ModelConfig, LogEntry, Machine, FIELD_LABELS } from './types';
import { Cpu, Settings, Send, Camera, BarChart3, Box, Layers, RefreshCw, ChevronDown, Search, X, Check } from 'lucide-react';

const DEFAULT_MODELS: ModelConfig[] = [
  { id: 'gemini-3-flash-preview', name: 'Gemini 3.0 Flash' },
  { id: 'gemini-flash-lite-latest', name: 'Gemini Flash Lite' },
  { id: 'gemini-3-pro-preview', name: 'Gemini 3.0 Pro' }
];

const formatAppTimestamp = (date: Date): string => {
  const d = date.getDate().toString().padStart(2, '0');
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const y = date.getFullYear().toString().slice(-2);
  const h = date.getHours().toString().padStart(2, '0');
  const min = date.getMinutes().toString().padStart(2, '0');
  const s = date.getSeconds().toString().padStart(2, '0');
  return `${d}/${m}/${y} ${h}:${min}:${s}`;
};

const App: React.FC = () => {
  const [activeView, setActiveView] = useState<'capture' | 'dashboard'>('capture');
  const [activeZoneId, setActiveZoneId] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>('gemini-3-flash-preview');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [customModels, setCustomModels] = useState<ModelConfig[]>([]);
  const [fieldLabels, setFieldLabels] = useState<Record<string, string>>(FIELD_LABELS);

  const [googleSheetUrl, setGoogleSheetUrl] = useState('');
  const [presets, setPresets] = useState<ProductPreset[]>([]);
  const [historicalLogs, setHistoricalLogs] = useState<LogEntry[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [currentMachineId, setCurrentMachineId] = useState<string | null>(null);
  const [currentPresetId, setCurrentPresetId] = useState<string | null>(null);
  
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [data, setData] = useState<Record<string, any>>({});
  const [uiState, setUiState] = useState<Record<string, ProcessingState>>({});
  const [isUploading, setIsUploading] = useState(false);
  
  const [productSearch, setProductSearch] = useState('');
  const [showProductDropdown, setShowProductDropdown] = useState(false);

  const availableModels = useMemo(() => [...DEFAULT_MODELS, ...customModels], [customModels]);

  const currentMachine = useMemo(() => 
    machines.find(m => m.id === currentMachineId) || null, 
  [currentMachineId, machines]);

  const currentPreset = useMemo(() => 
    presets.find(p => p.id === currentPresetId) || null,
  [currentPresetId, presets]);

  const filteredPresets = useMemo(() => {
    if (!currentMachineId) return [];
    return presets
      .filter(p => p.machineId === currentMachineId)
      .filter(p => 
        p.productName.toLowerCase().includes(productSearch.toLowerCase()) || 
        p.structure.toLowerCase().includes(productSearch.toLowerCase())
      );
  }, [presets, currentMachineId, productSearch]);

  const fetchAllData = useCallback(async () => {
    if (!googleSheetUrl) return;
    setIsRefreshing(true);
    try {
      const response = await fetch(`${googleSheetUrl}${googleSheetUrl.includes('?') ? '&' : '?'}action=sync&t=${Date.now()}`);
      if (response.ok) {
        const resData = await response.json();
        if (resData.presets) setPresets(resData.presets);
        if (resData.logs) setHistoricalLogs(resData.logs);
        if (resData.machines) setMachines(resData.machines);
        if (resData.labels && typeof resData.labels === 'object') {
          // Kết hợp nhãn từ Cloud, Cloud ghi đè Local
          setFieldLabels(prev => ({ ...prev, ...resData.labels }));
        }
      }
    } catch (error) {
      console.error("Sync error:", error);
    } finally { setIsRefreshing(false); }
  }, [googleSheetUrl]);

  useEffect(() => {
    const savedUrl = localStorage.getItem('googleSheetUrl');
    const savedMachineId = localStorage.getItem('currentMachineId');
    const savedLabels = localStorage.getItem('customFieldLabels');
    if (savedUrl) setGoogleSheetUrl(savedUrl);
    if (savedMachineId) setCurrentMachineId(savedMachineId);
    if (savedLabels) {
      try {
        setFieldLabels(prev => ({ ...prev, ...JSON.parse(savedLabels) }));
      } catch(e) {}
    }
  }, []);

  useEffect(() => {
    if (googleSheetUrl) fetchAllData();
  }, [googleSheetUrl, fetchAllData]);

  useEffect(() => {
    if (currentMachineId) localStorage.setItem('currentMachineId', currentMachineId);
  }, [currentMachineId]);

  useEffect(() => {
    localStorage.setItem('customFieldLabels', JSON.stringify(fieldLabels));
  }, [fieldLabels]);

  const handleMachineChange = (id: string) => {
    setCurrentMachineId(id);
    setCurrentPresetId(null);
    setActiveZoneId(null);
    setData({});
    setUiState({});
    setProductSearch('');
  };

  const handleSelectPreset = (pId: string) => {
    setCurrentPresetId(pId || null);
    setProductSearch('');
    setShowProductDropdown(false);
  };

  const handleSaveLabelsCloud = async (labels: Record<string, string>) => {
    if (!googleSheetUrl) {
      alert("Chưa cài đặt URL Cloud!");
      return;
    }
    try {
      await fetch(googleSheetUrl, {
        method: 'POST',
        mode: 'no-cors',
        body: JSON.stringify({ action: "save_labels", labels })
      });
      alert("Đã đồng bộ nhãn lên Cloud cho mọi thiết bị!");
    } catch (e) {
      alert("Lỗi đồng bộ nhãn lên Cloud");
    }
  };

  const handleUploadToSheet = async () => {
    if (!googleSheetUrl || !currentMachine) return;
    setIsUploading(true);
    try {
      const payload: any = {
        action: "save_log",
        timestamp: formatAppTimestamp(new Date()),
        model: selectedModel,
        productName: currentPreset?.productName || "No Product",
        structure: currentPreset?.structure || "No Structure",
        machineId: currentMachine.id,
        machineName: currentMachine.name,
      };

      Object.entries(data).forEach(([zoneId, zoneData]) => {
        if (!zoneData) return;
        Object.entries(zoneData).forEach(([key, val]) => {
          payload[key] = val;
          const std = currentPreset?.data?.[key];
          if (std !== undefined) {
             payload[`std_${key}`] = std;
             payload[`diff_${key}`] = parseFloat(((val as number) - std).toFixed(2));
          }
        });
      });

      await fetch(googleSheetUrl, { method: 'POST', mode: 'no-cors', body: JSON.stringify(payload) });
      alert("Đã gửi dữ liệu vào nhật ký " + currentMachine.name);
      setData({});
      setUiState({});
      fetchAllData();
    } catch (e) {
      alert("Lỗi gửi dữ liệu");
    } finally { setIsUploading(false); }
  };

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100 font-sans pb-20 sm:pb-0">
      <header className="bg-slate-900/90 backdrop-blur-xl border-b border-slate-800 sticky top-0 z-[200]">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between h-14">
            <div className={`items-center gap-3 ${activeView === 'dashboard' ? 'hidden sm:flex' : 'flex'}`}>
              <div className="w-10 h-10 bg-gradient-to-tr from-blue-600 to-cyan-400 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
                <Box className="text-white" size={22} />
              </div>
              <div>
                <h1 className="text-sm font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Capture AI</h1>
                <div className="flex items-center gap-1 group cursor-pointer relative">
                   <select 
                    value={currentMachineId || ''} 
                    onChange={(e) => handleMachineChange(e.target.value)}
                    className="appearance-none bg-transparent text-xl font-bold text-white outline-none pr-6 cursor-pointer"
                   >
                     <option value="" className="bg-slate-900">-- Chọn Máy --</option>
                     {machines.map(m => <option key={m.id} value={m.id} className="bg-slate-900">{m.name}</option>)}
                   </select>
                   <ChevronDown size={14} className="text-blue-500 absolute right-0 pointer-events-none" />
                </div>
              </div>
            </div>

            <div className={`flex items-center gap-2 ${activeView === 'dashboard' ? 'w-full sm:w-auto justify-between sm:justify-end' : ''}`}>
               <div className="flex bg-slate-800 p-1 rounded-xl mr-2">
                 <button onClick={() => setActiveView('capture')} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${activeView === 'capture' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}>Chụp ảnh</button>
                 <button onClick={() => setActiveView('dashboard')} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${activeView === 'dashboard' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}>Nhật ký</button>
               </div>
               
               <button 
                onClick={() => setIsSettingsOpen(!isSettingsOpen)} 
                className={`p-2.5 rounded-xl border transition-all active:scale-95 ${isSettingsOpen ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-500/20' : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'}`}
               >
                <Settings size={20} />
               </button>
            </div>
          </div>
          
          {activeView === 'capture' && (
            <div className="mt-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-slate-800/50 pt-3">
              <div className="flex flex-1 items-center gap-3">
                  <div className="relative flex-1">
                    <div className="relative z-[220]">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                        <input 
                          type="text" 
                          placeholder={currentPreset ? `${currentPreset.productName} (${currentPreset.structure})` : "Tìm & Chọn lệnh SP..."} 
                          className={`w-full bg-slate-800/80 border border-slate-700 rounded-xl py-2 pl-9 pr-10 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500 transition-all placeholder:text-slate-400 ${currentPreset ? 'text-blue-400 border-blue-500/50' : 'text-white'}`}
                          value={productSearch}
                          onChange={(e) => { setProductSearch(e.target.value); setShowProductDropdown(true); }}
                          onFocus={() => setShowProductDropdown(true)}
                          autoComplete="off"
                        />
                        {currentPreset && !productSearch && (
                          <button onMouseDown={(e) => { e.preventDefault(); handleSelectPreset(''); }} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-red-400 transition-colors">
                            <X size={14} />
                          </button>
                        )}
                    </div>
                    
                    {showProductDropdown && (
                      <>
                        <div className="fixed inset-0 z-[210] bg-black/20" onMouseDown={() => setShowProductDropdown(false)}></div>
                        
                        <div className="absolute top-full left-0 right-0 mt-2 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-[230] max-h-[60vh] overflow-y-auto custom-scrollbar animate-slide-down ring-1 ring-white/10">
                            {filteredPresets.length > 0 ? (
                              filteredPresets.map(p => (
                                <div 
                                  key={p.id} 
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    handleSelectPreset(p.id);
                                  }}
                                  className={`w-full text-left p-3 hover:bg-blue-600 border-b border-slate-800 last:border-0 transition-colors flex items-center justify-between cursor-pointer group/item ${currentPresetId === p.id ? 'bg-blue-600/20' : ''}`}
                                >
                                  <div className="flex flex-col">
                                    <span className="font-black text-white text-[11px] uppercase tracking-tighter group-hover/item:text-white">{p.productName}</span>
                                    <span className="text-[9px] text-slate-500 font-bold uppercase group-hover/item:text-blue-100">{p.structure}</span>
                                  </div>
                                  {currentPresetId === p.id && <Check size={14} className="text-blue-500" />}
                                </div>
                              ))
                            ) : (
                              <div className="p-4 text-center text-slate-500 text-[10px] font-black uppercase italic">
                                {currentMachineId ? "Không tìm thấy sản phẩm" : "Vui lòng chọn Máy trước"}
                              </div>
                            )}
                            <div className="p-2 border-t border-slate-800 flex justify-center sticky bottom-0 bg-slate-900">
                              <button onMouseDown={(e) => { e.preventDefault(); setShowProductDropdown(false); }} className="text-[9px] font-black text-slate-500 uppercase hover:text-white py-1 w-full">Đóng</button>
                            </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex items-center bg-slate-800/80 rounded-xl p-1 px-2 border border-slate-700/50">
                    <Cpu size={12} className="text-blue-500" />
                    <select value={selectedModel} onChange={(e) => setSelectedModel(e.target.value)} className="bg-transparent text-[10px] font-black uppercase text-slate-300 py-1 px-2 focus:outline-none cursor-pointer">
                      {availableModels.map(m => (<option key={m.id} value={m.id} className="bg-slate-800">{m.name}</option>))}
                    </select>
                  </div>
              </div>

              <div className="flex items-center gap-2">
                  <button 
                    onClick={handleUploadToSheet} 
                    disabled={Object.keys(data).length === 0 || isUploading} 
                    className="w-full sm:w-auto bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800/50 disabled:text-slate-600 text-white px-6 py-2 rounded-xl text-[10px] font-black uppercase shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95"
                  >
                      {isUploading ? <RefreshCw className="animate-spin" size={14}/> : <Send size={14}/>} 
                      Gửi dữ liệu
                  </button>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 relative z-0">
        {activeView === 'capture' ? (
          <>
            {!currentMachine ? (
              <div className="text-center py-20 bg-slate-900 rounded-3xl border border-slate-800 shadow-xl">
                 <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-slate-700">
                    <Box size={32} className="text-slate-600" />
                 </div>
                 <h2 className="text-xl font-bold text-white mb-2 uppercase tracking-tighter">Chưa chọn máy</h2>
                 <p className="text-slate-500 mb-6 text-sm max-w-xs mx-auto">Vui lòng chọn máy vận hành để bắt đầu.</p>
                 <button onClick={() => setIsSettingsOpen(true)} className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-xl font-bold transition-all shadow-lg active:scale-95 uppercase tracking-widest text-xs">Mở Cài Đặt</button>
              </div>
            ) : (
              <>
                <div className="bg-slate-900/50 border border-slate-800 mb-6 rounded-2xl overflow-x-auto no-scrollbar shadow-md p-1">
                  <div className="flex">
                    {currentMachine.zones.map((zone) => (
                      <button 
                        key={zone.id} 
                        onClick={() => setActiveZoneId(zone.id)} 
                        className={`flex-1 min-w-[120px] py-3 px-2 flex flex-col items-center justify-center gap-1.5 rounded-xl transition-all ${activeZoneId === zone.id ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
                      >
                        <div className="relative">
                          <Layers size={18} />
                          {data[zone.id] && <span className={`absolute -top-1 -right-1 w-2.5 h-2.5 bg-green-500 rounded-full border-2 ${activeZoneId === zone.id ? 'border-blue-600' : 'border-slate-900'}`}></span>}
                        </div>
                        <span className="text-[10px] font-black uppercase truncate">{zone.name}</span>
                      </button>
                    ))}
                    {currentMachine.zones.length === 0 && (
                      <div className="w-full py-4 text-center text-xs text-slate-600 font-bold uppercase">Máy chưa có vùng chụp nào</div>
                    )}
                  </div>
                </div>

                {activeZoneId && currentMachine.zones.find(z => z.id === activeZoneId) && (
                  <ZoneView 
                    zone={currentMachine.zones.find(z => z.id === activeZoneId)!}
                    data={data[activeZoneId]} 
                    standardData={currentPreset?.data || {}} 
                    currentPreset={currentPreset} 
                    setData={(d) => setData(prev => ({ ...prev, [activeZoneId]: d }))} 
                    state={uiState[activeZoneId] || { isAnalyzing: false, error: null, imageUrl: null }} 
                    setState={(s) => setUiState(prev => ({ ...prev, [activeZoneId]: s }))} 
                    modelName={selectedModel}
                    fieldLabels={fieldLabels}
                  />
                )}
              </>
            )}
          </>
        ) : (
          <Dashboard logs={historicalLogs} presets={presets} machines={machines} onRefresh={fetchAllData} isRefreshing={isRefreshing} fieldLabels={fieldLabels} />
        )}
      </main>

      <nav className="sm:hidden fixed bottom-0 left-0 right-0 bg-slate-900/90 backdrop-blur-xl border-t border-slate-800 flex items-center justify-around py-4 px-4 z-50">
        <button onClick={() => setActiveView('capture')} className={`flex flex-col items-center gap-1.5 transition-all ${activeView === 'capture' ? 'text-blue-500 scale-110' : 'text-slate-500 opacity-60'}`}>
          <Camera size={26}/>
          <span className="text-[9px] font-black uppercase tracking-widest">Máy ảnh</span>
        </button>
        <div className="w-px h-8 bg-slate-800"></div>
        <button onClick={() => setActiveView('dashboard')} className={`flex flex-col items-center gap-1.5 transition-all ${activeView === 'dashboard' ? 'text-blue-500 scale-110' : 'text-slate-500 opacity-60'}`}>
          <BarChart3 size={26}/>
          <span className="text-[9px] font-black uppercase tracking-widest">Nhật ký</span>
        </button>
      </nav>

      <SettingsModal 
        isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} 
        googleSheetUrl={googleSheetUrl} setGoogleSheetUrl={setGoogleSheetUrl} 
        presets={presets} currentPresetId={currentPresetId} setCurrentPresetId={handleSelectPreset} 
        onRefreshPresets={fetchAllData} isRefreshing={isRefreshing} 
        customModels={customModels} setCustomModels={setCustomModels}
        machines={machines} setMachines={setMachines}
        currentMachineId={currentMachineId} setCurrentMachineId={handleMachineChange}
        fieldLabels={fieldLabels} setFieldLabels={setFieldLabels}
        onSaveLabelsCloud={handleSaveLabelsCloud}
      />
    </div>
  );
};

export default App;
