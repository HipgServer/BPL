import React, { useState } from 'react';
import {
  Anchor,
  Building2,
  FolderOpen,
  Plus,
  RotateCcw,
  Save,
  Ship,
  Trash2,
  AlertTriangle,
  Upload,
  Download,
  Radio,
  RefreshCw,
} from 'lucide-react';
import {
  findVesselOverlaps,
  generateQuayBollards,
  getNearestBollard,
} from '../data/defaultTerminalData';
import type {
  BerthPlanState,
  QuayCrane,
  QuayId,
  SavedPlanSnapshot,
  Vessel,
} from '../types/berth';

import {
  aisRecordToVessel,
  DEFAULT_HAMBANTOTA_AIS_CONFIG,
  fetchMarineTrafficVessels,
  projectAisVesselToQuay,
  SAMPLE_HAMBANTOTA_AIS,
} from '../utils/aisMapper';
import type { AisVesselRecord, HambantotaAisConfig } from '../utils/aisMapper';

export type InspectorTab = 'vessels' | 'cranes' | 'structure' | 'ais' | 'plans';

interface InspectorPanelProps {
  plan: BerthPlanState;
  activeTab: InspectorTab;
  setActiveTab: (tab: InspectorTab) => void;
  selectedVesselId: string | null;
  selectedCraneId: string | null;
  onSelectVessel: (id: string | null) => void;
  onSelectCrane: (id: string | null) => void;
  onUpdateVessel: (vessel: Vessel) => void;
  onAddVessel: () => void;
  onDeleteVessel: (id: string) => void;
  onUpdateCrane: (crane: QuayCrane) => void;
  onAddCrane: () => void;
  onDeleteCrane: (id: string) => void;
  onUpdateStructure: (updater: (prev: BerthPlanState['structure']) => BerthPlanState['structure']) => void;
  snapshots: SavedPlanSnapshot[];
  onSaveSnapshot: (name: string) => void;
  onLoadSnapshot: (snapshot: SavedPlanSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onResetDefault: () => void;
  onImportJson: (state: BerthPlanState) => void;
  onApplyAisVessels: (vessels: Vessel[], replaceExisting: boolean) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  plan,
  activeTab,
  setActiveTab,
  selectedVesselId,
  selectedCraneId,
  onSelectVessel,
  onSelectCrane,
  onUpdateVessel,
  onAddVessel,
  onDeleteVessel,
  onUpdateCrane,
  onAddCrane,
  onDeleteCrane,
  onUpdateStructure,
  snapshots,
  onSaveSnapshot,
  onLoadSnapshot,
  onDeleteSnapshot,
  onResetDefault,
  onImportJson,
  onApplyAisVessels,
}) => {
  const [snapshotName, setSnapshotName] = useState('');
  const [aisConfig, setAisConfig] = useState<HambantotaAisConfig>(() => {
    try {
      const saved = localStorage.getItem('bpl_ais_config_v1');
      return saved ? { ...DEFAULT_HAMBANTOTA_AIS_CONFIG, ...JSON.parse(saved) } : DEFAULT_HAMBANTOTA_AIS_CONFIG;
    } catch {
      return DEFAULT_HAMBANTOTA_AIS_CONFIG;
    }
  });
  const [aisResults, setAisResults] = useState<AisVesselRecord[]>([]);
  const [aisLoading, setAisLoading] = useState(false);
  const [aisError, setAisError] = useState<string | null>(null);
  const [replaceOnSync, setReplaceOnSync] = useState(true);

  const updateAisConfig = (next: HambantotaAisConfig) => {
    setAisConfig(next);
    localStorage.setItem('bpl_ais_config_v1', JSON.stringify(next));
  };

  const handleFetchMarineTraffic = async () => {
    setAisLoading(true);
    setAisError(null);
    try {
      const records = await fetchMarineTrafficVessels(aisConfig);
      setAisResults(records);
    } catch (err) {
      setAisError(err instanceof Error ? err.message : 'Failed to fetch MarineTraffic AIS.');
    } finally {
      setAisLoading(false);
    }
  };
  const overlappingVessels = findVesselOverlaps(plan.vessels);
  const selectedVessel = plan.vessels.find((v) => v.id === selectedVesselId) || null;
  const selectedCrane = plan.cranes.find((c) => c.id === selectedCraneId) || null;

  const quayOptions = Object.values(plan.structure.quays);

  // Check QC proximity warnings (< 20m apart on same quay)
  const craneWarnings = new Set<string>();
  const activeCranes = plan.cranes.filter((c) => c.active);
  for (let i = 0; i < activeCranes.length; i++) {
    for (let j = i + 1; j < activeCranes.length; j++) {
      if (
        activeCranes[i].quayId === activeCranes[j].quayId &&
        Math.abs(activeCranes[i].meter - activeCranes[j].meter) < 20
      ) {
        craneWarnings.add(activeCranes[i].id);
        craneWarnings.add(activeCranes[j].id);
      }
    }
  }

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `berth-plan-${plan.structure.planDate || 'backup'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as BerthPlanState;
        if (parsed?.structure?.quays && Array.isArray(parsed.vessels)) {
          onImportJson(parsed);
        }
      } catch {
        alert('Invalid Berth Plan JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <aside className="w-[380px] shrink-0 bg-white border-l border-slate-200 flex flex-col h-full overflow-hidden">
      {/* Tabs */}
      <div className="grid grid-cols-5 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold">
        <button
          onClick={() => setActiveTab('vessels')}
          className={`flex items-center justify-center gap-1 py-2.5 border-b-2 transition ${
            activeTab === 'vessels'
              ? 'border-blue-600 text-blue-700 bg-white'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Ship className="w-3.5 h-3.5" />
          Vessels
        </button>
        <button
          onClick={() => setActiveTab('cranes')}
          className={`flex items-center justify-center gap-1 py-2.5 border-b-2 transition ${
            activeTab === 'cranes'
              ? 'border-blue-600 text-blue-700 bg-white'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Anchor className="w-3.5 h-3.5" />
          QCs
        </button>
        <button
          onClick={() => setActiveTab('ais')}
          className={`flex items-center justify-center gap-1 py-2.5 border-b-2 transition ${
            activeTab === 'ais'
              ? 'border-blue-600 text-blue-700 bg-white'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          AIS
        </button>
        <button
          onClick={() => setActiveTab('structure')}
          className={`flex items-center justify-center gap-1 py-2.5 border-b-2 transition ${
            activeTab === 'structure'
              ? 'border-blue-600 text-blue-700 bg-white'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          Struct
        </button>
        <button
          onClick={() => setActiveTab('plans')}
          className={`flex items-center justify-center gap-1 py-2.5 border-b-2 transition ${
            activeTab === 'plans'
              ? 'border-blue-600 text-blue-700 bg-white'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <FolderOpen className="w-3.5 h-3.5" />
          Plans
        </button>
      </div>

      {/* Scrollable Tab Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
        {/* VESSELS TAB */}
        {activeTab === 'vessels' && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-800 text-sm">
                Vessels ({plan.vessels.length})
              </h2>
              <button
                onClick={onAddVessel}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-600 text-white font-semibold hover:bg-blue-700"
              >
                <Plus className="w-3.5 h-3.5" /> Add Vessel
              </button>
            </div>

            {overlappingVessels.size > 0 && (
              <div className="flex items-center gap-2 p-2.5 rounded-md bg-red-50 border border-red-200 text-red-700">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Vessel overlap detected! Highlighted in red on the map.</span>
              </div>
            )}

            {/* Vessel List */}
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {plan.vessels.map((v) => {
                const isSel = v.id === selectedVesselId;
                const isOverlap = overlappingVessels.has(v.id);
                return (
                  <button
                    key={v.id}
                    onClick={() => onSelectVessel(v.id)}
                    className={`w-full text-left px-2.5 py-2 rounded-md border transition flex items-center justify-between ${
                      isSel
                        ? 'border-blue-500 bg-blue-50'
                        : isOverlap
                        ? 'border-red-300 bg-red-50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-slate-800 flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block"
                          style={{ backgroundColor: v.color }}
                        />
                        {v.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {plan.structure.quays[v.quayId]?.name} • LOA {v.loa}m
                      </div>
                    </div>
                    <div className="text-right text-[11px] font-mono text-slate-600">
                      <div>Bow {v.bowMeter}m</div>
                      <div>Stern {v.sternMeter}m</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Vessel Editor */}
            {selectedVessel ? (
              <div className="border-t border-slate-200 pt-3 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-800">Edit Vessel</h3>
                  <button
                    onClick={() => onDeleteVessel(selectedVessel.id)}
                    className="flex items-center gap-1 text-red-600 hover:text-red-700 font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Vessel Name</label>
                  <input
                    type="text"
                    value={selectedVessel.name}
                    onChange={(e) => onUpdateVessel({ ...selectedVessel, name: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Quay</label>
                    <select
                      value={selectedVessel.quayId}
                      onChange={(e) =>
                        onUpdateVessel({ ...selectedVessel, quayId: e.target.value as QuayId })
                      }
                      className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white"
                    >
                      {quayOptions.map((q) => (
                        <option key={q.id} value={q.id}>
                          {q.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">LOA (m)</label>
                    <input
                      type="number"
                      step="0.1"
                      min={10}
                      value={selectedVessel.loa || ''}
                      onChange={(e) => {
                        const loa = e.target.value === '' ? 0 : Math.max(0, Number(e.target.value) || 0);
                        const dir = selectedVessel.sternMeter >= selectedVessel.bowMeter ? 1 : -1;
                        const sternMeter = Math.round((selectedVessel.bowMeter + dir * loa) * 10) / 10;
                        onUpdateVessel({ ...selectedVessel, loa, sternMeter });
                      }}
                      onBlur={() => {
                        if (selectedVessel.loa < 10) {
                          const loa = 10;
                          const dir = selectedVessel.sternMeter >= selectedVessel.bowMeter ? 1 : -1;
                          const sternMeter = Math.round((selectedVessel.bowMeter + dir * loa) * 10) / 10;
                          onUpdateVessel({ ...selectedVessel, loa, sternMeter });
                        }
                      }}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">
                      Bow Pos (m) • {getNearestBollard(plan.structure.quays[selectedVessel.quayId], selectedVessel.bowMeter)}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={selectedVessel.bowMeter}
                      onChange={(e) => {
                        const bowMeter = Number(e.target.value) || 0;
                        const dir = selectedVessel.sternMeter >= selectedVessel.bowMeter ? 1 : -1;
                        const sternMeter = Math.round((bowMeter + dir * selectedVessel.loa) * 10) / 10;
                        onUpdateVessel({ ...selectedVessel, bowMeter, sternMeter });
                      }}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">
                      Stern Pos (m) • {getNearestBollard(plan.structure.quays[selectedVessel.quayId], selectedVessel.sternMeter)}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={selectedVessel.sternMeter}
                      onChange={(e) => {
                        const sternMeter = Number(e.target.value) || 0;
                        const dir = selectedVessel.bowMeter >= selectedVessel.sternMeter ? 1 : -1;
                        const bowMeter = Math.round((sternMeter + dir * selectedVessel.loa) * 10) / 10;
                        onUpdateVessel({ ...selectedVessel, bowMeter, sternMeter });
                      }}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Gangway (m, optional)</label>
                    <input
                      type="number"
                      step="0.5"
                      placeholder="None"
                      value={selectedVessel.gangwayMeter ?? ''}
                      onChange={(e) =>
                        onUpdateVessel({
                          ...selectedVessel,
                          gangwayMeter: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Vessel Width / Beam (m)</label>
                    <input
                      type="number"
                      step="0.5"
                      min={5}
                      placeholder="32"
                      value={selectedVessel.beam ?? ''}
                      onChange={(e) =>
                        onUpdateVessel({
                          ...selectedVessel,
                          beam: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      onBlur={() => {
                        if (selectedVessel.beam !== undefined && selectedVessel.beam < 5) {
                          onUpdateVessel({ ...selectedVessel, beam: 5 });
                        }
                      }}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                    />
                  </div>
                </div>

                {/* Captain's Bridge Position */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Bridge from Bow (m)</label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      max={selectedVessel.loa}
                      placeholder="Auto"
                      value={selectedVessel.bridgeFromBowMeters ?? ''}
                      onChange={(e) => {
                        if (e.target.value === '') {
                          onUpdateVessel({
                            ...selectedVessel,
                            bridgeFromBowMeters: undefined,
                            bridgeFromSternMeters: undefined,
                          });
                          return;
                        }
                        const fromBow = Math.max(0, Math.min(selectedVessel.loa, Number(e.target.value) || 0));
                        const fromStern = Math.round((selectedVessel.loa - fromBow) * 10) / 10;
                        onUpdateVessel({
                          ...selectedVessel,
                          bridgeFromBowMeters: fromBow,
                          bridgeFromSternMeters: fromStern,
                        });
                      }}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Bridge from Stern (m)</label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      max={selectedVessel.loa}
                      placeholder="Auto"
                      value={selectedVessel.bridgeFromSternMeters ?? ''}
                      onChange={(e) => {
                        if (e.target.value === '') {
                          onUpdateVessel({
                            ...selectedVessel,
                            bridgeFromBowMeters: undefined,
                            bridgeFromSternMeters: undefined,
                          });
                          return;
                        }
                        const fromStern = Math.max(0, Math.min(selectedVessel.loa, Number(e.target.value) || 0));
                        const fromBow = Math.round((selectedVessel.loa - fromStern) * 10) / 10;
                        onUpdateVessel({
                          ...selectedVessel,
                          bridgeFromSternMeters: fromStern,
                          bridgeFromBowMeters: fromBow,
                        });
                      }}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                    />
                  </div>
                </div>

                {/* Bow & Stern Mooring Bollards */}
                {(() => {
                  const qBollards = generateQuayBollards(plan.structure.quays[selectedVessel.quayId]);
                  return (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-slate-600 font-semibold mb-1">Bow Rope Bollard</label>
                        <select
                          value={selectedVessel.bowBollardId ?? ''}
                          onChange={(e) =>
                            onUpdateVessel({
                              ...selectedVessel,
                              bowBollardId: e.target.value || undefined,
                            })
                          }
                          className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white"
                        >
                          <option value="">
                            Auto ({getNearestBollard(plan.structure.quays[selectedVessel.quayId], selectedVessel.bowMeter)})
                          </option>
                          {qBollards.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.id} ({b.meter}m)
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-600 font-semibold mb-1">Stern Rope Bollard</label>
                        <select
                          value={selectedVessel.sternBollardId ?? ''}
                          onChange={(e) =>
                            onUpdateVessel({
                              ...selectedVessel,
                              sternBollardId: e.target.value || undefined,
                            })
                          }
                          className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white"
                        >
                          <option value="">
                            Auto ({getNearestBollard(plan.structure.quays[selectedVessel.quayId], selectedVessel.sternMeter)})
                          </option>
                          {qBollards.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.id} ({b.meter}m)
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Hull Color</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={selectedVessel.color}
                        onChange={(e) => onUpdateVessel({ ...selectedVessel, color: e.target.value })}
                        className="h-8 w-12 rounded border border-slate-300 cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          // Flip bow and stern
                          onUpdateVessel({
                            ...selectedVessel,
                            bowMeter: selectedVessel.sternMeter,
                            sternMeter: selectedVessel.bowMeter,
                            bowDirection:
                              selectedVessel.bowDirection === 'forward' ? 'reverse' : 'forward',
                          });
                        }}
                        className="flex-1 py-1.5 px-2 rounded border border-slate-300 hover:bg-slate-100 font-semibold"
                      >
                        Flip Bow/Stern
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-slate-500 italic pt-2">
                Select a vessel on the map or list to edit its position & LOA, or drag it directly along the quay.
              </p>
            )}
          </>
        )}

        {/* CRANES (QC) TAB */}
        {activeTab === 'cranes' && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-800 text-sm">
                Quay Cranes ({plan.cranes.length})
              </h2>
              <button
                onClick={onAddCrane}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-600 text-white font-semibold hover:bg-blue-700"
              >
                <Plus className="w-3.5 h-3.5" /> Add QC
              </button>
            </div>

            {craneWarnings.size > 0 && (
              <div className="flex items-center gap-2 p-2.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Two or more QCs are closer than 20m safety clearance.</span>
              </div>
            )}

            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {plan.cranes.map((qc) => {
                const isSel = qc.id === selectedCraneId;
                const vessel = plan.vessels.find((v) => v.id === qc.assignedVesselId);
                return (
                  <button
                    key={qc.id}
                    onClick={() => onSelectCrane(qc.id)}
                    className={`w-full text-left px-2.5 py-2 rounded-md border transition flex items-center justify-between ${
                      isSel
                        ? 'border-blue-500 bg-blue-50'
                        : craneWarnings.has(qc.id)
                        ? 'border-amber-300 bg-amber-50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-slate-800 flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-sm inline-block"
                          style={{ backgroundColor: qc.color }}
                        />
                        {qc.name} {!qc.active && '(Inactive)'} {qc.boomUp && '(Boom Up)'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {plan.structure.quays[qc.quayId]?.name} • W: {qc.widthMeters ?? 28}m
                        {vessel ? ` → ${vessel.name}` : ''}
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px] text-slate-700">
                      {qc.meter}m
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedCrane ? (
              <div className="border-t border-slate-200 pt-3 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-800">Assign / Edit {selectedCrane.name}</h3>
                  <button
                    onClick={() => onDeleteCrane(selectedCrane.id)}
                    className="flex items-center gap-1 text-red-600 hover:text-red-700 font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">QC Name</label>
                    <input
                      type="text"
                      value={selectedCrane.name}
                      onChange={(e) => onUpdateCrane({ ...selectedCrane, name: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Quay</label>
                    <select
                      value={selectedCrane.quayId}
                      onChange={(e) =>
                        onUpdateCrane({ ...selectedCrane, quayId: e.target.value as QuayId })
                      }
                      className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white"
                    >
                      {quayOptions.map((q) => (
                        <option key={q.id} value={q.id}>
                          {q.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Assign to Vessel</label>
                  <select
                    value={selectedCrane.assignedVesselId ?? ''}
                    onChange={(e) => {
                      const vId = e.target.value || undefined;
                      const targetV = plan.vessels.find((v) => v.id === vId);
                      if (targetV) {
                        const mid = Math.round(((targetV.bowMeter + targetV.sternMeter) / 2) * 10) / 10;
                        onUpdateCrane({
                          ...selectedCrane,
                          assignedVesselId: vId,
                          quayId: targetV.quayId,
                          meter: mid,
                        });
                      } else {
                        onUpdateCrane({ ...selectedCrane, assignedVesselId: undefined });
                      }
                    }}
                    className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white"
                  >
                    <option value="">-- Unassigned --</option>
                    {plan.vessels.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({plan.structure.quays[v.quayId]?.name})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Position (m)</label>
                    <input
                      type="number"
                      step="1"
                      value={selectedCrane.meter}
                      onChange={(e) =>
                        onUpdateCrane({ ...selectedCrane, meter: Number(e.target.value) || 0 })
                      }
                      className="w-full px-2 py-1.5 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">QC Width (m)</label>
                    <input
                      type="number"
                      step="1"
                      min={10}
                      max={60}
                      placeholder="28"
                      value={selectedCrane.widthMeters ?? ''}
                      onChange={(e) =>
                        onUpdateCrane({
                          ...selectedCrane,
                          widthMeters: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      onBlur={() => {
                        if (selectedCrane.widthMeters !== undefined && selectedCrane.widthMeters < 10) {
                          onUpdateCrane({ ...selectedCrane, widthMeters: 10 });
                        }
                      }}
                      className="w-full px-2 py-1.5 rounded border border-slate-300"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Left Buf (m)</label>
                    <input
                      type="number"
                      placeholder="-"
                      value={selectedCrane.leftBufferMeter ?? ''}
                      onChange={(e) =>
                        onUpdateCrane({
                          ...selectedCrane,
                          leftBufferMeter: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      className="w-full px-2 py-1.5 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Right Buf (m)</label>
                    <input
                      type="number"
                      placeholder="-"
                      value={selectedCrane.rightBufferMeter ?? ''}
                      onChange={(e) =>
                        onUpdateCrane({
                          ...selectedCrane,
                          rightBufferMeter: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      className="w-full px-2 py-1.5 rounded border border-slate-300"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedCrane.active}
                      onChange={(e) =>
                        onUpdateCrane({ ...selectedCrane, active: e.target.checked })
                      }
                    />
                    Active
                  </label>
                  <label className="flex items-center gap-1.5 font-semibold text-amber-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedCrane.boomUp)}
                      onChange={(e) =>
                        onUpdateCrane({ ...selectedCrane, boomUp: e.target.checked })
                      }
                    />
                    Boom Up
                  </label>
                  <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={
                        selectedCrane.showCallout ??
                        (selectedCrane.leftBufferMeter !== undefined ||
                          selectedCrane.rightBufferMeter !== undefined)
                      }
                      onChange={(e) =>
                        onUpdateCrane({ ...selectedCrane, showCallout: e.target.checked })
                      }
                    />
                    Callout
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-600 font-semibold">Color:</span>
                    <input
                      type="color"
                      value={selectedCrane.color}
                      onChange={(e) => onUpdateCrane({ ...selectedCrane, color: e.target.value })}
                      className="h-7 w-9 rounded border border-slate-300 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-slate-500 italic pt-2">
                Select a QC on the map or list to assign it to any vessel/berth, or drag it along the quay rail.
              </p>
            )}
          </>
        )}

        {/* LIVE AIS (MARINETRAFFIC - HAMBANTOTA LKHBA) TAB */}
        {activeTab === 'ais' && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-800 text-sm">MarineTraffic Live AIS</h2>
              <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-mono text-[10px] font-bold">
                {aisConfig.portCode}
              </span>
            </div>

            <div className="p-2.5 rounded-md bg-slate-50 border border-slate-200 space-y-2">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">
                  MarineTraffic API Key
                </label>
                <input
                  type="password"
                  placeholder="Paste your MarineTraffic API key..."
                  value={aisConfig.apiKey}
                  onChange={(e) => updateAisConfig({ ...aisConfig, apiKey: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white font-mono text-[11px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <span className="text-[10px] text-slate-500">Min Lat</span>
                  <input
                    type="number"
                    step="0.001"
                    value={aisConfig.minLat}
                    onChange={(e) =>
                      updateAisConfig({ ...aisConfig, minLat: Number(e.target.value) })
                    }
                    className="w-full px-1.5 py-1 rounded border border-slate-300 bg-white"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500">Max Lat</span>
                  <input
                    type="number"
                    step="0.001"
                    value={aisConfig.maxLat}
                    onChange={(e) =>
                      updateAisConfig({ ...aisConfig, maxLat: Number(e.target.value) })
                    }
                    className="w-full px-1.5 py-1 rounded border border-slate-300 bg-white"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500">Min Lon</span>
                  <input
                    type="number"
                    step="0.001"
                    value={aisConfig.minLon}
                    onChange={(e) =>
                      updateAisConfig({ ...aisConfig, minLon: Number(e.target.value) })
                    }
                    className="w-full px-1.5 py-1 rounded border border-slate-300 bg-white"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500">Max Lon</span>
                  <input
                    type="number"
                    step="0.001"
                    value={aisConfig.maxLon}
                    onChange={(e) =>
                      updateAisConfig({ ...aisConfig, maxLon: Number(e.target.value) })
                    }
                    className="w-full px-1.5 py-1 rounded border border-slate-300 bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-1.5 text-slate-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aisConfig.mooredOnly}
                    onChange={(e) =>
                      updateAisConfig({ ...aisConfig, mooredOnly: e.target.checked })
                    }
                  />
                  Moored Only
                </label>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-slate-500">Max Snap (m):</span>
                  <input
                    type="number"
                    value={aisConfig.maxSnapDistanceMeters}
                    onChange={(e) =>
                      updateAisConfig({
                        ...aisConfig,
                        maxSnapDistanceMeters: Number(e.target.value) || 150,
                      })
                    }
                    className="w-14 px-1.5 py-0.5 rounded border border-slate-300 bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleFetchMarineTraffic}
                disabled={aisLoading}
                className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${aisLoading ? 'animate-spin' : ''}`} />
                {aisLoading ? 'Fetching...' : 'Fetch Live AIS'}
              </button>
              <button
                onClick={() => {
                  setAisError(null);
                  setAisResults(SAMPLE_HAMBANTOTA_AIS);
                }}
                className="py-2 px-2.5 rounded border border-slate-300 hover:bg-slate-100 font-semibold text-slate-700"
              >
                Test Demo Data
              </button>
            </div>

            {aisError && (
              <div className="p-2.5 rounded bg-red-50 border border-red-200 text-red-700 text-[11px]">
                {aisError}
              </div>
            )}

            {aisResults.length > 0 && (
              <div className="space-y-2 border-t border-slate-200 pt-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    Detected Vessels ({aisResults.length})
                  </span>
                  <label className="flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={replaceOnSync}
                      onChange={(e) => setReplaceOnSync(e.target.checked)}
                    />
                    Replace map vessels
                  </label>
                </div>

                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {aisResults
                    .filter((r) => !aisConfig.mooredOnly || r.navStatus === 'Moored')
                    .map((r) => {
                      const match = projectAisVesselToQuay(r, plan.structure.quays);
                      const withinSnap = match.distanceFromQuayMeters <= aisConfig.maxSnapDistanceMeters;
                      return (
                        <div
                          key={r.mmsi}
                          className={`p-2 rounded border text-[11px] ${
                            withinSnap
                              ? 'border-sky-200 bg-sky-50'
                              : 'border-slate-200 bg-slate-50 opacity-70'
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold text-slate-800">
                            <span>{r.shipName}</span>
                            <span className="font-mono">{r.length}m</span>
                          </div>
                          <div className="text-slate-600">
                            {r.navStatus} • {r.lat.toFixed(4)}°N, {r.lon.toFixed(4)}°E
                          </div>
                          <div className="text-sky-800 font-semibold mt-0.5">
                            → {plan.structure.quays[match.quayId]?.name} @ {match.centerMeter}m (
                            {match.distanceFromQuayMeters}m from quay)
                          </div>
                        </div>
                      );
                    })}
                </div>

                <button
                  onClick={() => {
                    const mapped = aisResults
                      .filter((r) => !aisConfig.mooredOnly || r.navStatus === 'Moored')
                      .map((r) => ({ r, match: projectAisVesselToQuay(r, plan.structure.quays) }))
                      .filter(
                        ({ match }) =>
                          match.distanceFromQuayMeters <= aisConfig.maxSnapDistanceMeters
                      )
                      .map(({ r, match }) => aisRecordToVessel(r, match));
                    onApplyAisVessels(mapped, replaceOnSync);
                  }}
                  className="w-full py-2 px-3 rounded bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                >
                  Apply Berthed Vessels to Map
                </button>
              </div>
            )}
          </div>
        )}

        {/* STRUCTURE TAB */}
        {activeTab === 'structure' && (
          <div className="space-y-4">
            <h2 className="font-bold text-slate-800 text-sm">Terminal Structure & Header</h2>
            <div className="space-y-2.5">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Plan Title</label>
                <input
                  type="text"
                  value={plan.structure.title}
                  onChange={(e) =>
                    onUpdateStructure((s) => ({ ...s, title: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Doc Reference</label>
                  <input
                    type="text"
                    value={plan.structure.docRef}
                    onChange={(e) =>
                      onUpdateStructure((s) => ({ ...s, docRef: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Plan Date</label>
                  <input
                    type="date"
                    value={plan.structure.planDate}
                    onChange={(e) =>
                      onUpdateStructure((s) => ({ ...s, planDate: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Shift</label>
                <input
                  type="text"
                  value={plan.structure.shift}
                  onChange={(e) =>
                    onUpdateStructure((s) => ({ ...s, shift: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                />
              </div>
              <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={plan.structure.showConveyBelt}
                  onChange={(e) =>
                    onUpdateStructure((s) => ({ ...s, showConveyBelt: e.target.checked }))
                  }
                />
                Show Convey Belt
              </label>
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-2">
              <h3 className="font-bold text-slate-800">Quay Lengths & Bollard Ranges</h3>
              {quayOptions.map((q) => (
                <div key={q.id} className="p-2 rounded border border-slate-200 bg-slate-50 space-y-1.5">
                  <div className="font-bold text-slate-700">{q.name}</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <span className="text-[10px] text-slate-500">Length (m)</span>
                      <input
                        type="number"
                        value={q.lengthMeters}
                        onChange={(e) => {
                          const len = Math.max(50, Number(e.target.value) || 100);
                          onUpdateStructure((s) => ({
                            ...s,
                            quays: {
                              ...s.quays,
                              [q.id]: { ...s.quays[q.id], lengthMeters: len },
                            },
                          }));
                        }}
                        className="w-full px-1.5 py-1 rounded border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500">Bollard Start</span>
                      <input
                        type="number"
                        value={q.bollardStartNum}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 1;
                          onUpdateStructure((s) => ({
                            ...s,
                            quays: {
                              ...s.quays,
                              [q.id]: { ...s.quays[q.id], bollardStartNum: val },
                            },
                          }));
                        }}
                        className="w-full px-1.5 py-1 rounded border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500">Bollard End</span>
                      <input
                        type="number"
                        value={q.bollardEndNum}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 1;
                          onUpdateStructure((s) => ({
                            ...s,
                            quays: {
                              ...s.quays,
                              [q.id]: { ...s.quays[q.id], bollardEndNum: val },
                            },
                          }));
                        }}
                        className="w-full px-1.5 py-1 rounded border border-slate-300 bg-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-2">
              <h3 className="font-bold text-slate-800">Berth Labels & Meterage</h3>
              {plan.structure.berths.map((b, idx) => (
                <div key={b.id} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="text"
                    value={b.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdateStructure((s) => {
                        const next = [...s.berths];
                        next[idx] = { ...next[idx], name: val };
                        return { ...s, berths: next };
                      });
                    }}
                    className="col-span-6 px-2 py-1 rounded border border-slate-300"
                  />
                  <input
                    type="number"
                    value={b.startMeter}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      onUpdateStructure((s) => {
                        const next = [...s.berths];
                        next[idx] = { ...next[idx], startMeter: val };
                        return { ...s, berths: next };
                      });
                    }}
                    className="col-span-3 px-1.5 py-1 rounded border border-slate-300"
                  />
                  <input
                    type="number"
                    value={b.endMeter}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      onUpdateStructure((s) => {
                        const next = [...s.berths];
                        next[idx] = { ...next[idx], endMeter: val };
                        return { ...s, berths: next };
                      });
                    }}
                    className="col-span-3 px-1.5 py-1 rounded border border-slate-300"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SAVED PLANS (LOCAL STORAGE) TAB */}
        {activeTab === 'plans' && (
          <div className="space-y-4">
            <h2 className="font-bold text-slate-800 text-sm">LocalStorage Plans & Backups</h2>
            <p className="text-[11px] text-slate-500">
              All changes are automatically saved in your browser&apos;s LocalStorage. You can also save named snapshots below.
            </p>

            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="Snapshot name (e.g. Night Shift Plan)"
                value={snapshotName}
                onChange={(e) => setSnapshotName(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded border border-slate-300"
              />
              <button
                onClick={() => {
                  onSaveSnapshot(snapshotName);
                  setSnapshotName('');
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </button>
            </div>

            <div className="space-y-2">
              {snapshots.length === 0 ? (
                <div className="p-3 rounded border border-dashed border-slate-300 text-center text-slate-500">
                  No saved snapshots yet.
                </div>
              ) : (
                snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="p-2.5 rounded border border-slate-200 bg-slate-50 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-slate-800">{snap.name}</div>
                      <div className="text-[10px] text-slate-500">
                        {new Date(snap.savedAt).toLocaleString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onLoadSnapshot(snap)}
                        className="px-2 py-1 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700"
                      >
                        Load
                      </button>
                      <button
                        onClick={() => onDeleteSnapshot(snap.id)}
                        className="p-1 rounded text-red-600 hover:bg-red-100"
                        title="Delete Snapshot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-2">
              <h3 className="font-bold text-slate-800">Backup & Reset</h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleExportJson}
                  className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded border border-slate-300 hover:bg-slate-100 font-semibold"
                >
                  <Download className="w-3.5 h-3.5" /> Export JSON
                </button>
                <label className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded border border-slate-300 hover:bg-slate-100 font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Import JSON
                  <input type="file" accept=".json" onChange={handleFileImport} className="hidden" />
                </label>
              </div>
              <button
                onClick={() => {
                  if (confirm('Reset the entire layout and vessels back to the Excel default?')) {
                    onResetDefault();
                  }
                }}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded bg-slate-800 text-white font-semibold hover:bg-slate-900"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset to Excel Default
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
