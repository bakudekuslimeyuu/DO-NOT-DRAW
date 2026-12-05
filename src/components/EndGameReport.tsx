import React, { useEffect, useState } from 'react';
import { RotateCcw, Download, Award, Skull, ShieldCheck, Terminal } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { apiEndGameReport } from '../utils/api';
import type { EndGameNarrative } from '../../shared/types';
import { soundEngine } from '../audio/soundEngine';

export const EndGameReport: React.FC = () => {
  const endingType = useGameStore((s) => s.endingType) || 'ESCAPE';
  const monster = useGameStore((s) => s.monsterProfile);
  const monsterSpriteUrl = useGameStore((s) => s.monsterSpriteUrl);
  const timeRemainingSeconds = useGameStore((s) => s.timeRemainingSeconds);
  const totalDurationSeconds = useGameStore((s) => s.totalDurationSeconds);
  const scannedObjectsLog = useGameStore((s) => s.scannedObjectsLog);
  const materializedDrawingsLog = useGameStore((s) => s.materializedDrawingsLog);
  const completedPuzzles = useGameStore((s) => s.completedPuzzles);
  const inkEnergy = useGameStore((s) => s.inkEnergy);
  const encounterCount = useGameStore((s) => s.encounterCount);
  const resetToTitle = useGameStore((s) => s.resetToTitle);
  const serverHealth = useGameStore((s) => s.serverHealth);
  const offlineFallbackEnabled = useGameStore((s) => s.offlineFallbackEnabled);

  const [report, setReport] = useState<EndGameNarrative | null>(null);
  const elapsedSeconds = Math.max(1, totalDurationSeconds - timeRemainingSeconds);

  useEffect(() => {
    let active = true;
    const loadReport = async () => {
      try {
        const res = await apiEndGameReport(
          {
            endingType,
            monsterName: monster?.name || 'UNKNOWN ENTITY',
            elapsedSeconds,
            scannedObjects: scannedObjectsLog,
            materializedDrawings: materializedDrawingsLog,
            puzzlesSolved: completedPuzzles.length,
            remainingInk: inkEnergy,
            encounters: encounterCount,
          },
          offlineFallbackEnabled || serverHealth.offlineSampleMode
        );
        if (active) setReport(res);
      } catch {
        if (active) {
          setReport({
            title: `ENDING: ${endingType.replace('_', ' ')}`,
            summary: `Your session inside LAB-09 against ${monster?.name || 'your creation'} has concluded.`,
            mostCreativeSolution:
              scannedObjectsLog[0] || materializedDrawingsLog[0] || 'Outlasting ECHO under containment failure.',
            echoFinalWords: 'The paper is blank again. Are you sure it stayed inside?',
            survivalRating: endingType === 'ASSIMILATION' ? 'SUBJECT LOST' : 'SURVIVOR',
            isOfflineSample: true,
          });
        }
      }
    };
    void loadReport();
    return () => {
      active = false;
    };
  }, []);

  const exportMonsterCard = () => {
    soundEngine.playClick();
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 900;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#07070a';
    ctx.fillRect(0, 0, 720, 900);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 6;
    ctx.strokeRect(20, 20, 680, 860);

    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('LAB-09 // CONTAINMENT ARCHIVE CARD', 48, 68);

    ctx.fillStyle = '#f4f4f5';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText((monster?.name || 'UNNAMED ENTITY').slice(0, 24), 48, 126);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '18px monospace';
    ctx.fillText(`ENDING: ${endingType}  |  RATING: ${report?.survivalRating || 'SURVIVOR'}`, 48, 162);

    const finalize = () => {
      ctx.fillStyle = '#d4d4d8';
      ctx.font = '18px monospace';
      ctx.fillText(`DETECTION: ${monster?.detection ?? 70}   AGGRESSION: ${monster?.aggression ?? 70}`, 48, 700);
      ctx.fillText(`MOBILITY:  ${monster?.mobility ?? 70}   INTELLIGENCE: ${monster?.intelligence ?? 70}`, 48, 734);
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '16px monospace';
      ctx.fillText(`OBJECTS SCANNED: ${scannedObjectsLog.length}  |  DRAWINGS: ${materializedDrawingsLog.length}  |  INK LEFT: ${inkEnergy}`, 48, 785);
      ctx.fillStyle = '#ef4444';
      ctx.fillText('DO NOT DRAW — YOU CREATE THE NIGHTMARE. NOW ESCAPE IT.', 48, 845);

      const link = document.createElement('a');
      link.download = `LAB09-${(monster?.name || 'entity').replace(/\s+/g, '_')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };

    if (monsterSpriteUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.fillStyle = '#0e0f14';
        ctx.fillRect(60, 195, 600, 460);
        const scale = Math.min(560 / img.width, 420 / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, 360 - w / 2, 425 - h / 2, w, h);
        finalize();
      };
      img.onerror = finalize;
      img.src = monsterSpriteUrl;
    } else {
      finalize();
    }
  };

  const isLoss = endingType === 'ASSIMILATION';

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        background: isLoss ? '#0c0304' : '#050609',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        overflowY: 'auto',
      }}
    >
      <div
        className={isLoss ? 'lab-panel-red' : 'lab-panel'}
        style={{
          width: '100%',
          maxWidth: 940,
          padding: 30,
          display: 'grid',
          gridTemplateColumns: '320px 1fr',
          gap: 28,
        }}
      >
        {/* Left: Monster Card Showcase */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              aspectRatio: '1 / 1',
              background: 'radial-gradient(circle, rgba(127,29,29,0.28) 0%, #050507 75%)',
              border: '1px solid rgba(220,38,38,0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
            }}
          >
            {monsterSpriteUrl ? (
              <img
                src={monsterSpriteUrl}
                alt={monster?.name || 'Monster'}
                style={{
                  maxWidth: '92%',
                  maxHeight: '92%',
                  objectFit: 'contain',
                  filter: `drop-shadow(0 0 18px ${monster?.visualEffects.glowColor || '#dc2626'})`,
                }}
              />
            ) : (
              <Skull size={64} color="#dc2626" />
            )}
          </div>

          <div style={{ padding: 12, background: 'rgba(15,17,22,0.9)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <div style={{ fontSize: 10, color: '#a1a1aa' }}>YOUR CREATION</div>
            <div className="font-display" style={{ fontSize: 28, color: '#f4f4f5' }}>
              {monster?.name || 'THE ENTITY'}
            </div>
            <div style={{ fontSize: 11, color: '#fca5a5', marginTop: 4 }}>
              {monster?.abilities.join(' • ')}
            </div>
          </div>

          <button className="lab-btn lab-btn-primary" onClick={exportMonsterCard}>
            <Download size={15} /> EXPORT MONSTER CARD (PNG)
          </button>
        </div>

        {/* Right: Personalized Report */}
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: isLoss ? '#ef4444' : '#4ade80', letterSpacing: '0.2em' }}>
              {isLoss ? <Skull size={14} /> : endingType === 'THE_TRUTH' ? <Terminal size={14} /> : <ShieldCheck size={14} />}
              ENDING ACHIEVED // {endingType.replace('_', ' ')}
            </div>

            <h2 className="font-display" style={{ fontSize: 44, color: '#f4f4f5', lineHeight: 1.0, margin: '6px 0 12px' }}>
              {report?.title || 'COMPILING LAB-09 DEBRIEF...'}
            </h2>

            <p style={{ fontSize: 13, color: '#d4d4d8', lineHeight: 1.6, marginBottom: 16 }}>
              {report?.summary || 'Analyzing your survival telemetry...'}
            </p>

            {/* Telemetry Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 16 }}>
              {[
                { label: 'ESCAPE TIME', value: `${Math.floor(elapsedSeconds / 60)}m ${elapsedSeconds % 60}s` },
                { label: 'PUZZLES SOLVED', value: `${completedPuzzles.length} / 3` },
                { label: 'INK REMAINING', value: `${inkEnergy} / 100` },
                { label: 'OBJECTS SCANNED', value: String(scannedObjectsLog.length) },
                { label: 'DRAWINGS CREATED', value: String(materializedDrawingsLog.length) },
                { label: 'ENCOUNTERS', value: String(encounterCount) },
              ].map((s) => (
                <div
                  key={s.label}
                  style={{ padding: '9px 11px', background: 'rgba(15,17,22,0.85)', border: '1px solid rgba(255,255,255,0.1)' }}
                >
                  <div style={{ fontSize: 9, color: '#a1a1aa' }}>{s.label}</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#f4f4f5', marginTop: 2 }}>{s.value}</div>
                </div>
              ))}
            </div>

            {report && (
              <>
                <div
                  style={{
                    padding: 12,
                    background: 'rgba(14, 42, 68, 0.25)',
                    border: '1px solid rgba(56,189,248,0.3)',
                    marginBottom: 12,
                    fontSize: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#7dd3fc', fontWeight: 700, marginBottom: 4 }}>
                    <Award size={14} /> RATING: {report.survivalRating}
                  </div>
                  <div style={{ color: '#e4e4e7' }}>
                    <strong>Most Creative Solution:</strong> {report.mostCreativeSolution}
                  </div>
                </div>

                <div
                  style={{
                    padding: 12,
                    background: 'rgba(10, 24, 16, 0.5)',
                    border: '1px solid rgba(74, 222, 128, 0.35)',
                    fontSize: 13,
                    color: '#dcfce7',
                  }}
                >
                  <span style={{ color: '#4ade80', marginRight: 8 }}>[ECHO FINAL LOG]:</span>“{report.echoFinalWords}”
                </div>
              </>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <button
              className="lab-btn lab-btn-danger"
              style={{ padding: '12px 24px', fontWeight: 700 }}
              onClick={() => {
                soundEngine.playClick();
                resetToTitle();
              }}
            >
              <RotateCcw size={15} /> RESTART EXPERIMENT
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
