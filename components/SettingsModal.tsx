
import React, { useState, useEffect, useMemo } from 'react';
import { X, Save, Link, Plus, Trash2, Check, Layers, RefreshCw, Key, BrainCircuit, Eye, EyeOff, Edit3, Trash, Settings2, Box, Info, Search, Copy, Tag } from 'lucide-react';
import { StandardDataMap, ProductPreset, ModelConfig, Machine, ZoneDefinition } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  googleSheetUrl: string;
  setGoogleSheetUrl: (url: string) => void;
  presets: ProductPreset[];
  currentPresetId: string | null;
  setCurrentPresetId: (id: string | null) => void;
  onRefreshPresets: () => Promise<void>;
  isRefreshing: boolean;
  customModels: ModelConfig[];
  setCustomModels: (models: ModelConfig[]) => void;
  machines: Machine[];
  setMachines: (machines: Machine[]) => void;
  currentMachineId: string | null;
  setCurrentMachineId: (id: string | null) => void;
  fieldLabels: Record<string, string>;
  setFieldLabels: (labels: Record<string, string>) => void;
  onSaveLabelsCloud?: (labels: Record<string, string>) => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen, onClose, googleSheetUrl, setGoogleSheetUrl, presets, currentPresetId, setCurrentPresetId, onRefreshPresets, isRefreshing, customModels, setCustomModels,
  machines, setMachines, currentMachineId, setCurrentMachineId, fieldLabels, setFieldLabels, onSaveLabelsCloud
}) => {
  const [activeTab, setActiveTab] = useState<'select' | 'manage' | 'machine' | 'labels' | 'ai' | 'url'>('select');
  const [localUrl, setLocalUrl] = useState(googleSheetUrl);
  
  const [isEditingMachine, setIsEditingMachine] = useState(false);
  const [editMachine, setEditMachine] = useState<Partial<Machine>>({ zones: [] });

  const [newModelName, setNewModelName] = useState('');
  const [newModelId, setNewModelId] = useState('');

  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSavingCloud, setIsSavingCloud] = useState(false);
  const [newProductName, setNewProductName] = useState('');
  const [newStructure, setNewStructure] = useState('');
  const [newData, setNewData] = useState<StandardDataMap>({});
  const [newTolerances, setNewTolerances] = useState<StandardDataMap>({});
  
  const [presetSearch, setPresetSearch] = useState('');
  const [showPresetDropdown, setShowPresetDropdown] = useState(false);

  // For Labels tab
  const [newLabelKey, setNewLabelKey] = useState('');
  const [newLabelVal, setNewLabelVal] = useState('');
  const [isSyncingLabels, setIsSyncingLabels] = useState(false);

  useEffect(() => { setLocalUrl(googleSheetUrl); }, [googleSheetUrl, isOpen]);

  const currentMachineSchemaKeys = useMemo(() => {
    const machine = machines.find(m => m.id === currentMachineId);
    if (!machine) return [];
    const keys = new Set<string>();
    machine.zones.forEach(zone => {
      try {
        const schema = typeof zone.schema === 'string' ? JSON.parse(zone.schema) : zone.schema;
        if (schema.properties) {
          Object.keys(schema.properties).forEach(k => keys.add(k));
        }
      } catch (e) {}
    });
    return Array.from(keys);
  }, [currentMachineId, machines]);

  // Keys that don't have a specific label assigned yet (or any key from current machine)
  const schemaSuggestions = useMemo(() => {
    return currentMachineSchemaKeys;
  }, [currentMachineSchemaKeys]);

  const filteredPresets = useMemo(() => {
    return presets
      .filter(p => p.machineId === currentMachineId)
      .filter(p => 
        p.productName.toLowerCase().includes(presetSearch.toLowerCase()) || 
        p.structure.toLowerCase().includes(presetSearch.toLowerCase())
      );
  }, [presets, currentMachineId, presetSearch]);

  const handleSaveUrl = () => { setGoogleSheetUrl(localUrl); alert("Đã lưu URL!"); };

  const handleAddModel = () => {
    if (!newModelName.trim() || !newModelId.trim()) return;
    setCustomModels([...customModels, { id: newModelId.trim(), name: newModelName.trim() }]);
    setNewModelName(''); setNewModelId('');
  };

  const handleSaveMachine = async () => {
    if (!editMachine.name?.trim()) return;
    const newMachines = [...machines];
    const newMachine: Machine = {
      id: editMachine.id || `m_${Date.now()}`,
      name: editMachine.name.trim(),
      zones: editMachine.zones || []
    };

    if (editMachine.id) {
      const idx = newMachines.findIndex(m => m.id === editMachine.id);
      newMachines[idx] = newMachine;
    } else {
      newMachines.push(newMachine);
    }
    setMachines(newMachines);
    
    if (googleSheetUrl) {
      try {
        await fetch(googleSheetUrl, {
          method: 'POST', mode: 'no-cors',
          body: JSON.stringify({ action: "save_machines", machines: newMachines })
        });
      } catch (e) {}
    }
    setIsEditingMachine(false);
  };

  const addZoneToMachine = () => {
    const zones = [...(editMachine.zones || [])];
    zones.push({ id: `z_${Date.now()}`, name: "Vùng mới", prompt: "", schema: "" });
    setEditMachine({ ...editMachine, zones });
  };

  const updateZone = (idx: number, field: keyof ZoneDefinition, val: string) => {
    const zones = [...(editMachine.zones || [])];
    zones[idx] = { ...zones[idx], [field]: val };
    setEditMachine({ ...editMachine, zones });
  };

  const deleteZone = (idx: number) => {
    const zones = [...(editMachine.zones || [])];
    zones.splice(idx, 1);
    setEditMachine({ ...editMachine, zones });
  };

  const handleEditPreset = (preset: ProductPreset) => {
    setNewProductName(preset.productName); setNewStructure(preset.structure);
    setNewData({ ...preset.data }); setNewTolerances({ ...preset.tolerances || {} });
    setIsEditing(true); setIsCreating(true);
  };

  const handleCopyPreset = (preset: ProductPreset) => {
    setNewProductName(`${preset.productName} (Copy)`); 
    setNewStructure(preset.structure);
    setNewData({ ...preset.data }); 
    setNewTolerances({ ...preset.tolerances || {} });
    setIsEditing(false); 
    setIsCreating(true);
  };

  const handleCreatePreset = async () => {
    if (!newProductName.trim() || !newStructure.trim() || !currentMachineId) { 
      alert("Thiếu thông tin hoặc chưa chọn máy!"); return; 
    }
    setIsSavingCloud(true);
    try {
      await fetch(googleSheetUrl, {
        method: 'POST', mode: 'no-cors',
        body: JSON.stringify({
          action: "save_standard",
          id: isEditing ? presets.find(p => p.productName === newProductName)?.id : undefined,
          productName: newProductName.trim(), 
          structure: newStructure.trim(), 
          data: newData, 
          tolerances: newTolerances, 
          machineId: currentMachineId
        })
      });
      await new Promise(r => setTimeout(r, 1500));
      await onRefreshPresets();
      setIsCreating(false); setIsEditing(false);
      setNewProductName(''); setNewStructure(''); setNewData({}); setNewTolerances({});
    } catch (error) { alert("Lỗi kết nối"); } finally { setIsSavingCloud(false); }
  };

  // Label management
  const handleUpdateLabel = (key: string, val: string) => {
    setFieldLabels({ ...fieldLabels, [key]: val });
  };

  const handleAddLabel = () => {
    if (!newLabelKey.trim()) return;
    setFieldLabels({ ...fieldLabels, [newLabelKey.trim()]: newLabelVal.trim() });
    setNewLabelKey(''); setNewLabelVal('');
  };

  const handleSyncLabelsCloud = async () => {
    if (onSaveLabelsCloud) {
      setIsSyncingLabels(true);
      try {
        await onSaveLabelsCloud(fieldLabels);
      } finally {
        setIsSyncingLabels(false);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[500] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 rounded-3xl border border-slate-700 w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-slate-800 bg-slate-900/50">
          <h2 className="text-xl font-black text-white flex items-center gap-3">
            <Settings2 size={24} className="text-blue-500" />
            CẤU HÌNH HỆ THỐNG
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors p-2 hover:bg-slate-800 rounded-full"><X size={24} /></button>
        </div>
        
        <div className="flex border-b border-slate-800 overflow-x-auto no-scrollbar bg-slate-900/30">
          <TabButton id="select" label="Vận Hành" active={activeTab} onClick={setActiveTab} />
          <TabButton id="machine" label="Máy & Vùng" active={activeTab} onClick={setActiveTab} />
          <TabButton id="manage" label="Bộ Chuẩn" active={activeTab} onClick={setActiveTab} />
          <TabButton id="labels" label="Nhãn" active={activeTab} onClick={setActiveTab} />
          <TabButton id="ai" label="AI Ver" active={activeTab} onClick={setActiveTab} />
          <TabButton id="url" label="Cloud" active={activeTab} onClick={setActiveTab} />
        </div>

        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar bg-slate-950/20">
          {activeTab === 'select' && (
            <div className="space-y-6">
              <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-inner">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">1. Chọn máy đang đứng</label>
                <select value={currentMachineId || ''} onChange={(e) => setCurrentMachineId(e.target.value || null)} className="w-full bg-slate-950 border border-slate-700 rounded-xl p-4 text-white font-bold outline-none focus:ring-2 focus:ring-blue-500/50 transition-all mb-8">
                  <option value="">-- Chọn Máy --</option>
                  {machines.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>

                <div className="flex justify-between items-center mb-3">
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">2. Chọn lệnh sản xuất (Bộ chuẩn)</label>
                  <button onClick={onRefreshPresets} disabled={isRefreshing} className="text-[10px] flex items-center gap-1.5 text-blue-400 font-black uppercase tracking-tighter hover:text-blue-300 transition-colors"><RefreshCw size={12} className={isRefreshing ? "animate-spin" : ""} /> Sync Cloud</button>
                </div>
                
                <div className="relative group">
                   <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                   <input 
                      type="text" 
                      placeholder="Tìm & Chọn sản phẩm..." 
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl py-4 pl-12 pr-4 text-white font-bold outline-none focus:ring-2 focus:ring-blue-500/50"
                      value={presetSearch}
                      onChange={(e) => { setPresetSearch(e.target.value); setShowPresetDropdown(true); }}
                      onFocus={() => setShowPresetDropdown(true)}
                      autoComplete="off"
                   />
                   {showPresetDropdown && (
                     <div className="absolute top-full left-0 right-0 mt-2 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50 max-h-60 overflow-y-auto custom-scrollbar animate-slide-down">
                        {filteredPresets.length > 0 ? (
                          filteredPresets.map(p => (
                            <div 
                              key={p.id} 
                              onMouseDown={() => { setCurrentPresetId(p.id); setPresetSearch(''); setShowPresetDropdown(false); }}
                              className={`w-full text-left p-4 hover:bg-blue-600/20 border-b border-slate-800 last:border-0 transition-colors flex flex-col cursor-pointer ${currentPresetId === p.id ? 'bg-blue-600/10' : ''}`}
                            >
                               <span className="font-black text-white text-sm uppercase">{p.productName}</span>
                               <span className="text-[10px] text-slate-500 font-bold uppercase">{p.structure}</span>
                            </div>
                          ))
                        ) : (
                          <div className="p-4 text-center text-slate-500 text-xs font-bold uppercase">Không tìm thấy sản phẩm</div>
                        )}
                        <div className="p-2 border-t border-slate-800 flex justify-center sticky bottom-0 bg-slate-900">
                          <button onMouseDown={(e) => { e.stopPropagation(); setShowPresetDropdown(false); }} className="text-[9px] font-black text-slate-500 uppercase hover:text-white">Đóng</button>
                        </div>
                     </div>
                   )}
                </div>
                {currentPresetId && (
                  <div className="mt-4 p-4 bg-blue-600/10 border border-blue-500/20 rounded-xl flex items-center justify-between">
                     <div className="flex flex-col">
                        <span className="text-[9px] font-black text-blue-400 uppercase">Đang chọn:</span>
                        <span className="text-sm font-black text-white uppercase">{presets.find(p => p.id === currentPresetId)?.productName}</span>
                     </div>
                     <button onClick={() => setCurrentPresetId(null)} className="p-2 text-slate-400 hover:text-red-400"><X size={16}/></button>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'machine' && (
            <div className="space-y-4">
              {!isEditingMachine ? (
                <>
                  <button onClick={() => { setEditMachine({ zones: [] }); setIsEditingMachine(true); }} className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 transition-all active:scale-95"><Plus size={20} /> Thêm Máy Mới</button>
                  <div className="space-y-3">
                    {machines.map(m => (
                      <div key={m.id} className="p-5 bg-slate-900/50 border border-slate-800 rounded-2xl flex items-center justify-between group hover:border-slate-600 transition-all shadow-sm">
                         <div>
                            <div className="font-black text-white text-lg tracking-tight uppercase">{m.name}</div>
                            <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">{m.zones.length} VÙNG CẤU HÌNH</div>
                         </div>
                         <div className="flex gap-2">
                            <button onClick={() => { setEditMachine(m); setIsEditingMachine(true); }} className="p-3 text-blue-400 hover:bg-blue-400/10 rounded-xl transition-all"><Edit3 size={18} /></button>
                            <button onClick={() => { if(confirm("Xóa máy này?")) setMachines(machines.filter(x => x.id !== m.id)); }} className="p-3 text-red-400 hover:bg-red-400/10 rounded-xl transition-all"><Trash size={18} /></button>
                         </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="space-y-6 animate-fade-in pb-10">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-black text-white uppercase tracking-tighter">{editMachine.id ? "Sửa Máy" : "Thêm Máy Mới"}</h3>
                    <button onClick={() => setIsEditingMachine(false)} className="text-xs font-black text-slate-500 uppercase hover:text-white transition-colors">Hủy</button>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-500 uppercase">Tên Máy (ID)</label>
                    <input type="text" value={editMachine.name || ''} onChange={e => setEditMachine({...editMachine, name: e.target.value})} placeholder="Ví dụ: T06, T07, SLITTER..." className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-white font-bold outline-none focus:ring-2 focus:ring-blue-500/30" />
                  </div>
                  
                  <div className="space-y-4 pt-4 border-t border-slate-800">
                    <div className="flex justify-between items-center">
                      <h4 className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Danh sách Vùng Chụp</h4>
                      <button onClick={addZoneToMachine} className="text-[10px] bg-slate-800 hover:bg-slate-700 px-4 py-2 rounded-lg border border-slate-700 flex items-center gap-2 font-black uppercase text-white transition-all"><Plus size={14}/> Thêm Vùng</button>
                    </div>

                    {editMachine.zones?.map((zone, idx) => (
                      <div key={idx} className="bg-slate-900 border border-slate-800 p-5 rounded-2xl relative group shadow-lg">
                        <button onClick={() => deleteZone(idx)} className="absolute top-4 right-4 p-2 text-red-500 hover:bg-red-500/10 rounded-lg transition-all"><Trash2 size={16}/></button>
                        <div className="space-y-4">
                           <div>
                             <label className="text-[10px] uppercase font-black text-slate-600 mb-1 block">Tên Vùng</label>
                             <input value={zone.name} onChange={e => updateZone(idx, 'name', e.target.value)} placeholder="Ví dụ: Vùng 1: Tốc độ" className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-white text-sm font-bold" />
                           </div>
                           <div>
                             <label className="text-[10px] uppercase font-black text-slate-600 mb-1 block">Gemini Instruction (Prompt)</label>
                             <textarea value={zone.prompt} onChange={e => updateZone(idx, 'prompt', e.target.value)} rows={4} placeholder="Mô tả cách AI nhìn và đọc số..." className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-white text-xs font-mono leading-relaxed" />
                           </div>
                           <div>
                             <label className="text-[10px] uppercase font-black text-slate-600 mb-1 block">Response Schema (JSON)</label>
                             <textarea value={zone.schema} onChange={e => updateZone(idx, 'schema', e.target.value)} rows={4} placeholder='{"type":"OBJECT","properties":{"speed":{"type":"NUMBER"}}}' className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-white text-xs font-mono" />
                           </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button onClick={handleSaveMachine} className="w-full py-4 bg-green-600 hover:bg-green-500 text-white rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-green-500/20 transition-all active:scale-95"><Save size={20}/> Lưu Cấu Hình Máy</button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'manage' && (
            <div className="space-y-4">
              {!currentMachineId ? (
                <div className="text-center py-20 bg-slate-900/30 rounded-3xl border-2 border-dashed border-slate-800">
                  <Box size={48} className="mx-auto mb-4 text-slate-700" />
                  <p className="text-slate-500 font-black uppercase text-xs tracking-widest">Vui lòng chọn Máy vận hành trước</p>
                </div>
              ) : !isCreating ? (
                <>
                  <button onClick={() => { setIsCreating(true); setIsEditing(false); }} className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 transition-all active:scale-95"><Plus size={20} /> Tạo Bộ Chuẩn Mới</button>
                  
                  <div className="relative group mt-4 mb-2">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                    <input 
                      type="text" 
                      placeholder="Tìm kiếm bộ chuẩn..." 
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-xs text-white font-bold outline-none"
                      value={presetSearch}
                      onChange={(e) => setPresetSearch(e.target.value)}
                    />
                  </div>

                  <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
                    {filteredPresets.length === 0 ? (
                      <div className="p-10 text-center text-slate-600 text-xs font-bold">Không có bộ chuẩn nào phù hợp</div>
                    ) : (
                      filteredPresets.map(p => (
                        <div key={p.id} className="p-4 border-b border-slate-800 flex justify-between items-center hover:bg-slate-800/30 transition-colors group">
                          <div className="flex-1">
                            <div className="font-black text-white text-sm uppercase tracking-tight">{p.productName}</div>
                            <div className="text-[10px] text-slate-500 font-bold uppercase">{p.structure}</div>
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => handleCopyPreset(p)} className="p-2 text-cyan-400 hover:bg-cyan-400/10 rounded-lg transition-all" title="Sao chép chuẩn này"><Copy size={16} /></button>
                            <button onClick={() => handleEditPreset(p)} className="p-2 text-slate-400 hover:text-blue-400 hover:bg-blue-400/10 rounded-lg transition-all"><Edit3 size={16} /></button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <div className="space-y-6 animate-fade-in pb-10">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-black text-white uppercase tracking-tighter">{isEditing ? `Sửa: ${newProductName}` : "Thêm Bộ Chuẩn"}</h3>
                    <button onClick={() => { setIsCreating(false); setIsEditing(false); }} className="text-xs font-black text-slate-500 uppercase hover:text-white transition-colors">Hủy</button>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase">Tên Sản Phẩm *</label>
                      <input type="text" value={newProductName} onChange={e => setNewProductName(e.target.value)} placeholder="Tên SP" className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white font-bold outline-none" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase">Cấu Trúc *</label>
                      <input type="text" value={newStructure} onChange={e => setNewStructure(e.target.value)} placeholder="Cấu trúc" className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white font-bold outline-none" />
                    </div>
                  </div>
                  
                  <div className="space-y-4 pt-4 border-t border-slate-800">
                    <div className="flex items-center justify-between">
                       <h4 className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Thông số từ Schema</h4>
                       <span className="text-[9px] font-black text-slate-500 uppercase">MÁY: {machines.find(m => m.id === currentMachineId)?.name}</span>
                    </div>

                    <div className="bg-slate-950/50 p-5 rounded-2xl border border-slate-800">
                       <div className="grid grid-cols-12 gap-3 mb-4 font-black text-[9px] text-slate-600 uppercase tracking-widest border-b border-slate-800 pb-2">
                         <div className="col-span-6">Thông số (Field Key)</div>
                         <div className="col-span-3 text-center">Chuẩn</div>
                         <div className="col-span-3 text-center">Dung sai</div>
                       </div>
                       
                       {currentMachineSchemaKeys.length === 0 ? (
                         <div className="text-center py-4 text-slate-700 text-[10px] font-bold italic">Máy chưa có Schema. Hãy tạo Vùng & Schema trước.</div>
                       ) : (
                         currentMachineSchemaKeys.map(fk => (
                            <div key={fk} className="grid grid-cols-12 items-center gap-3 mb-3">
                               <label className="col-span-6 text-[11px] text-white font-black uppercase truncate">{fieldLabels[fk] || fk}</label>
                               <input type="number" step="0.1" value={newData[fk] ?? ''} onChange={e => setNewData({...newData, [fk]: e.target.value === '' ? undefined : parseFloat(e.target.value)})} className="col-span-3 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs font-mono text-center focus:border-blue-500/50 outline-none" placeholder="0.0" />
                               <input type="number" step="0.1" value={newTolerances[fk] ?? ''} onChange={e => setNewTolerances({...newTolerances, [fk]: e.target.value === '' ? undefined : parseFloat(e.target.value)})} className="col-span-3 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs font-mono text-center focus:border-blue-500/50 outline-none" placeholder="±" />
                            </div>
                         ))
                       )}
                    </div>
                  </div>
                  <button onClick={handleCreatePreset} disabled={isSavingCloud} className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-black uppercase tracking-widest shadow-lg shadow-blue-500/20 transition-all active:scale-95">{isSavingCloud ? "ĐANG LƯU CLOUD..." : "LƯU DỮ LIỆU CHUẨN"}</button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'labels' && (
            <div className="space-y-6 animate-fade-in pb-10">
              <section className="bg-slate-900/50 border border-slate-800 p-6 rounded-3xl">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <Tag size={20} className="text-yellow-400" />
                    <h3 className="text-sm font-black text-white uppercase tracking-widest">Đổi tên hiển thị thông số</h3>
                  </div>
                  <button 
                    onClick={handleSyncLabelsCloud} 
                    disabled={!googleSheetUrl || isSyncingLabels} 
                    className="text-[10px] flex items-center gap-1.5 text-blue-400 font-black uppercase tracking-tighter hover:text-blue-300 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw size={12} className={isSyncingLabels ? "animate-spin" : ""} /> Đồng bộ Cloud
                  </button>
                </div>
                
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 mb-6 space-y-4">
                  <p className="text-[10px] text-slate-500 font-bold uppercase mb-2">Thêm/Sửa Nhãn</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="relative">
                      <input 
                        list="schema-keys-suggestions"
                        type="text" 
                        placeholder="Schema Key" 
                        value={newLabelKey} 
                        onChange={e => setNewLabelKey(e.target.value)} 
                        onFocus={() => {
                           // Triggering datalist display on focus can be platform dependent
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-xs text-white font-mono outline-none focus:ring-1 focus:ring-yellow-500/50" 
                      />
                      <datalist id="schema-keys-suggestions">
                         {schemaSuggestions.map(k => (
                           <option key={k} value={k}>{fieldLabels[k] || ''}</option>
                         ))}
                      </datalist>
                    </div>
                    <input type="text" placeholder="Tên hiển thị" value={newLabelVal} onChange={e => setNewLabelVal(e.target.value)} className="bg-slate-900 border border-slate-700 rounded-lg p-3 text-xs text-white font-bold outline-none focus:ring-1 focus:ring-yellow-500/50" />
                  </div>
                  <button onClick={handleAddLabel} className="w-full py-3 bg-yellow-600 hover:bg-yellow-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg active:scale-95"><Plus size={14} className="inline mr-1"/> Áp dụng nhãn</button>
                </div>

                <div className="space-y-2 max-h-80 overflow-y-auto custom-scrollbar pr-1">
                   {Object.entries(fieldLabels).length === 0 ? (
                     <div className="text-center py-6 text-slate-700 text-[10px] font-bold italic uppercase tracking-widest">Chưa có nhãn tùy chỉnh</div>
                   ) : (
                     Object.entries(fieldLabels).map(([key, val]) => (
                        <div key={key} className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between group hover:border-slate-700 transition-all">
                           <div className="flex-1 min-w-0">
                              <div className="text-[9px] font-bold text-slate-500 font-mono uppercase tracking-tight">{key}</div>
                              <input 
                                type="text" 
                                value={val} 
                                onChange={e => handleUpdateLabel(key, e.target.value)}
                                className="w-full bg-transparent text-sm font-black text-white uppercase focus:text-yellow-400 outline-none transition-colors"
                              />
                           </div>
                           <button onClick={() => {
                             const n = {...fieldLabels}; delete n[key]; setFieldLabels(n);
                           }} className="text-slate-600 hover:text-red-400 p-2 opacity-0 group-hover:opacity-100 transition-all"><Trash2 size={14}/></button>
                        </div>
                     ))
                   )}
                </div>
              </section>
            </div>
          )}
          
          {activeTab === 'ai' && (
            <div className="space-y-8 animate-fade-in pb-10">
              <section className="bg-slate-900/50 border border-slate-800 p-6 rounded-3xl">
                <div className="flex items-center gap-3 mb-6"><BrainCircuit size={20} className="text-cyan-400" /><h3 className="text-sm font-black text-white uppercase tracking-widest">Phiên bản Gemini</h3></div>
                <div className="space-y-4 mb-6">
                  <input type="text" placeholder="Tên hiển thị" value={newModelName} onChange={e => setNewModelName(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white font-bold outline-none" />
                  <input type="text" placeholder="Model ID (ví dụ: gemini-3-flash-preview)" value={newModelId} onChange={e => setNewModelId(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white font-mono outline-none" />
                  <button onClick={handleAddModel} className="w-full bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black uppercase tracking-widest py-3 rounded-xl transition-all shadow-md">Thêm Version</button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                   {customModels.map(m => (
                      <div key={m.id} className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
                         <span className="text-[10px] font-black text-slate-400 uppercase truncate">{m.name}</span>
                         <button onClick={() => setCustomModels(customModels.filter(x => x.id !== m.id))} className="text-slate-600 hover:text-red-400"><Trash2 size={14}/></button>
                      </div>
                   ))}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'url' && (
            <div className="space-y-6 animate-fade-in py-10">
              <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl shadow-xl">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4">Google AppScript Web App URL</label>
                <div className="relative mb-6">
                   <Link className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                   <input type="text" value={localUrl} onChange={e => setLocalUrl(e.target.value)} placeholder="https://script.google.com/macros/s/.../exec" className="w-full bg-slate-950 border border-slate-800 rounded-2xl py-4 pl-12 pr-4 text-white font-mono text-xs outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <button onClick={handleSaveUrl} className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-black uppercase tracking-widest shadow-lg shadow-blue-500/20 transition-all active:scale-95">Lưu kết nối Cloud</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const TabButton = ({ id, label, active, onClick }: any) => (
  <button onClick={() => onClick(id)} className={`flex-1 py-4 px-2 text-[10px] font-black transition-all uppercase tracking-tighter border-b-2 ${active === id ? 'text-blue-400 border-blue-400 bg-blue-400/5' : 'text-slate-500 border-transparent hover:text-slate-300'}`}>{label}</button>
);
