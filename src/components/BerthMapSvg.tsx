import React, { useRef, useState } from 'react';
import {
  computeQuayGaps,
  findVesselOverlaps,
  generateQuayBollards,
  getNearestBollard,
  meterToPoint,
  quayAngleDeg,
} from '../data/defaultTerminalData';
import type { BerthPlanState, QuayCrane, QuayId, QuaySegment, Vessel } from '../types/berth';

interface BerthMapSvgProps {
  plan: BerthPlanState;
  selectedVesselId: string | null;
  selectedCraneId: string | null;
  showCallouts: boolean;
  showBollards: boolean;
  showGaps: boolean;
  onSelectVessel: (id: string | null) => void;
  onSelectCrane: (id: string | null) => void;
  onMoveVessel: (id: string, newBowMeter: number, newSternMeter: number) => void;
  onMoveCrane: (id: string, newMeter: number) => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
}

const VIEWBOX_W = 1560;
const VIEWBOX_H = 1500;

export const BerthMapSvg: React.FC<BerthMapSvgProps> = ({
  plan,
  selectedVesselId,
  selectedCraneId,
  showCallouts,
  showBollards,
  showGaps,
  onSelectVessel,
  onSelectCrane,
  onMoveVessel,
  onMoveCrane,
  svgRef,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const [dragState, setDragState] = useState<
    | { type: 'vessel'; id: string; quay: QuaySegment; startMouse: { x: number; y: number }; origBow: number; origStern: number }
    | { type: 'crane'; id: string; quay: QuaySegment; startMouse: { x: number; y: number }; origMeter: number }
    | null
  >(null);

  const overlappingIds = findVesselOverlaps(plan.vessels);
  const quays = plan.structure.quays;

  const clientToSvgDelta = (dxClient: number, dyClient: number) => {
    const svg = svgRef.current;
    if (!svg) return { dx: dxClient, dy: dyClient };
    const rect = svg.getBoundingClientRect();
    const scaleX = VIEWBOX_W / (rect.width || VIEWBOX_W);
    const scaleY = VIEWBOX_H / (rect.height || VIEWBOX_H);
    return {
      dx: (dxClient * scaleX) / zoom,
      dy: (dyClient * scaleY) / zoom,
    };
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.min(4, Math.max(0.45, Number((z * factor).toFixed(3)))));
  };

  const handleSvgMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (dragState) return;
    if (e.button === 0) {
      setIsPanning(true);
      panStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    }
  };

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (dragState) {
      const { dx, dy } = clientToSvgDelta(
        e.clientX - dragState.startMouse.x,
        e.clientY - dragState.startMouse.y
      );
      const q = dragState.quay;
      const vx = q.end.x - q.start.x;
      const vy = q.end.y - q.start.y;
      const segLen = Math.hypot(vx, vy) || 1;
      const projSvg = (dx * vx + dy * vy) / segLen;
      const deltaMeters = (projSvg / segLen) * q.lengthMeters;

      if (dragState.type === 'vessel') {
        const minM = Math.min(dragState.origBow, dragState.origStern);
        const maxM = Math.max(dragState.origBow, dragState.origStern);
        const span = maxM - minM;
        const clampedDelta = Math.max(-minM, Math.min(q.lengthMeters - maxM, deltaMeters));
        const newBow = Math.round((dragState.origBow + clampedDelta) * 10) / 10;
        const newStern = Math.round((dragState.origStern + clampedDelta) * 10) / 10;
        if (Math.abs(newBow - newStern) >= span - 0.5) {
          onMoveVessel(dragState.id, newBow, newStern);
        }
      } else if (dragState.type === 'crane') {
        const newMeter = Math.round(
          Math.max(0, Math.min(q.lengthMeters, dragState.origMeter + deltaMeters)) * 10
        ) / 10;
        onMoveCrane(dragState.id, newMeter);
      }
      return;
    }

    if (isPanning) {
      const svg = svgRef.current;
      const rect = svg?.getBoundingClientRect();
      const scaleX = VIEWBOX_W / (rect?.width || VIEWBOX_W);
      const scaleY = VIEWBOX_H / (rect?.height || VIEWBOX_H);
      setPan({
        x: panStartRef.current.panX + (e.clientX - panStartRef.current.x) * scaleX,
        y: panStartRef.current.panY + (e.clientY - panStartRef.current.y) * scaleY,
      });
    }
  };

  const handleSvgMouseUp = () => {
    setIsPanning(false);
    setDragState(null);
  };

  const renderQuayStrip = (quay: QuaySegment) => {
    const angle = quayAngleDeg(quay);
    const uprightAngle = angle > 90 || angle < -90 ? angle + 180 : angle;
    const isVerticalQuay = Math.abs(Math.abs(angle) - 90) < 15;
    const lenPx = Math.hypot(quay.end.x - quay.start.x, quay.end.y - quay.start.y);
    const bollards = generateQuayBollards(quay);
    const bollardSpacingPx = bollards.length > 1 ? lenPx / (bollards.length - 1) : lenPx;
    const labelStep = bollardSpacingPx < 20 ? 2 : 1;

    // Fender spacing (~28px apart along the water edge)
    const fenderCount = Math.max(2, Math.floor(lenPx / 28));
    const fenderPositions = Array.from({ length: fenderCount }, (_, i) => ((i + 0.5) / fenderCount) * lenPx);

    // Access ladder icons (~95px apart along the quay edge)
    const ladderCount = Math.max(1, Math.floor(lenPx / 95));
    const ladderPositions = Array.from({ length: ladderCount }, (_, i) => ((i + 0.5) / ladderCount) * lenPx);

    return (
      <g key={`quay-${quay.id}`}>
        {/* Quay Concrete Apron, Yellow Meterage Strip & Green Bollard Edge (on land side: y < 0) */}
        <g transform={`translate(${quay.start.x}, ${quay.start.y}) rotate(${angle})`}>
          {/* Land-side concrete apron */}
          <rect x={0} y={-46} width={lenPx} height={46} fill="#f1f5f9" stroke="#94a3b8" strokeWidth={1.1} />
          {/* Yellow meterage & safety strip */}
          <rect x={0} y={-32} width={lenPx} height={18} fill="#fef3c7" stroke="#d97706" strokeWidth={0.8} />
          {/* Green quay-edge bollard strip */}
          <rect x={0} y={-14} width={lenPx} height={14} fill="#a7e3a1" stroke="#16a34a" strokeWidth={1} />
          {/* Crisp quay coping line */}
          <line x1={0} y1={0} x2={lenPx} y2={0} stroke="#0f172a" strokeWidth={1.6} />

          {/* Blue Marine T-Fender Icons along the water edge */}
          {fenderPositions.map((fx, idx) => (
            <g key={`fender-${quay.id}-${idx}`} transform={`translate(${fx}, 0)`}>
              {/* Stem */}
              <rect x={-1.5} y={0} width={3} height={3.5} fill="#2563eb" />
              {/* Fender face pad */}
              <rect
                x={-5.5}
                y={3.5}
                width={11}
                height={4.5}
                rx={1}
                fill="#60a5fa"
                stroke="#1d4ed8"
                strokeWidth={0.9}
              />
            </g>
          ))}

          {/* Quay Access Ladder / Safety Icons */}
          {ladderPositions.map((lx, idx) => (
            <g key={`ladder-${quay.id}-${idx}`} transform={`translate(${lx}, -7)`}>
              <line x1={0} y1={-5.5} x2={0} y2={5.5} stroke="#111827" strokeWidth={1.3} />
              <polygon points="0,-6.8 -2.3,-3.8 2.3,-3.8" fill="#111827" />
              <polygon points="0,6.8 -2.3,3.8 2.3,3.8" fill="#111827" />
            </g>
          ))}
        </g>

        {/* Bollards (Capstan Icons + Upright Non-Overlapping Labels) */}
        {showBollards &&
          bollards.map((b, idx) => {
            const iconPt = meterToPoint(quay, b.meter, -7);
            const labelPt = meterToPoint(quay, b.meter, -23);
            const distFromStartPx = (b.meter / (quay.lengthMeters || 1)) * lenPx;
            const distFromEndPx = lenPx - distFromStartPx;
            const nearCorner = distFromStartPx < 10 || distFromEndPx < 10;
            const showLabel =
              !nearCorner && (idx % labelStep === 0 || idx === bollards.length - 1);
            const labelAngle = isVerticalQuay ? 0 : uprightAngle;

            return (
              <g key={`${quay.id}-${b.id}`}>
                <title>{`${b.id} (${b.meter}m)`}</title>
                {/* Circular Mooring Bollard Icon */}
                <g transform={`translate(${iconPt.x}, ${iconPt.y})`}>
                  <circle cx={0} cy={0} r={4.2} fill="#4b5563" stroke="#111827" strokeWidth={1} />
                  <circle cx={0} cy={0} r={2.1} fill="#9ca3af" stroke="#1f2937" strokeWidth={0.7} />
                  <line x1={-3.2} y1={-3.2} x2={3.2} y2={3.2} stroke="#111827" strokeWidth={0.8} />
                  <line x1={-3.2} y1={3.2} x2={3.2} y2={-3.2} stroke="#111827" strokeWidth={0.8} />
                </g>

                {/* Upright, Crisp Bollard Label Badge */}
                {showLabel && (
                  <g transform={`translate(${labelPt.x}, ${labelPt.y}) rotate(${labelAngle})`}>
                    <rect
                      x={-11.5}
                      y={-5.8}
                      width={23}
                      height={11.6}
                      rx={2.5}
                      fill="#ffffff"
                      fillOpacity={0.94}
                      stroke="#94a3b8"
                      strokeWidth={0.7}
                    />
                    <text
                      x={0}
                      y={0.2}
                      fontSize={7.2}
                      fontWeight="700"
                      fill="#0f172a"
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      {b.id}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
      </g>
    );
  };

  const renderBerthLabels = () => {
    return plan.structure.berths.map((berth) => {
      const quay = quays[berth.quayId];
      if (!quay) return null;
      const midMeter = (berth.startMeter + berth.endMeter) / 2;
      const offset = berth.quayId === 'angled' ? -56 : -62;
      const pos = meterToPoint(quay, midMeter, offset);
      const angle = quayAngleDeg(quay);
      // Keep text upright
      const uprightAngle = angle > 90 || angle < -90 ? angle + 180 : angle;
      const badgeWidth = Math.max(96, berth.name.length * 6.8 + 20);

      return (
        <g
          key={berth.id}
          transform={`translate(${pos.x}, ${pos.y}) rotate(${uprightAngle})`}
        >
          <rect
            x={-badgeWidth / 2}
            y={-11}
            width={badgeWidth}
            height={22}
            rx={5}
            fill={berth.color || '#1e3a8a'}
            stroke="#ffffff"
            strokeWidth={1.3}
          />
          <text
            x={0}
            y={0}
            fill="#ffffff"
            fontSize={10.5}
            fontWeight="700"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {berth.name}
          </text>
        </g>
      );
    });
  };

  const renderVessel = (v: Vessel) => {
    const quay = quays[v.quayId];
    if (!quay) return null;

    const lenPx = Math.hypot(quay.end.x - quay.start.x, quay.end.y - quay.start.y);
    const pxPerMeter = lenPx / (quay.lengthMeters || 1);

    const minM = Math.min(v.bowMeter, v.sternMeter);
    const maxM = Math.max(v.bowMeter, v.sternMeter);
    const midM = (minM + maxM) / 2;

    const pMin = meterToPoint(quay, minM, 44);
    const pMax = meterToPoint(quay, maxM, 44);
    const hullLen = Math.max(30, Math.hypot(pMax.x - pMin.x, pMax.y - pMin.y));
    const hullW = v.beam ? Math.max(24, Math.min(72, v.beam * pxPerMeter * 1.15)) : 42;
    const hullCenterOffset = 14 + hullW / 2;

    const angle = quayAngleDeg(quay);
    const bowAtMax = v.bowMeter >= v.sternMeter;
    const tipSize = Math.min(26, hullLen * 0.18);

    // Build pointed hull polygon centered at (0,0) along +X axis
    const halfL = hullLen / 2;
    const halfW = hullW / 2;
    const hullPoints = bowAtMax
      ? `${-halfL},${-halfW} ${halfL - tipSize},${-halfW} ${halfL},0 ${halfL - tipSize},${halfW} ${-halfL},${halfW}`
      : `${halfL},${-halfW} ${-halfL + tipSize},${-halfW} ${-halfL},0 ${-halfL + tipSize},${halfW} ${halfL},${halfW}`;

    // Captain's bridge position along hull
    const bridgeRatioFromStern =
      v.bridgeFromSternMeters !== undefined
        ? Math.max(0.06, Math.min(0.9, v.bridgeFromSternMeters / (v.loa || 1)))
        : v.bridgeFromBowMeters !== undefined
        ? Math.max(0.06, Math.min(0.9, 1 - v.bridgeFromBowMeters / (v.loa || 1)))
        : 0.12;
    const bridgeX = bowAtMax
      ? -halfL + bridgeRatioFromStern * hullLen
      : halfL - bridgeRatioFromStern * hullLen;

    const center = meterToPoint(quay, midM, hullCenterOffset);
    const isSelected = selectedVesselId === v.id;
    const isOverlap = overlappingIds.has(v.id);
    const textAngle = angle > 90 || angle < -90 ? 180 : 0;

    const quayBollards = generateQuayBollards(quay);
    const bowBollard = v.bowBollardId || getNearestBollard(quay, v.bowMeter);
    const sternBollard = v.sternBollardId || getNearestBollard(quay, v.sternMeter);
    const bowBollardObj = quayBollards.find((b) => b.id === bowBollard);
    const sternBollardObj = quayBollards.find((b) => b.id === sternBollard);

    const bowPt = meterToPoint(quay, v.bowMeter, 18);
    const sternPt = meterToPoint(quay, v.sternMeter, 18);
    const bowRopeBollardPt = bowBollardObj
      ? meterToPoint(quay, bowBollardObj.meter, -7)
      : meterToPoint(quay, v.bowMeter, -7);
    const sternRopeBollardPt = sternBollardObj
      ? meterToPoint(quay, sternBollardObj.meter, -7)
      : meterToPoint(quay, v.sternMeter, -7);

    const bowCallout = meterToPoint(quay, v.bowMeter, -118);
    const sternCallout = meterToPoint(quay, v.sternMeter, -118);

    return (
      <g key={v.id}>
        {/* Bow & Stern Mooring Ropes to Bollards */}
        <g>
          <line
            x1={bowPt.x}
            y1={bowPt.y}
            x2={bowRopeBollardPt.x}
            y2={bowRopeBollardPt.y}
            stroke="#b45309"
            strokeWidth={1.8}
            strokeDasharray="4 2"
          />
          <circle
            cx={bowRopeBollardPt.x}
            cy={bowRopeBollardPt.y}
            r={6.2}
            fill="none"
            stroke="#d97706"
            strokeWidth={1.4}
          />
          <line
            x1={sternPt.x}
            y1={sternPt.y}
            x2={sternRopeBollardPt.x}
            y2={sternRopeBollardPt.y}
            stroke="#b45309"
            strokeWidth={1.8}
            strokeDasharray="4 2"
          />
          <circle
            cx={sternRopeBollardPt.x}
            cy={sternRopeBollardPt.y}
            r={6.2}
            fill="none"
            stroke="#d97706"
            strokeWidth={1.4}
          />
        </g>

        {/* Ship Hull */}
        <g
          transform={`translate(${center.x}, ${center.y}) rotate(${angle})`}
          style={{ cursor: 'grab' }}
          onMouseDown={(e) => {
            e.stopPropagation();
            onSelectVessel(v.id);
            onSelectCrane(null);
            setDragState({
              type: 'vessel',
              id: v.id,
              quay,
              startMouse: { x: e.clientX, y: e.clientY },
              origBow: v.bowMeter,
              origStern: v.sternMeter,
            });
          }}
        >
          <polygon
            points={hullPoints}
            fill={isOverlap ? '#ef4444' : v.color}
            fillOpacity={0.94}
            stroke={isSelected ? '#facc15' : isOverlap ? '#991b1b' : '#1e3a8a'}
            strokeWidth={isSelected ? 3.5 : 1.6}
          />
          {/* Inner deck outline */}
          <rect
            x={bowAtMax ? -halfL + 8 : -halfL + tipSize + 6}
            y={-halfW + 5}
            width={Math.max(12, hullLen - tipSize - 16)}
            height={hullW - 10}
            rx={3}
            fill="none"
            stroke="#ffffff"
            strokeOpacity={0.35}
            strokeWidth={1}
          />
          {/* Captain's Bridge superstructure positioned by Bow/Stern distance */}
          <g transform={`translate(${bridgeX}, 0)`}>
            <rect
              x={-6}
              y={-halfW + 4}
              width={12}
              height={hullW - 8}
              rx={2}
              fill="#ffffff"
              fillOpacity={0.88}
              stroke="#1e293b"
              strokeWidth={1}
            />
            <rect
              x={-2.5}
              y={-halfW + 1}
              width={5}
              height={hullW - 2}
              rx={1}
              fill="#e2e8f0"
              stroke="#334155"
              strokeWidth={0.7}
            />
          </g>
          {isSelected && (
            <polygon
              data-no-export="true"
              points={hullPoints}
              fill="none"
              stroke="#fef08a"
              strokeWidth={6}
              strokeDasharray="6 4"
              opacity={0.75}
            />
          )}
          <text
            x={0}
            y={0}
            fill="#ffffff"
            fontSize={11.5}
            fontWeight="700"
            textAnchor="middle"
            dominantBaseline="central"
            transform={`rotate(${textAngle})`}
          >
            {v.name} — LOA: {v.loa}m
          </text>
        </g>

        {/* Bow / Stern / Gangway Callout Ovals */}
        {showCallouts && (
          <g>
            {/* Bow Callout */}
            <line
              x1={bowPt.x}
              y1={bowPt.y}
              x2={bowCallout.x}
              y2={bowCallout.y}
              stroke="#4b5563"
              strokeWidth={1.2}
              strokeDasharray="3 2"
            />
            <ellipse
              cx={bowCallout.x}
              cy={bowCallout.y}
              rx={44}
              ry={19}
              fill="#475569"
              stroke="#1e293b"
              strokeWidth={1.1}
            />
            <text
              x={bowCallout.x}
              y={bowCallout.y - 5}
              fill="#ffffff"
              fontSize={8.5}
              fontWeight="700"
              textAnchor="middle"
            >
              BOW: {v.bowMeter}m
            </text>
            <text
              x={bowCallout.x}
              y={bowCallout.y + 7}
              fill="#fde68a"
              fontSize={8}
              fontWeight="600"
              textAnchor="middle"
            >
              ({bowBollard})
            </text>

            {/* Stern Callout */}
            <line
              x1={sternPt.x}
              y1={sternPt.y}
              x2={sternCallout.x}
              y2={sternCallout.y}
              stroke="#4b5563"
              strokeWidth={1.2}
              strokeDasharray="3 2"
            />
            <ellipse
              cx={sternCallout.x}
              cy={sternCallout.y}
              rx={44}
              ry={19}
              fill="#475569"
              stroke="#1e293b"
              strokeWidth={1.1}
            />
            <text
              x={sternCallout.x}
              y={sternCallout.y - 5}
              fill="#ffffff"
              fontSize={8.5}
              fontWeight="700"
              textAnchor="middle"
            >
              STERN: {v.sternMeter}m
            </text>
            <text
              x={sternCallout.x}
              y={sternCallout.y + 7}
              fill="#fde68a"
              fontSize={8}
              fontWeight="600"
              textAnchor="middle"
            >
              ({sternBollard})
            </text>

            {/* Optional Gangway Callout */}
            {v.gangwayMeter !== undefined && (
              <g>
                {(() => {
                  const gwPt = meterToPoint(quay, v.gangwayMeter, 20);
                  const gwCallout = meterToPoint(quay, v.gangwayMeter, -138);
                  return (
                    <>
                      <line
                        x1={gwPt.x}
                        y1={gwPt.y}
                        x2={gwCallout.x}
                        y2={gwCallout.y}
                        stroke="#0369a1"
                        strokeWidth={1.2}
                        strokeDasharray="3 2"
                      />
                      <ellipse
                        cx={gwCallout.x}
                        cy={gwCallout.y}
                        rx={50}
                        ry={18}
                        fill="#475569"
                        stroke="#1e293b"
                        strokeWidth={1}
                      />
                      <text
                        x={gwCallout.x}
                        y={gwCallout.y}
                        fill="#ffffff"
                        fontSize={8.2}
                        fontWeight="700"
                        textAnchor="middle"
                        dominantBaseline="central"
                      >
                        GANGWAY: {v.gangwayMeter}m
                      </text>
                    </>
                  );
                })()}
              </g>
            )}
          </g>
        )}
      </g>
    );
  };

  const renderCrane = (qc: QuayCrane) => {
    if (!qc.active) return null;
    const quay = quays[qc.quayId];
    if (!quay) return null;

    const lenPx = Math.hypot(quay.end.x - quay.start.x, quay.end.y - quay.start.y);
    const pxPerMeter = lenPx / (quay.lengthMeters || 1);
    const gantryW = Math.max(18, (qc.widthMeters ?? 28) * pxPerMeter);

    const pos = meterToPoint(quay, qc.meter, 14);
    const angle = quayAngleDeg(quay);
    const isSelected = selectedCraneId === qc.id;
    const calloutPt = meterToPoint(quay, qc.meter, -155);

    const hasExplicitBuffer =
      qc.leftBufferMeter !== undefined || qc.rightBufferMeter !== undefined;
    const shouldShowCallout =
      showCallouts && (qc.showCallout ?? hasExplicitBuffer);

    const bufferLabel =
      qc.leftBufferMeter !== undefined && qc.rightBufferMeter !== undefined
        ? `L:${qc.leftBufferMeter}m | R:${qc.rightBufferMeter}m`
        : qc.leftBufferMeter !== undefined
        ? `LEFT BUF: ${qc.leftBufferMeter}m`
        : qc.rightBufferMeter !== undefined
        ? `RIGHT BUF: ${qc.rightBufferMeter}m`
        : `POS: ${qc.meter}m`;

    return (
      <g key={qc.id}>
        {/* Crane Gantry + Boom */}
        <g
          transform={`translate(${pos.x}, ${pos.y}) rotate(${angle})`}
          style={{ cursor: 'grab' }}
          onMouseDown={(e) => {
            e.stopPropagation();
            onSelectCrane(qc.id);
            onSelectVessel(null);
            setDragState({
              type: 'crane',
              id: qc.id,
              quay,
              startMouse: { x: e.clientX, y: e.clientY },
              origMeter: qc.meter,
            });
          }}
        >
          {/* Gantry legs on apron scaled to QC widthMeters (28m / 29m) */}
          <rect
            x={-gantryW / 2}
            y={-22}
            width={gantryW}
            height={18}
            fill={qc.color}
            stroke={isSelected ? '#facc15' : '#111827'}
            strokeWidth={isSelected ? 3 : 1.2}
            rx={2}
          />
          {qc.boomUp ? (
            /* Boom Up: retracted/raised landward boom + amber badge */
            <g>
              <rect
                x={-3.5}
                y={-38}
                width={7}
                height={20}
                fill="#f59e0b"
                stroke="#78350f"
                strokeWidth={1}
                rx={1.5}
              />
              <polygon points="-5,-38 5,-38 0,-45" fill="#f59e0b" stroke="#78350f" strokeWidth={0.8} />
            </g>
          ) : (
            /* Boom Down: extended over water/vessel */
            <g>
              <rect
                x={-4}
                y={-4}
                width={8}
                height={58}
                fill={qc.color}
                fillOpacity={0.85}
                stroke="#111827"
                strokeWidth={1}
              />
              <line x1={-gantryW / 2 + 2} y1={14} x2={gantryW / 2 - 2} y2={14} stroke="#ffffff" strokeWidth={1.5} />
            </g>
          )}
          <text
            x={0}
            y={-13}
            fill="#ffffff"
            fontSize={7}
            fontWeight="800"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {qc.name.replace('QC ', '')}
          </text>
        </g>

        {/* Crane Callout (only shown for outer/buffered QCs or when toggled on) */}
        {shouldShowCallout && (
          <g>
            <line
              x1={pos.x}
              y1={pos.y}
              x2={calloutPt.x}
              y2={calloutPt.y}
              stroke={qc.color}
              strokeWidth={1.1}
              strokeDasharray="2 2"
            />
            <ellipse
              cx={calloutPt.x}
              cy={calloutPt.y}
              rx={56}
              ry={18}
              fill="#52525b"
              stroke={isSelected ? '#facc15' : qc.color}
              strokeWidth={isSelected ? 2.5 : 1.5}
            />
            <text
              x={calloutPt.x}
              y={calloutPt.y - 4}
              fill="#ffffff"
              fontSize={8}
              fontWeight="700"
              textAnchor="middle"
            >
              {qc.name} {qc.boomUp ? '(BOOM UP)' : ''}
            </text>
            <text
              x={calloutPt.x}
              y={calloutPt.y + 7}
              fill="#fde68a"
              fontSize={7.5}
              fontWeight="600"
              textAnchor="middle"
            >
              {bufferLabel}
            </text>
          </g>
        )}
      </g>
    );
  };

  const renderQuayGaps = (quayId: QuayId) => {
    if (!showGaps) return null;
    const quay = quays[quayId];
    const gaps = computeQuayGaps(plan.vessels, quayId);
    return gaps.map((g, i) => {
      const p1 = meterToPoint(quay, g.fromMeter, 76);
      const p2 = meterToPoint(quay, g.toMeter, 76);
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      return (
        <g key={`gap-${quayId}-${i}`}>
          <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#ea580c" strokeWidth={2.4} />
          <circle cx={p1.x} cy={p1.y} r={3.2} fill="#ea580c" />
          <circle cx={p2.x} cy={p2.y} r={3.2} fill="#ea580c" />
          <rect x={midX - 30} y={midY - 10} width={60} height={20} rx={4} fill="#ffffff" stroke="#ea580c" strokeWidth={1.3} />
          <text x={midX} y={midY} fill="#c2410c" fontSize={9.5} fontWeight="800" textAnchor="middle" dominantBaseline="central">
            GAP: {g.gapMeters}m
          </text>
        </g>
      );
    });
  };

  return (
    <div className="relative w-full h-full bg-[#e2e8f0] overflow-hidden select-none">
      {/* Zoom Controls */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 bg-white/95 backdrop-blur px-2.5 py-1.5 rounded-lg shadow border border-slate-200 text-xs font-medium text-slate-700">
        <button
          onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.15).toFixed(2))))}
          className="px-2 py-1 rounded hover:bg-slate-100 font-bold"
          title="Zoom Out"
        >
          −
        </button>
        <span className="w-12 text-center font-semibold">{Math.round(zoom * 100)}%</span>
        <button
          onClick={() => setZoom((z) => Math.min(4, Number((z + 0.15).toFixed(2))))}
          className="px-2 py-1 rounded hover:bg-slate-100 font-bold"
          title="Zoom In"
        >
          +
        </button>
        <button
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          className="ml-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
        >
          Reset
        </button>
      </div>

      <svg
        ref={svgRef}
        id="berth-plan-svg"
        viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
        className="w-full h-full"
        style={{ cursor: isPanning ? 'grabbing' : 'default' }}
        onWheel={handleWheel}
        onMouseDown={handleSvgMouseDown}
        onMouseMove={handleSvgMouseMove}
        onMouseUp={handleSvgMouseUp}
        onMouseLeave={handleSvgMouseUp}
      >
        {/* Background Water */}
        <rect x={0} y={0} width={VIEWBOX_W} height={VIEWBOX_H} fill="#7ec8e3" />

        <g
          id="map-viewport-group"
          transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}
        >
          {/* Land Mass Polygon matching the terminal footprint */}
          <polygon
            points={`
              0,0 140,0 140,80 980,80 980,0 0,0
            `}
            fill="#f4c7a1"
          />
          {/* Top-left & North land */}
          <rect x={0} y={0} width={1560} height={80} fill="#f4c7a1" />
          {/* West land */}
          <rect x={0} y={0} width={140} height={1500} fill="#f4c7a1" />
          {/* Main South-West / Central land mass below Berth 04-06 and left of Berth 01-02 */}
          <polygon
            points="140,480 980,480 1180,580 1180,1500 140,1500"
            fill="#f4c7a1"
          />

          {/* Convey Belt */}
          {plan.structure.showConveyBelt && (
            <g>
              <rect x={0} y={555} width={520} height={18} fill="#4b5563" stroke="#1f2937" strokeWidth={1} />
              <text x={260} y={564} fill="#ffffff" fontSize={10} fontWeight="700" textAnchor="middle" dominantBaseline="central">
                {plan.structure.conveyBeltLabel}
              </text>
            </g>
          )}

          {/* Quay Strips & Bollards */}
          {(Object.keys(quays) as QuayId[]).map((qId) => renderQuayStrip(quays[qId]))}

          {/* Berth Labels */}
          {renderBerthLabels()}

          {/* Vessel Gap Arrows */}
          {(Object.keys(quays) as QuayId[]).map((qId) => renderQuayGaps(qId))}

          {/* Vessels */}
          {plan.vessels.map(renderVessel)}

          {/* Quay Cranes */}
          {plan.cranes.map(renderCrane)}

          {/* Document Header / Title Block (Included in PDF) */}
          <g transform="translate(24, 620)">
            <rect x={0} y={0} width={285} height={105} rx={8} fill="#ffffff" fillOpacity={0.95} stroke="#1e3a8a" strokeWidth={2} />
            <text x={14} y={24} fill="#1e3a8a" fontSize={16} fontWeight="800">
              {plan.structure.title}
            </text>
            <text x={14} y={45} fill="#334155" fontSize={12} fontWeight="700">
              Doc Ref: {plan.structure.docRef}
            </text>
            <text x={14} y={66} fill="#475569" fontSize={11} fontWeight="600">
              Date: {plan.structure.planDate}
            </text>
            <text x={14} y={85} fill="#475569" fontSize={11} fontWeight="600">
              Shift: {plan.structure.shift}
            </text>
          </g>

          {/* Map Icon Legend */}
          <g transform="translate(24, 738)">
            <rect x={0} y={0} width={285} height={82} rx={8} fill="#ffffff" fillOpacity={0.95} stroke="#94a3b8" strokeWidth={1.3} />
            <text x={12} y={18} fill="#0f172a" fontSize={10.5} fontWeight="800">
              LEGEND
            </text>
            {/* Bollard Icon */}
            <g transform="translate(22, 37)">
              <circle cx={0} cy={0} r={4.5} fill="#4b5563" stroke="#111827" strokeWidth={1} />
              <circle cx={0} cy={0} r={2.2} fill="#9ca3af" stroke="#1f2937" strokeWidth={0.7} />
              <line x1={-3.2} y1={-3.2} x2={3.2} y2={3.2} stroke="#111827" strokeWidth={0.8} />
              <line x1={-3.2} y1={3.2} x2={3.2} y2={-3.2} stroke="#111827" strokeWidth={0.8} />
            </g>
            <text x={34} y={40} fill="#334155" fontSize={9.5} fontWeight="600">Mooring Bollard</text>

            {/* Fender Icon */}
            <g transform="translate(152, 34)">
              <rect x={-1.5} y={0} width={3} height={3.5} fill="#2563eb" />
              <rect x={-5.5} y={3.5} width={11} height={4.5} rx={1} fill="#60a5fa" stroke="#1d4ed8" strokeWidth={0.9} />
            </g>
            <text x={165} y={40} fill="#334155" fontSize={9.5} fontWeight="600">Marine Fender</text>

            {/* Access Ladder Icon */}
            <g transform="translate(22, 62)">
              <line x1={0} y1={-5.5} x2={0} y2={5.5} stroke="#111827" strokeWidth={1.3} />
              <polygon points="0,-6.8 -2.3,-3.8 2.3,-3.8" fill="#111827" />
              <polygon points="0,6.8 -2.3,3.8 2.3,3.8" fill="#111827" />
            </g>
            <text x={34} y={65} fill="#334155" fontSize={9.5} fontWeight="600">Quay Ladder</text>

            {/* Quay Crane Icon */}
            <g transform="translate(152, 62)">
              <rect x={-7} y={-5} width={14} height={9} rx={1.5} fill="#0f4c81" stroke="#111827" strokeWidth={0.8} />
              <rect x={-2} y={4} width={4} height={8} fill="#0f4c81" stroke="#111827" strokeWidth={0.6} />
            </g>
            <text x={165} y={65} fill="#334155" fontSize={9.5} fontWeight="600">Quay Crane (QC)</text>
          </g>
        </g>
      </svg>
    </div>
  );
};
