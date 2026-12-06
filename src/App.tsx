import { useEffect, useRef, useState } from 'react';
import {
  FileDown,
  Layers,
  Plus,
  Anchor,
  Ship,
  CheckCircle2,
} from 'lucide-react';
import { BerthMapSvg } from './components/BerthMapSvg';
import { InspectorPanel } from './components/InspectorPanel';
import type { InspectorTab } from './components/InspectorPanel';
import { DEFAULT_TERMINAL_STATE } from './data/defaultTerminalData';
import type { BerthPlanState, QuayCrane, SavedPlanSnapshot, Vessel } from './types/berth';
import { exportBerthMapToPdf } from './utils/pdfExport';
import {
  deleteSnapshot,
  loadActivePlan,
  loadSavedSnapshots,
  saveActivePlan,
  saveSnapshot,
} from './utils/storage';

export function App() {
  const [plan, setPlan] = useState<BerthPlanState>(() => loadActivePlan());
  const [snapshots, setSnapshots] = useState<SavedPlanSnapshot[]>(() => loadSavedSnapshots());
  const [activeTab, setActiveTab] = useState<InspectorTab>('vessels');
  const [selectedVesselId, setSelectedVesselId] = useState<string | null>(
    () => plan.vessels[0]?.id ?? null
  );
  const [selectedCraneId, setSelectedCraneId] = useState<string | null>(null);

  const [showCallouts, setShowCallouts] = useState(true);
  const [showBollards, setShowBollards] = useState(true);
  const [showGaps, setShowGaps] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);

  // Auto-save active plan to localStorage on every change
  useEffect(() => {
    saveActivePlan(plan);
  }, [plan]);

  const handleSelectVessel = (id: string | null) => {
    setSelectedVesselId(id);
    if (id) {
      setSelectedCraneId(null);
      setActiveTab('vessels');
    }
  };

  const handleSelectCrane = (id: string | null) => {
    setSelectedCraneId(id);
    if (id) {
      setSelectedVesselId(null);
      setActiveTab('cranes');
    }
  };

  const handleMoveVessel = (id: string, newBowMeter: number, newSternMeter: number) => {
    setPlan((prev) => ({
      ...prev,
      vessels: prev.vessels.map((v) =>
        v.id === id ? { ...v, bowMeter: newBowMeter, sternMeter: newSternMeter } : v
      ),
    }));
  };

  const handleMoveCrane = (id: string, newMeter: number) => {
    setPlan((prev) => ({
      ...prev,
      cranes: prev.cranes.map((c) => (c.id === id ? { ...c, meter: newMeter } : c)),
    }));
  };

  const handleUpdateVessel = (updated: Vessel) => {
    setPlan((prev) => ({
      ...prev,
      vessels: prev.vessels.map((v) => (v.id === updated.id ? updated : v)),
    }));
  };

  const handleAddVessel = () => {
    const newId = `v-${Date.now()}`;
    const newVessel: Vessel = {
      id: newId,
      name: `NEW VESSEL ${plan.vessels.length + 1}`,
      loa: 180,
      quayId: 'south',
      bowMeter: 100,
      sternMeter: 280,
      bowDirection: 'forward',
      color: '#2563eb',
      type: 'container',
    };
    setPlan((prev) => ({ ...prev, vessels: [...prev.vessels, newVessel] }));
    handleSelectVessel(newId);
  };

  const handleDeleteVessel = (id: string) => {
    setPlan((prev) => ({
      ...prev,
      vessels: prev.vessels.filter((v) => v.id !== id),
      cranes: prev.cranes.map((c) =>
        c.assignedVesselId === id ? { ...c, assignedVesselId: undefined } : c
      ),
    }));
    if (selectedVesselId === id) setSelectedVesselId(null);
  };

  const handleUpdateCrane = (updated: QuayCrane) => {
    setPlan((prev) => ({
      ...prev,
      cranes: prev.cranes.map((c) => (c.id === updated.id ? updated : c)),
    }));
  };

  const handleAddCrane = () => {
    const nextNum = plan.cranes.length + 1;
    const newId = `qc-${Date.now()}`;
    const newCrane: QuayCrane = {
      id: newId,
      name: `QC #${String(nextNum).padStart(2, '0')}`,
      quayId: 'east',
      meter: 200,
      color: '#0f4c81',
      active: true,
    };
    setPlan((prev) => ({ ...prev, cranes: [...prev.cranes, newCrane] }));
    handleSelectCrane(newId);
  };

  const handleDeleteCrane = (id: string) => {
    setPlan((prev) => ({
      ...prev,
      cranes: prev.cranes.filter((c) => c.id !== id),
    }));
    if (selectedCraneId === id) setSelectedCraneId(null);
  };

  const handleDownloadPdf = async () => {
    if (!svgRef.current || isExporting) return;
    setIsExporting(true);
    try {
      const datePart = plan.structure.planDate || new Date().toISOString().slice(0, 10);
      await exportBerthMapToPdf(svgRef.current, `Berth-Plan-${datePart}.pdf`);
    } catch (err) {
      console.error('PDF export failed:', err);
      alert('Failed to generate PDF. Check console for details.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex flex-col w-screen h-screen bg-slate-100 overflow-hidden">
      {/* Top Toolbar */}
      <header className="h-14 shrink-0 bg-slate-900 text-white px-4 flex items-center justify-between border-b border-slate-800 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-black text-sm">
            BP
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-sm leading-none">{plan.structure.title}</h1>
              <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-sky-300 font-mono">
                {plan.structure.docRef}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
              <span>{plan.structure.planDate}</span>
              <span>•</span>
              <span>{plan.structure.shift}</span>
              <span className="flex items-center gap-1 text-emerald-400 ml-2">
                <CheckCircle2 className="w-3 h-3" /> Saved in LocalStorage
              </span>
            </div>
          </div>
        </div>

        {/* Center Layer Toggles & Quick Actions */}
        <div className="flex items-center gap-2 text-xs">
          <div className="flex items-center gap-1 bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-700">
            <Layers className="w-3.5 h-3.5 text-slate-400 mr-1" />
            <label className="flex items-center gap-1 cursor-pointer px-1.5">
              <input
                type="checkbox"
                checked={showCallouts}
                onChange={(e) => setShowCallouts(e.target.checked)}
              />
              Callouts
            </label>
            <label className="flex items-center gap-1 cursor-pointer px-1.5">
              <input
                type="checkbox"
                checked={showBollards}
                onChange={(e) => setShowBollards(e.target.checked)}
              />
              Bollards
            </label>
            <label className="flex items-center gap-1 cursor-pointer px-1.5">
              <input
                type="checkbox"
                checked={showGaps}
                onChange={(e) => setShowGaps(e.target.checked)}
              />
              Gaps
            </label>
          </div>

          <button
            onClick={handleAddVessel}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 font-semibold"
          >
            <Ship className="w-3.5 h-3.5 text-sky-400" />
            <Plus className="w-3 h-3" /> Vessel
          </button>

          <button
            onClick={handleAddCrane}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 font-semibold"
          >
            <Anchor className="w-3.5 h-3.5 text-amber-400" />
            <Plus className="w-3 h-3" /> QC
          </button>

          <button
            onClick={handleDownloadPdf}
            disabled={isExporting}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 font-bold text-white shadow transition"
          >
            <FileDown className="w-4 h-4" />
            {isExporting ? 'Generating PDF...' : 'Download PDF'}
          </button>
        </div>
      </header>

      {/* Main Content: Map + Right Inspector */}
      <div className="flex-1 flex overflow-hidden">
        <main className="flex-1 h-full overflow-hidden">
          <BerthMapSvg
            plan={plan}
            selectedVesselId={selectedVesselId}
            selectedCraneId={selectedCraneId}
            showCallouts={showCallouts}
            showBollards={showBollards}
            showGaps={showGaps}
            onSelectVessel={handleSelectVessel}
            onSelectCrane={handleSelectCrane}
            onMoveVessel={handleMoveVessel}
            onMoveCrane={handleMoveCrane}
            svgRef={svgRef}
          />
        </main>

        <InspectorPanel
          plan={plan}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          selectedVesselId={selectedVesselId}
          selectedCraneId={selectedCraneId}
          onSelectVessel={handleSelectVessel}
          onSelectCrane={handleSelectCrane}
          onUpdateVessel={handleUpdateVessel}
          onAddVessel={handleAddVessel}
          onDeleteVessel={handleDeleteVessel}
          onUpdateCrane={handleUpdateCrane}
          onAddCrane={handleAddCrane}
          onDeleteCrane={handleDeleteCrane}
          onUpdateStructure={(updater) =>
            setPlan((prev) => ({ ...prev, structure: updater(prev.structure) }))
          }
          snapshots={snapshots}
          onSaveSnapshot={(name) => setSnapshots(saveSnapshot(name, plan))}
          onLoadSnapshot={(snap) => {
            setPlan(structuredClone(snap.state));
            setSelectedVesselId(snap.state.vessels[0]?.id ?? null);
            setSelectedCraneId(null);
          }}
          onDeleteSnapshot={(id) => setSnapshots(deleteSnapshot(id))}
          onResetDefault={() => {
            const fresh = structuredClone(DEFAULT_TERMINAL_STATE);
            setPlan(fresh);
            setSelectedVesselId(fresh.vessels[0]?.id ?? null);
            setSelectedCraneId(null);
          }}
          onImportJson={(imported) => {
            setPlan(imported);
            setSelectedVesselId(imported.vessels[0]?.id ?? null);
            setSelectedCraneId(null);
          }}
          onApplyAisVessels={(aisVessels, replaceExisting) => {
            setPlan((prev) => ({
              ...prev,
              vessels: replaceExisting
                ? aisVessels
                : [
                    ...prev.vessels.filter(
                      (v) => !aisVessels.some((av) => av.id === v.id)
                    ),
                    ...aisVessels,
                  ],
            }));
            if (aisVessels[0]) {
              setSelectedVesselId(aisVessels[0].id);
            }
          }}
        />
      </div>
    </div>
  );
}

export default App;
