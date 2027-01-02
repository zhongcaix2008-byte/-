import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Minus, Plus, X } from 'lucide-react';

interface PlateCalculatorModalProps {
  open: boolean;
  initialWeight?: number;
  exerciseName?: string;
  onApplyWeight?: (weight: number) => void;
  onClose: () => void;
}

interface PlateSpec {
  weight: number;
  color: string;
  textColor: string;
  height: number;
  width: number;
}

const PLATE_SPECS: PlateSpec[] = [
  { weight: 25, color: '#DC2626', textColor: '#FFFFFF', height: 84, width: 15 },
  { weight: 20, color: '#2563EB', textColor: '#FFFFFF', height: 82, width: 14 },
  { weight: 15, color: '#EAB308', textColor: '#090B0E', height: 74, width: 13 },
  { weight: 10, color: '#16A34A', textColor: '#FFFFFF', height: 66, width: 12 },
  { weight: 5, color: '#E2E8F0', textColor: '#090B0E', height: 54, width: 10 },
  { weight: 2.5, color: '#334155', textColor: '#F8FAFC', height: 44, width: 9 },
  { weight: 1.25, color: '#94A3B8', textColor: '#090B0E', height: 36, width: 8 },
];

const BAR_OPTIONS = [
  { weight: 20, label: '20kg 标准奥杆' },
  { weight: 15, label: '15kg 女子杆' },
  { weight: 10, label: '10kg 曲杆/空杆' },
];

export const PlateCalculatorModal: React.FC<PlateCalculatorModalProps> = ({
  open,
  initialWeight = 60,
  exerciseName,
  onApplyWeight,
  onClose,
}) => {
  const [barWeight, setBarWeight] = useState<number>(20);
  const [targetWeight, setTargetWeight] = useState<number>(Math.max(20, initialWeight || 60));

  useEffect(() => {
    if (open) {
      setTargetWeight(Math.max(barWeight, initialWeight || 60));
    }
  }, [open, initialWeight, barWeight]);

  const breakdown = useMemo(() => {
    const load = Math.max(0, targetWeight - barWeight);
    let perSideRemaining = load / 2;
    const perSidePlates: PlateSpec[] = [];
    const counts: Array<{ spec: PlateSpec; count: number }> = [];

    for (const spec of PLATE_SPECS) {
      const count = Math.floor((perSideRemaining + 0.0001) / spec.weight);
      if (count > 0) {
        counts.push({ spec, count });
        for (let i = 0; i < count; i++) {
          perSidePlates.push(spec);
        }
        perSideRemaining -= count * spec.weight;
      }
    }

    const perSideActual = perSidePlates.reduce((sum, p) => sum + p.weight, 0);
    const totalActual = Math.round((barWeight + perSideActual * 2) * 100) / 100;
    const diff = Math.round((targetWeight - totalActual) * 100) / 100;

    return { perSidePlates, counts, perSideActual, totalActual, diff };
  }, [barWeight, targetWeight]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="杠铃配片计算器"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#12161C] border border-white/10 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#191F27] border border-white/10 text-[#C6F600] flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white truncate">
                杠铃配片计算器{exerciseName ? ` · ${exerciseName}` : ''}
              </h2>
              <p className="text-[11px] text-slate-400">按 IPF 标准杠铃片自动计算单侧装片组合</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭配片计算器"
            className="min-w-[40px] min-h-[40px] rounded-lg bg-[#191F27] text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Bar Weight Selector */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#090B0E] border border-white/8">
            {BAR_OPTIONS.map((opt) => (
              <button
                key={opt.weight}
                type="button"
                onClick={() => setBarWeight(opt.weight)}
                className={`min-h-[36px] px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  barWeight === opt.weight
                    ? 'bg-[#C6F600] text-[#090B0E]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Target Weight Input + Steppers */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>目标总重量（含杠铃杆）</span>
              <span className="font-mono tabular-nums text-[#C6F600]">
                单侧净加 {breakdown.perSideActual} kg
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTargetWeight((w) => Math.max(barWeight, Math.round((w - 5) * 10) / 10))}
                className="min-w-[44px] min-h-[44px] rounded-lg bg-[#191F27] border border-white/10 text-xs font-mono text-slate-300 hover:text-white cursor-pointer"
              >
                -5
              </button>
              <button
                type="button"
                onClick={() => setTargetWeight((w) => Math.max(barWeight, Math.round((w - 2.5) * 10) / 10))}
                aria-label="减少 2.5kg"
                className="min-w-[44px] min-h-[44px] rounded-lg bg-[#191F27] border border-white/10 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <div className="relative flex-1">
                <input
                  type="number"
                  min={barWeight}
                  max={400}
                  step={2.5}
                  value={targetWeight}
                  onChange={(e) => setTargetWeight(Math.max(0, Math.min(400, Number(e.target.value) || 0)))}
                  className="w-full h-11 px-3 pr-9 rounded-lg bg-[#090B0E] border border-white/12 text-center font-mono tabular-nums text-lg font-bold text-white focus:outline-none focus:border-[#C6F600]"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                  kg
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTargetWeight((w) => Math.min(400, Math.round((w + 2.5) * 10) / 10))}
                aria-label="增加 2.5kg"
                className="min-w-[44px] min-h-[44px] rounded-lg bg-[#191F27] border border-white/10 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setTargetWeight((w) => Math.min(400, Math.round((w + 5) * 10) / 10))}
                className="min-w-[44px] min-h-[44px] rounded-lg bg-[#191F27] border border-white/10 text-xs font-mono text-slate-300 hover:text-white cursor-pointer"
              >
                +5
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[40, 60, 80, 100, 120, 140, 160].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTargetWeight(preset)}
                  className={`px-2.5 py-1 rounded-md font-mono tabular-nums text-xs transition-colors cursor-pointer ${
                    targetWeight === preset
                      ? 'bg-[#C6F600] text-[#090B0E] font-bold'
                      : 'bg-[#191F27] text-slate-300 hover:text-white'
                  }`}
                >
                  {preset}kg
                </button>
              ))}
            </div>
          </div>

          {/* Visual Barbell Sleeve SVG (Single Side) */}
          <div className="rounded-xl bg-[#090B0E] border border-white/8 p-4 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>单侧装片示意图（由内向外）</span>
              <span className="font-mono tabular-nums">
                实际总重 {breakdown.totalActual} kg
              </span>
            </div>

            <svg viewBox="0 0 360 110" className="w-full h-28" role="img" aria-label="单侧杠铃配片示意图">
              {/* Bar shaft & collar */}
              <rect x="8" y="49" width="70" height="12" rx="2" fill="#64748B" />
              <rect x="78" y="42" width="12" height="26" rx="2" fill="#94A3B8" />
              {/* Olympic sleeve */}
              <rect x="90" y="46" width="254" height="18" rx="3" fill="#475569" />

              {/* Stacked plates from inside out */}
              {(() => {
                let x = 94;
                return breakdown.perSidePlates.slice(0, 12).map((p, idx) => {
                  const plateX = x;
                  x += p.width + 3;
                  const y = 55 - p.height / 2;
                  return (
                    <g key={idx}>
                      <rect
                        x={plateX}
                        y={y}
                        width={p.width}
                        height={p.height}
                        rx="2.5"
                        fill={p.color}
                        stroke="#090B0E"
                        strokeWidth="1"
                      />
                    </g>
                  );
                });
              })()}

              {/* Empty bar notice */}
              {breakdown.perSidePlates.length === 0 && (
                <text
                  x="215"
                  y="59"
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="11"
                  fontFamily="Noto Sans SC, sans-serif"
                >
                  空杆无需加片（{barWeight}kg）
                </text>
              )}
            </svg>
          </div>

          {/* Per-Side Plate Breakdown List */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-300">每侧需装片清单</div>
            {breakdown.counts.length === 0 ? (
              <div className="text-xs text-slate-400">
                仅使用 {barWeight}kg 杠铃空杆即可。
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {breakdown.counts.map(({ spec, count }) => (
                  <div
                    key={spec.weight}
                    className="px-3 py-1.5 rounded-lg bg-[#191F27] border border-white/8 flex items-center gap-2 text-xs font-mono tabular-nums"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: spec.color }}
                    />
                    <span className="font-bold text-white">{spec.weight}kg</span>
                    <span className="text-slate-400">× {count} 片</span>
                  </div>
                ))}
              </div>
            )}

            {Math.abs(breakdown.diff) >= 0.01 && (
              <p className="text-[11px] text-amber-300">
                提示：按最小 1.25kg 对称装片，最接近的可装重量为 {breakdown.totalActual}kg（差额 {breakdown.diff > 0 ? '+' : ''}{breakdown.diff}kg）。
              </p>
            )}
          </div>

          {/* Footer Action */}
          {onApplyWeight && (
            <button
              type="button"
              onClick={() => {
                onApplyWeight(breakdown.totalActual);
                onClose();
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#C6F600] text-[#090B0E] text-sm font-bold hover:bg-[#D4FF26] transition-colors cursor-pointer"
            >
              将 {breakdown.totalActual}kg 填入该动作未完成组
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
